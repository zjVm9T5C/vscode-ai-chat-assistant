'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const http = require('node:http');

// Minimal deterministic mock of the VS Code API so extension behavior can be
// tested with `node --test` without a VS Code host or any external service.
function makeMockVscode() {
    const posted = [];
    const appliedEdits = [];
    const settings = {
        'adapter.enabled': true,
        'adapter.model': 'test-model',
        'adapter.host': '127.0.0.1',
        'adapter.port': 11434,
        'adapter.explainTokens': 0
    };
    const registered = {};
    const globalState = {
        data: {},
        get(key, fallback) { return key in this.data ? this.data[key] : fallback; },
        async update(key, value) { this.data[key] = value; }
    };
    let panel = null;

    class Range {
        constructor(start, end) { this.start = start; this.end = end; }
    }
    class WorkspaceEdit {
        replace(uri, range, text) { appliedEdits.push({ uri, range, text }); }
    }
    const vscode = {
        ViewColumn: { Active: 1, Beside: 2 },
        StatusBarAlignment: { Right: 2 },
        ConfigurationTarget: { Global: 1 },
        Range,
        WorkspaceEdit,
        commands: {
            registerCommand(id, cb) { registered[id] = cb; return { dispose() {} }; },
            async executeCommand(id, ...args) {
                return registered[id] ? registered[id](...args) : undefined;
            }
        },
        workspace: {
            getConfiguration() {
                return {
                    get(key, fallback) {
                        return key.startsWith('adapter.') ? settings[key] : fallback;
                    },
                    async update(key, value) { settings[key] = value; }
                };
            },
            async applyEdit() { return true; }
        },
        window: {
            activeTextEditor: {
                document: { uri: 'untitled:test', getText() { return '// php code echo hello'; } },
                selection: new Range({ line: 0, character: 0 }, { line: 0, character: 10 })
            },
            createWebviewPanel() {
                panel = {
                    webview: {
                        cspSource: 'csp',
                        html: '',
                        postMessage(message) { posted.push(message); return Promise.resolve(true); },
                        onDidReceiveMessage(cb) { this.handler = cb; }
                    },
                    onDidDispose() {},
                    reveal() {}
                };
                return panel;
            },
            createStatusBarItem() { return { show() {}, dispose() {} }; }
        }
    };
    return { vscode, posted, appliedEdits, settings, globalState, registered, getPanel: () => panel };
}

function loadExtensionWithMock(mock, adapterStub) {
    const extensionPath = require.resolve('../extension.js');
    for (const key of Object.keys(require.cache)) {
        if (key === extensionPath || key.startsWith(require('node:path').dirname(extensionPath) + '/')) {
            delete require.cache[key];
        }
    }
    const originalLoad = Module._load;
    Module._load = function (request, parent, isMain) {
        if (request === 'vscode') { return mock.vscode; }
        if (adapterStub && request === './adapter') { return adapterStub; }
        return originalLoad.apply(this, arguments);
    };
    try {
        return require(extensionPath);
    } finally {
        Module._load = originalLoad;
    }
}

async function waitFor(predicate, timeoutMs = 3000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        if (predicate()) { return; }
        await new Promise((resolve) => setTimeout(resolve, 20));
    }
    throw new Error('timed out waiting for condition');
}

test('history normalization caps and sanitizes stored data', () => {
    const ext = loadExtensionWithMock(makeMockVscode());
    const raw = {
        activeId: 'missing',
        chats: [
            null,
            {
                id: 'c1',
                title: 'First',
                messages: [
                    { role: 'user', text: 'hi', hints: ['a', 'b'] },
                    { role: 'system', text: 'ignored' },
                    { role: 'assistant', text: '', label: 'ignored' }
                ]
            }
        ]
    };
    const normalized = ext.normalizeHistory(raw);
    assert.equal(normalized.schema, ext.HISTORY_SCHEMA);
    assert.equal(normalized.chats.length, 1);
    assert.equal(normalized.activeId, 'c1');
    assert.equal(normalized.chats[0].messages.length, 1);
    assert.equal(normalized.chats[0].messages[0].role, 'user');
    assert.deepEqual(ext.normalizeHistory(null).chats, []);
    assert.equal(ext.normalizeHistory(ext.emptyHistory()).activeId, '');
});

test('secret guard blocks before sending and explicit override sends', async () => {
    const mock = makeMockVscode();
    let generateCalls = 0;
    const server = http.createServer((req, res) => {
        res.setHeader('Content-Type', 'application/json');
        if (req.url === '/api/tags') {
            res.end(JSON.stringify({ models: [{ name: 'test-model' }] }));
            return;
        }
        if (req.url === '/api/ps') {
            res.end(JSON.stringify({ models: [] }));
            return;
        }
        req.resume();
        req.on('end', () => {
            generateCalls += 1;
            res.end(JSON.stringify({
                response: 'LOCAL OK',
                done: true,
                done_reason: 'stop',
                eval_count: 1
            }));
        });
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    mock.settings['adapter.port'] = server.address().port;
    const ext = loadExtensionWithMock(mock);
    try {
        ext.activate({ subscriptions: [], globalState: mock.globalState });
        ext.openPanel({ subscriptions: [], globalState: mock.globalState });
        await mock.getPanel().webview.handler({ type: 'ready' });

        const token = 'ghp_abcdefghijklmnopqrstuvwxyz123456';
        const blocked = await ext.answerMessage(token, 'general', false);
        assert.equal(blocked, null);
        assert.equal(generateCalls, 0);
        assert.ok(mock.posted.some((m) => m.type === 'notice' && m.label === 'SECRET GUARD — nothing sent'));

        const allowed = await ext.answerMessage(token, 'general', true);
        assert.ok(allowed);
        assert.equal(allowed.source, 'local-ollama',
            JSON.stringify(mock.posted.filter((m) => m.type === 'notice').map((m) => m.label)));
        assert.equal(generateCalls, 1);
    } finally {
        server.closeAllConnections();
        server.close();
    }
});

test('cancel aborts in-flight request without fallback reply', async () => {
    const mock = makeMockVscode();
    const server = http.createServer((req, res) => {
        if (req.url === '/api/tags') {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ models: [{ name: 'test-model' }] }));
            return;
        }
        // Hold /api/generate open so cancel can abort it.
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    mock.settings['adapter.port'] = server.address().port;
    const ext = loadExtensionWithMock(mock);
    try {
        ext.activate({ subscriptions: [], globalState: mock.globalState });
        ext.openPanel({ subscriptions: [], globalState: mock.globalState });
        await mock.getPanel().webview.handler({ type: 'ready' });
        const pending = ext.answerMessage('hello', 'general');
        await waitFor(() => mock.posted.some((m) => m.type === 'progress' && m.active === true));
        assert.equal(ext.cancelModelRequest(true), true);
        assert.equal(await pending, null);
        assert.ok(mock.posted.some((m) => m.type === 'notice' && /cancelled/.test(m.label)));
    } finally {
        server.closeAllConnections();
        server.close();
    }
});

test('readiness status, latency, timeout hint and explicit editor actions', async () => {
    const mock = makeMockVscode();
    let generateResult = { response: 'LOCAL OK', done: true, done_reason: 'stop', eval_count: 1 };
    const server = http.createServer((req, res) => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        if (req.url === '/api/tags') {
            res.end(JSON.stringify({ models: [{ name: 'test-model' }] }));
        } else if (req.url === '/api/ps') {
            res.end(JSON.stringify({ models: [{ name: 'test-model', expires_at: '2026-12-24T12:00:00Z' }] }));
        } else {
            res.end(JSON.stringify(generateResult));
        }
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    mock.settings['adapter.port'] = server.address().port;
    const ext = loadExtensionWithMock(mock);
    const realAdapter = require('../adapter.js');
    const timeoutStub = Object.assign({}, realAdapter, {
        sendChat: async () => { throw new Error('local model timeout during answer generation'); }
    });
    const extWithTimeout = loadExtensionWithMock(mock, timeoutStub);
    try {
        ext.activate({ subscriptions: [], globalState: mock.globalState });
        ext.openPanel({ subscriptions: [], globalState: mock.globalState });
        await mock.getPanel().webview.handler({ type: 'ready' });
        extWithTimeout.activate({ subscriptions: [], globalState: mock.globalState });
        extWithTimeout.openPanel({ subscriptions: [], globalState: mock.globalState });
        await mock.getPanel().webview.handler({ type: 'ready' });
        await waitFor(() => mock.posted.some((m) => m.type === 'modelStatus'));

        const status = await ext.refreshModelStatus();
        assert.equal(status.installed, true);
        assert.equal(status.resident, true);

        const firstReply = await ext.answerMessage('hello', 'general');
        assert.equal(firstReply.source, 'local-ollama',
            JSON.stringify(mock.posted.filter((m) => m.type === 'notice').map((m) => m.label)));
        await waitFor(() => mock.posted.some(
            (m) => m.type === 'modelStatus' && m.status && m.status.lastLatencyMs > 0
        ), 3000);
        const latencyStatus = mock.posted.filter(
            (m) => m.type === 'modelStatus' && m.status && m.status.lastLatencyMs > 0
        ).pop().status;
        assert.equal(latencyStatus.lastLatencyOutcome, 'ok');

        assert.equal(await ext.insertIntoEditor('echo hello', 'cursor'), true);
        assert.equal(await ext.insertIntoEditor('echo replaced', 'replace'), true);
        assert.equal(mock.appliedEdits.length, 2);
        assert.equal(mock.appliedEdits[1].text, 'echo replaced');

        // Model selection writes only aiChat.adapter.model and never enables.
        await ext.setAdapterModel('hf.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF:Q4_K_M');
        assert.equal(mock.settings['adapter.enabled'], true); // unchanged from fixture
        assert.equal(
            mock.settings['adapter.model'],
            'hf.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF:Q4_K_M'
        );

        // Simulated timeout on a non-default model offers the one-click switch.
        mock.settings['adapter.model'] = 'hf.co/Qwen/Qwen2.5-3B-Instruct-GGUF:Q4_K_M';
        const postedBefore = mock.posted.length;
        const timedOut = await extWithTimeout.answerMessage('slow question', 'general');
        assert.equal(timedOut.source, 'offline');
        const hint = mock.posted.slice(postedBefore).find((m) => m.action === 'useFastModel');
        assert.ok(hint, 'timeout hint should offer Use 0.5B instead');
        assert.match(hint.actionLabel, /0\.5B/);
    } finally {
        ext.deactivate();
        extWithTimeout.deactivate();
        server.closeAllConnections();
        server.close();
    }
});

test('diagnostics report is local, sanitized and command-accessible', async () => {
    const mock = makeMockVscode();
    mock.settings['adapter.enabled'] = false;
    const secret = 'ghp_abcdefghijklmnopqrstuvwxyz123456';
    const realAdapter = require('../adapter.js');
    const stub = Object.assign({}, realAdapter, {
        sendChat: async () => { throw new Error('failure with ' + secret + ' /secret/path'); }
    });
    const ext = loadExtensionWithMock(mock, stub);
    mock.globalState.data[ext.HISTORY_KEY] = {
        activeId: 'c1',
        chats: [{ id: 'c1', title: 'Test', messages: [{ role: 'user', text: secret }] }]
    };
    ext.activate({ subscriptions: [], globalState: mock.globalState });
    ext.openPanel({ subscriptions: [], globalState: mock.globalState });
    await mock.getPanel().webview.handler({ type: 'ready' });
    try {
        const clean = ext.diagnosticsSnapshot();
        assert.equal(clean.schema, 'ai-chat-diagnostics/v1');
        assert.equal(clean.enabled, false);
        assert.equal(clean.lastError, 'none');
        assert.equal(clean.lastLatency, 'none');
        assert.match(clean.history, /chats \/ 1 messages/);
        assert.equal(JSON.stringify(clean).includes(secret), false);

        // A sanitized failure reason is recorded for diagnostics without raw text.
        mock.settings['adapter.enabled'] = true;
        const failed = await ext.answerMessage('hello', 'general');
        assert.equal(failed.source, 'offline');
        const afterFailure = ext.diagnosticsSnapshot();
        assert.notEqual(afterFailure.lastError, 'none');
        assert.equal(afterFailure.lastError.includes(secret), false);
        assert.equal(afterFailure.lastError.includes('/secret/path'), false);
        assert.match(afterFailure.lastLatency, /\(failed\)|\(timeout\)/);

        const before = mock.posted.length;
        await mock.registered['aiChat.diagnostics']();
        const diag = mock.posted.slice(before).find((m) => m.type === 'diagnostics');
        assert.ok(diag, 'aiChat.diagnostics command should post a diagnostics report');
        assert.equal(diag.report.schema, 'ai-chat-diagnostics/v1');
    } finally {
        ext.deactivate();
    }
});

test('toggleModel enable posts labelled notice without config ReferenceError (regression)', async () => {
    const mock = makeMockVscode();
    mock.settings['adapter.enabled'] = false;
    const realAdapter = require('../adapter.js');
    const stub = Object.assign({}, realAdapter, {
        warmModel: async () => true,
        getModelStatus: async () => ({ reachable: true, installed: true, resident: true, error: null, model: 'test-model', host: '127.0.0.1', port: 11434, checkedAt: new Date().toISOString(), expiresAt: null, sizeBytes: null, schema: 'ai-chat-model-status/v1' })
    });
    const ext = loadExtensionWithMock(mock, stub);
    const context = { subscriptions: [], globalState: mock.globalState };
    ext.activate(context);
    ext.openPanel(context);
    await mock.getPanel().webview.handler({ type: 'ready' });
    try {
        const before = mock.posted.length;
        await mock.getPanel().webview.handler({ type: 'toggleModel', enabled: true });
        assert.equal(mock.settings['adapter.enabled'], true);
        const posted = mock.posted.slice(before);
        assert.ok(posted.some((m) => /LOCAL MODEL — loopback only/.test(String(m.label || ''))),
            'enable should post loopback-only notice');
        assert.ok(posted.some((m) => String(m.answer || '').includes('Installed loopback model enabled')),
            'enable notice should mention enabled model');
        const n2 = mock.posted.length;
        await mock.getPanel().webview.handler({ type: 'toggleModel', enabled: false });
        assert.equal(mock.settings['adapter.enabled'], false);
        assert.ok(mock.posted.slice(n2).some((m) => /OFFLINE SAMPLE/.test(String(m.label || ''))),
            'disable should restore offline label');
    } finally {
        ext.__reset();
        ext.deactivate();
    }
});
