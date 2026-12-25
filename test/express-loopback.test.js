'use strict';

// End-to-end loopback verification using a dependency-free Express-style mock
// Ollama server (no npm express package required/offline host). Exercises the
// real adapter and extension against 127.0.0.1 only. No real model load, no
// download, no credentials, no external host.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const Module = require('node:module');

const DEFAULT_MODEL = 'hf.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF:Q4_K_M';
const MODEL_3B = 'hf.co/Qwen/Qwen2.5-3B-Instruct-GGUF:Q4_K_M';
const SECRET = 'ghp_abcdefghijklmnopqrstuvwxyz123456';

// --- tiny Express-style shim (routing/middleware/json) ----------------------
function createExpress() {
    const routes = [];
    function toRegex(path) {
        const escaped = String(path).replace(/[.+?^${}()|[\]\\]/g, '\\$&');
        return new RegExp('^' + escaped + '$');
    }
    const app = function (req, res) {
        res.status = (code) => { res.statusCode = code; return res; };
        res.json = (value) => {
            const body = Buffer.from(JSON.stringify(value), 'utf8');
            if (!res.hasHeader('Content-Type')) { res.setHeader('Content-Type', 'application/json; charset=utf-8'); }
            res.setHeader('Content-Length', body.length);
            res.end(body);
            return res;
        };
        let index = 0;
        const next = () => {
            const entry = routes[index++];
            if (!entry) { return res.status(404).json({ error: 'not found' }); }
            if (entry.method && entry.method !== req.method) { return next(); }
            if (!entry.path.exec(req.url.split('?')[0])) { return next(); }
            try { return entry.handler(req, res, next); }
            catch (error) { return res.status(500).json({ error: String(error.message || error) }); }
        };
        next();
    };
    app.use = (mw) => { routes.push({ method: null, path: /^.*$/, handler: mw }); return app; };
    app.get = (path, h) => { routes.push({ method: 'GET', path: toRegex(path), handler: h }); return app; };
    app.post = (path, h) => { routes.push({ method: 'POST', path: toRegex(path), handler: h }); return app; };
    app.listen = (port, host, cb) => { const s = http.createServer(app); s.listen(port, host, cb); return s; };
    return app;
}
createExpress.json = () => (req, _res, next) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
        try { req.body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}; next(); }
        catch (_) { _res.status(400).json({ error: 'invalid JSON' }); }
    });
};

function createMockOllama(opts) {
    const config = opts || {};
    const state = {
        installed: config.installed || [DEFAULT_MODEL, MODEL_3B, 'test-model'],
        resident: config.resident || [],
        mode: config.mode || 'normal',
        delayMs: config.delayMs || 0,
        tagsStatus: config.tagsStatus || 200,
        psStatus: config.psStatus || 200
    };
    const requests = [];
    const app = createExpress();
    app.use(createExpress.json());
    app.use((req, _res, next) => {
        requests.push({ method: req.method, path: req.url.split('?')[0], headers: Object.assign({}, req.headers), body: req.body || null });
        next();
    });
    app.get('/api/tags', (_req, res) => {
        if (state.tagsStatus !== 200) { return res.status(state.tagsStatus).json({ error: 'tags unavailable' }); }
        return res.json({ models: state.installed.map((name) => ({ name, model: name, size: 500000000 })) });
    });
    app.get('/api/ps', (_req, res) => {
        if (state.psStatus !== 200) { return res.status(state.psStatus).json({ error: 'ps unavailable' }); }
        return res.json({ models: state.resident.map((name) => ({ name, model: name, size: 500000000, expires_at: '2026-12-25T00:00:00Z' })) });
    });
    app.post('/api/generate', (req, res) => {
        const body = req.body || {};
        const finish = () => {
            if (state.mode === 'http500') { return res.status(500).json({ error: 'boom' }); }
            if (state.mode === 'empty') { return res.json({ model: body.model, response: '', done: true }); }
            if (state.mode === 'badjson') { res.setHeader('Content-Type', 'application/json'); return res.send('not-json'); }
            if (state.mode === 'oversize') { return res.json({ model: body.model, response: 'A'.repeat(300000), done: true }); }
            let response = 'Local loopback answer. Verify before acting.\n```bash\nsudo systemctl status ollama\n```';
            if (body.options && body.options.num_predict === 1) { response = 'OK'; }
            else if (String(body.prompt || '').includes('DETAILED EXPLANATION:')) { response = 'Detailed explanation section 1.\nSection 2.'; }
            else if (String(body.prompt || '').includes('Continue this code request')) { response = '```php\n<?php\n// DB_HOST DB_USER DB_PASS\n```'; }
            else if (String(body.prompt || '').includes('continue this paragraph please')) { response = 'Continued paragraph with safe read-only guidance.'; }
            const predict = (body.options && body.options.num_predict) || 48;
            const truncated = state.mode === 'truncated';
            return res.json({ model: body.model, response, done: true, done_reason: truncated ? 'length' : 'stop', eval_count: truncated ? predict : 12, context: truncated ? [1, 2, 3, 4, 5] : [] });
        };
        if (state.delayMs > 0) { const t = setTimeout(finish, state.delayMs); res.on('close', () => clearTimeout(t)); return; }
        return finish();
    });
    app.post('/api/pull', (_req, res) => res.status(409).json({ error: 'download blocked by test' }));
    return { app, state, requests };
}

async function withServer(options, fn) {
    const mock = createMockOllama(options);
    const server = await new Promise((resolve) => { const s = mock.app.listen(0, '127.0.0.1', () => resolve(s)); });
    try { return await fn({ port: server.address().port, state: mock.state, requests: mock.requests }); }
    finally { server.closeAllConnections(); await new Promise((resolve) => server.close(resolve)); }
}

function assertLoopbackOnly(requests, port) {
    for (const req of requests) {
        assert.equal(req.headers.authorization, undefined);
        assert.equal(req.headers.host, '127.0.0.1:' + port);
        assert.notEqual(req.path, '/api/pull');
        assert.ok(['/api/tags', '/api/ps', '/api/generate'].includes(req.path), 'unexpected path ' + req.path);
    }
}
function assertPreflight(requests, fromIndex) {
    const slice = requests.slice(fromIndex);
    const gen = slice.findIndex((r) => r.path === '/api/generate');
    if (gen === -1) { return; }
    assert.ok(slice.slice(0, gen).some((r) => r.path === '/api/tags'), 'expected /api/tags before /api/generate');
}

test('express-style loopback: readiness and missing-model fail closed (no download)', () => withServer({
    resident: [DEFAULT_MODEL]
}, async (ctx) => {
    const adapter = require('../adapter.js');
    const opts = { host: '127.0.0.1', port: ctx.port, model: DEFAULT_MODEL };
    const status = await adapter.getModelStatus(opts);
    assert.equal(status.reachable, true);
    assert.equal(status.installed, true);
    assert.equal(status.resident, true);
    const cold = await adapter.getModelStatus(Object.assign({}, opts, { model: MODEL_3B }));
    assert.equal(cold.installed, true);
    assert.equal(cold.resident, false);
    await assert.rejects(() => adapter.sendChat(Object.assign({}, opts, { model: 'missing-model' }), 'hi', 'general'), /not installed/);
    assert.equal(ctx.requests.some((r) => r.path === '/api/pull'), false);
    assert.equal(ctx.requests.filter((r) => r.path === '/api/generate' && r.body && r.body.model === 'missing-model').length, 0);
    assertLoopbackOnly(ctx.requests, ctx.port);
}));

test('express-style loopback: warm/chat/explain/code/continue use preflight and bounds', () => withServer({
    mode: 'truncated', resident: [DEFAULT_MODEL]
}, async (ctx) => {
    const adapter = require('../adapter.js');
    const opts = { host: '127.0.0.1', port: ctx.port, model: DEFAULT_MODEL };
    let n = ctx.requests.length;
    assert.equal(await adapter.warmModel(opts), true);
    assertPreflight(ctx.requests, n);
    assert.equal(ctx.requests.find((r) => r.path === '/api/generate').body.options.num_predict, 1);

    n = ctx.requests.length;
    const chat = await adapter.sendChat(opts, 'Is SSH key-only?', 'ops');
    assert.equal(chat.source, 'local-ollama');
    assert.equal(chat.truncated, true);
    assert.ok(chat.context.length > 0);
    assertPreflight(ctx.requests, n);

    n = ctx.requests.length;
    const ex = await adapter.sendExplain(opts, 'sudo systemctl status sshd');
    assert.equal(ex.explain, true);
    assert.equal(ctx.requests.slice(n).find((r) => r.path === '/api/generate').body.options.num_predict, 160);
    assertPreflight(ctx.requests, n);

    n = ctx.requests.length;
    const ex3 = await adapter.sendExplain(Object.assign({}, opts, { model: MODEL_3B }), 'sudo systemctl status sshd');
    assert.equal(ex3.explain, true);
    assert.equal(ctx.requests.slice(n).find((r) => r.path === '/api/generate').body.options.num_predict, 48);

    n = ctx.requests.length;
    const code = await adapter.sendCodeContinue(opts, '// php code echo hello');
    assert.equal(code.code, true);
    assert.equal(ctx.requests.slice(n).find((r) => r.path === '/api/generate').body.options.num_ctx, 512);
    assertPreflight(ctx.requests, n);

    n = ctx.requests.length;
    const cont = await adapter.continueChat(opts, chat.context, 'ops', chat.answer);
    assert.match(ctx.requests.slice(n).find((r) => r.path === '/api/generate').body.prompt, /continue this paragraph please/);
    assertPreflight(ctx.requests, n);
    assertLoopbackOnly(ctx.requests, ctx.port);
}));

test('express-style loopback: cancel aborts real HTTP request', () => withServer({
    delayMs: 1500
}, async (ctx) => {
    const adapter = require('../adapter.js');
    const opts = { host: '127.0.0.1', port: ctx.port, model: DEFAULT_MODEL };
    const token = adapter.createCancelToken();
    const pending = adapter.sendChat(opts, 'slow', 'general', token);
    await new Promise((resolve) => setTimeout(resolve, 150));
    token.cancel();
    await assert.rejects(() => pending, /cancelled/);
    assert.equal(ctx.requests.some((r) => r.path === '/api/generate'), true);
    assertLoopbackOnly(ctx.requests, ctx.port);
}));

test('express-style loopback: sanitized failures do not leak secrets/paths', () => withServer({
    mode: 'http500'
}, async (ctx) => {
    const adapter = require('../adapter.js');
    const opts = { host: '127.0.0.1', port: ctx.port, model: DEFAULT_MODEL };
    await assert.rejects(() => adapter.sendChat(opts, 'hello', 'general'));
    const reason = adapter.describeFailure(new Error('failure with ' + SECRET + ' /secret/path'));
    assert.match(reason, /local model request failed/);
    assert.equal(reason.includes(SECRET), false);
    assert.equal(reason.includes('/secret/path'), false);
    assertLoopbackOnly(ctx.requests, ctx.port);
}));

test('express-style loopback: extension webview flow over mock (no real model)', () => withServer({
    resident: [DEFAULT_MODEL]
}, async (ctx) => {
    const posted = [];
    const appliedEdits = [];
    const settings = {
        'adapter.enabled': true,
        'adapter.model': DEFAULT_MODEL,
        'adapter.host': '127.0.0.1',
        'adapter.port': ctx.port,
        'adapter.explainTokens': 0
    };
    const globalState = { data: {}, get(k, fb) { return k in this.data ? this.data[k] : fb; }, async update(k, v) { this.data[k] = v; } };
    let panel = null;
    const vscode = {
        ViewColumn: { Active: 1, Beside: 2 },
        StatusBarAlignment: { Right: 2 },
        ConfigurationTarget: { Global: 1 },
        Range: class { constructor(s, e) { this.start = s; this.end = e; } },
        WorkspaceEdit: class { replace(uri, range, text) { appliedEdits.push({ uri, range, text }); } },
        commands: { registerCommand() { return { dispose() {} }; }, async executeCommand() {} },
        workspace: {
            getConfiguration() { return { get(k, fb) { return k.startsWith('adapter.') ? settings[k] : fb; }, async update(k, v) { settings[k] = v; } }; },
            async applyEdit() { return true; },
            async openTextDocument(options) { return options; }
        },
        window: {
            activeTextEditor: { document: { uri: 'untitled:test', getText() { return 'sel'; } }, selection: { isEmpty: false, active: {}, start: {}, end: {} } },
            createWebviewPanel() { panel = { webview: { cspSource: 'csp', html: '', postMessage(m) { posted.push(m); return Promise.resolve(true); }, onDidReceiveMessage(cb) { this.handler = cb; } }, onDidDispose() {}, reveal() {} }; return panel; },
            createStatusBarItem() { return { show() {}, dispose() {} }; },
            async showTextDocument(doc) { return doc; }
        }
    };
    const extPath = require.resolve('../extension.js');
    for (const key of Object.keys(require.cache)) { if (key.startsWith(require('node:path').dirname(extPath) + '/')) { delete require.cache[key]; } }
    const originalLoad = Module._load;
    Module._load = function (request, parent, isMain) { if (request === 'vscode') { return vscode; } return originalLoad.apply(this, arguments); };
    let ext;
    try { ext = require(extPath); } finally { Module._load = originalLoad; }
    ext.__reset();
    const context = { subscriptions: [], globalState };
    ext.activate(context);
    ext.openPanel(context);
    const handler = panel.webview.handler;
    await handler({ type: 'ready' });

    const waitFor = async (pred) => { const d = Date.now() + 4000; while (Date.now() < d) { if (pred()) { return; } await new Promise((r) => setTimeout(r, 20)); } throw new Error('timeout waiting'); };
    const persisted = (from, pred) => posted.slice(from).find((m) => m.type === 'reply' && m.persisted === true && m.reply && pred(m.reply));

    let n = posted.length;
    await handler({ type: 'send', message: 'hello', topic: 'general' });
    await waitFor(() => persisted(n, (r) => /LOCAL MODEL/.test(String(r.label || ''))));
    assertPreflight(ctx.requests, 0);

    n = posted.length;
    await handler({ type: 'warmModel' });
    await waitFor(() => posted.slice(n).some((m) => /warm and ready/i.test(String(m.label || '') + String(m.answer || ''))));

    n = posted.length;
    await handler({ type: 'explain', text: 'sudo systemctl status sshd' });
    await waitFor(() => persisted(n, (r) => /detailed explanation/.test(String(r.label || ''))));

    n = posted.length;
    await handler({ type: 'continueCode', text: '// php code echo hello' });
    await waitFor(() => persisted(n, (r) => /code continuation/.test(String(r.label || ''))));

    n = posted.length;
    await handler({ type: 'diagnostics' });
    const diag = posted.slice(n).find((m) => m.type === 'diagnostics');
    assert.equal(diag.report.schema, 'ai-chat-diagnostics/v1');
    assert.equal(diag.report.lastError, 'none');
    assert.equal(JSON.stringify(diag.report).includes(SECRET), false);

    const genBefore = ctx.requests.filter((r) => r.path === '/api/generate').length;
    n = posted.length;
    await handler({ type: 'send', message: 'token ' + SECRET, topic: 'general' });
    assert.ok(posted.slice(n).some((m) => /SECRET GUARD/.test(String(m.label || ''))));
    assert.equal(ctx.requests.filter((r) => r.path === '/api/generate').length, genBefore);
    await handler({ type: 'send', message: 'token ' + SECRET, topic: 'general', allowSecrets: true });
    await waitFor(() => ctx.requests.filter((r) => r.path === '/api/generate').length === genBefore + 1);

    await handler({ type: 'toggleModel', enabled: false });
    const genOff = ctx.requests.filter((r) => r.path === '/api/generate').length;
    n = posted.length;
    await handler({ type: 'send', message: 'offline q', topic: 'general' });
    await waitFor(() => persisted(n, (r) => /OFFLINE/.test(String(r.label || ''))));
    assert.equal(ctx.requests.filter((r) => r.path === '/api/generate').length, genOff);

    await handler({ type: 'insertIntoEditor', text: 'code', mode: 'cursor' });
    assert.equal(appliedEdits.length, 1);
    assert.equal(appliedEdits[0].text, 'code');

    assertLoopbackOnly(ctx.requests, ctx.port);
    ext.__reset();
    ext.deactivate();
}));
