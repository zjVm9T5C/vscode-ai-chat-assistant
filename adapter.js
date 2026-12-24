'use strict';

// Optional loopback-only AI adapter for the already-installed local Ollama
// model (the same endpoint used by ~/ai-notes/ask-ollama-pillars.py).
//
// Safety properties:
//   - disabled by default; no request is made unless aiChat.adapter.enabled is true
//   - host must be 127.0.0.1, localhost or ::1; plain http only
//   - unprivileged port only; bounded timeout, request and response sizes
//   - /api/tags is checked first, so a missing model FAILS CLOSED instead of
//     causing Ollama to download one
//   - this module never reads the Salt bridge token, any credential, Pulumi
//     state, cluster state, or any file, and sends no authorization header

const http = require('http');
const { REPLY_SCHEMA, OFFLINE_LABEL } = require('./chat-data');

const ALLOWED_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);
const DEFAULT_MODEL = 'hf.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF:Q4_K_M';
// This host is CPU-only and memory-constrained. The 0.5B model cold-loaded in
// ~66 s and answered on this host; the 3B model repeatedly failed to finish
// loading (llama-server not responding, 499/timeout). The timeout covers a
// cold 0.5B load plus a short answer; 3B can be selected explicitly but may
// not be viable on this hardware.
const DEFAULT_TIMEOUT_MS = 900000;
const DEFAULT_MAX_BYTES = 262144;
const MAX_PROMPT_BYTES = 8000;
const MAX_ANSWER_CHARS = 4000;
const NUM_PREDICT = 48;
const NUM_CTX = 512;
// Detailed Explain answers need a larger generation budget than normal chat.
// Bounded so a slow CPU-only host still finishes within DEFAULT_TIMEOUT_MS.
const DEFAULT_EXPLAIN_PREDICT = 160;
// This host is CPU-only and heavily contended: a 48-token 3B explanation
// measured 727 s, while 160 tokens would exceed the 900 s request bound.
// The 0.5B model is much faster and can produce a longer single answer.
const EXPLAIN_PREDICT_BY_MODEL = Object.freeze({
    'hf.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF:Q4_K_M': 160,
    'hf.co/Qwen/Qwen2.5-3B-Instruct-GGUF:Q4_K_M': 48
});
const FALLBACK_EXPLAIN_PREDICT = 96;
const MAX_EXPLAIN_PREDICT = 384;
const EXPLAIN_NUM_CTX = 1024;
const EXPLAIN_INPUT_MAX = 4000;
// Code continuation uses the smaller chat-sized context to load faster on this
// CPU-only host. Detailed explanations use EXPLAIN_NUM_CTX.
const CODE_NUM_CTX = 512;
const CODE_INPUT_MAX = 2400;

function isLoopback(host) {
    return typeof host === 'string' && ALLOWED_HOSTS.has(host.trim().toLowerCase());
}

function validateReply(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        throw new Error('reply must be a JSON object');
    }
    if (value.schema !== REPLY_SCHEMA) {
        throw new Error('unexpected reply schema: ' + String(value.schema));
    }
    if (typeof value.answer !== 'string' || value.answer.length === 0) {
        throw new Error('reply answer must be a non-empty string');
    }
    if ('hints' in value && !Array.isArray(value.hints)) {
        throw new Error('reply hints must be an array');
    }
    return value;
}

function normalizeModelName(value) {
    const name = String(value == null ? '' : value).trim();
    if (!name) { return DEFAULT_MODEL; }
    // Allow only installed local model identifiers (no URLs, no path traversal).
    if (name.includes('://') || name.includes('..')
        || !/^[A-Za-z0-9][A-Za-z0-9._:\/-]{0,200}$/.test(name)) {
        throw new Error('adapter model must be a simple installed model name');
    }
    return name;
}

function checkOptions(config) {
    const options = config || {};
    const host = options.host === undefined ? '127.0.0.1' : options.host;
    const port = options.port === undefined ? 11434 : Number(options.port);
    const model = normalizeModelName(options.model);
    const timeoutMs = Number(options.timeoutMs === undefined ? DEFAULT_TIMEOUT_MS : options.timeoutMs);
    const maxBytes = Number(options.maxBytes === undefined ? DEFAULT_MAX_BYTES : options.maxBytes);
    const explainPredict = Number(options.explainPredict === undefined
        ? (EXPLAIN_PREDICT_BY_MODEL[model] || FALLBACK_EXPLAIN_PREDICT)
        : options.explainPredict);
    if (!isLoopback(host)) {
        throw new Error('adapter host must be 127.0.0.1, localhost or ::1');
    }
    if (!Number.isInteger(port) || port < 1024 || port > 65535) {
        throw new Error('adapter port must be an unprivileged integer from 1024 to 65535');
    }
    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0 || !Number.isFinite(maxBytes) || maxBytes <= 0) {
        throw new Error('invalid adapter timeout or size limit');
    }
    if (!Number.isInteger(explainPredict) || explainPredict < 32 || explainPredict > MAX_EXPLAIN_PREDICT) {
        throw new Error('explain token limit must be an integer from 32 to ' + MAX_EXPLAIN_PREDICT);
    }
    return { host: host.trim().toLowerCase(), port, model, timeoutMs, maxBytes, explainPredict };
}

function checkPath(path) {
    if (typeof path !== 'string' || !/^\/[A-Za-z0-9/_-]*$/.test(path)) {
        throw new Error('adapter path must be a simple absolute path');
    }
    return path;
}

// Minimal cancellation token shared by one in-flight extension request. Calling
// cancel() destroys the active HTTP socket so the extension host does not keep
// waiting on a long Ollama cold load; callers check token.aborted so a cancelled
// request never posts a fallback or a stale reply.
function createCancelToken() {
    const listeners = new Set();
    const token = {
        aborted: false,
        cancel() {
            if (token.aborted) { return; }
            token.aborted = true;
            for (const listener of Array.from(listeners)) {
                try { listener(); } catch (_) { /* never propagate */ }
            }
            listeners.clear();
        },
        onCancel(listener) {
            if (token.aborted) { listener(); return () => {}; }
            listeners.add(listener);
            return () => { listeners.delete(listener); };
        },
        throwIfCanceled() {
            if (token.aborted) { throw new Error('local model request cancelled'); }
        }
    };
    return token;
}

function getJson(checked, path, token) {
    return new Promise((resolve, reject) => {
        let settled = false;
        let offCancel = null;
        function cleanup() {
            if (offCancel) { offCancel(); offCancel = null; }
        }
        function fail(message) {
            if (!settled) {
                settled = true;
                cleanup();
                reject(new Error(token && token.aborted ? 'local model request cancelled' : message));
            }
        }
        function succeed(value) {
            if (!settled) { settled = true; cleanup(); resolve(value); }
        }
        if (token) {
            try { token.throwIfCanceled(); } catch (error) { fail(error.message); return; }
        }

        const target = {
            host: checked.host,
            port: checked.port,
            path: checkPath(path),
            method: 'GET',
            timeout: checked.timeoutMs,
            headers: { Accept: 'application/json' }
        };
        const call = http.request(target, (response) => {
            if (response.statusCode !== 200) {
                response.resume();
                fail('local model returned HTTP ' + response.statusCode);
                return;
            }
            const chunks = [];
            let size = 0;
            response.on('data', (chunk) => {
                size += chunk.length;
                if (size > checked.maxBytes) {
                    response.destroy();
                    fail('local model response exceeded size limit');
                    return;
                }
                chunks.push(chunk);
            });
            response.on('end', () => {
                try {
                    succeed(JSON.parse(Buffer.concat(chunks).toString('utf8')));
                } catch (error) {
                    fail('invalid local model response: ' + error.message);
                }
            });
            response.on('error', (error) => fail('local model response error: ' + error.message));
        });
        if (token) {
            offCancel = token.onCancel(() => call.destroy(new Error('local model request cancelled')));
        }
        call.on('timeout', () => call.destroy(new Error('local model timeout')));
        call.on('error', (error) => fail('local model request error: ' + error.message));
        call.end();
    });
}

function postJson(checked, path, payload, token) {
    const body = Buffer.from(JSON.stringify(payload), 'utf8');
    if (body.length > MAX_PROMPT_BYTES) {
        return Promise.reject(new Error('prompt exceeded size limit'));
    }
    return new Promise((resolve, reject) => {
        let settled = false;
        let offCancel = null;
        function cleanup() {
            if (offCancel) { offCancel(); offCancel = null; }
        }
        function fail(message) {
            if (!settled) {
                settled = true;
                cleanup();
                reject(new Error(token && token.aborted ? 'local model request cancelled' : message));
            }
        }
        function succeed(value) {
            if (!settled) { settled = true; cleanup(); resolve(value); }
        }
        if (token) {
            try { token.throwIfCanceled(); } catch (error) { fail(error.message); return; }
        }

        const target = {
            host: checked.host,
            port: checked.port,
            path: checkPath(path),
            method: 'POST',
            timeout: checked.timeoutMs,
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                'Content-Length': body.length
            }
        };
        const call = http.request(target, (response) => {
            if (response.statusCode !== 200) {
                response.resume();
                fail('local model returned HTTP ' + response.statusCode);
                return;
            }
            const chunks = [];
            let size = 0;
            response.on('data', (chunk) => {
                size += chunk.length;
                if (size > checked.maxBytes) {
                    response.destroy();
                    fail('local model response exceeded size limit');
                    return;
                }
                chunks.push(chunk);
            });
            response.on('end', () => {
                try {
                    succeed(JSON.parse(Buffer.concat(chunks).toString('utf8')));
                } catch (error) {
                    fail('invalid local model response: ' + error.message);
                }
            });
            response.on('error', (error) => fail('local model response error: ' + error.message));
        });
        if (token) {
            offCancel = token.onCancel(() => call.destroy(new Error('local model request cancelled')));
        }
        call.on('timeout', () => call.destroy(new Error('local model timeout during '
            + (path === '/api/generate'
                ? 'answer generation (cold load or slow CPU generation)'
                : path === '/api/tags' ? 'installed-model check' : 'model check'))));
        call.on('error', (error) => fail('local model request error: ' + error.message));
        call.write(body);
        call.end();
    });
}

// Refuse to ask a model that is not already present. This prevents Ollama from
// downloading a model on demand, which is explicitly out of scope.
async function ensureModelInstalled(checked, token) {
    const tags = await getJson(checked, '/api/tags', token);
    const models = Array.isArray(tags.models) ? tags.models : [];
    const found = models.some((entry) => entry && (entry.name === checked.model || entry.model === checked.model));
    if (!found) {
        throw new Error('local model is not installed; no download was attempted: ' + checked.model);
    }
    return true;
}

// Short, bounded readiness check on loopback /api/tags + /api/ps. It never
// loads or downloads a model; it only reports whether the selected model is
// installed and currently resident in Ollama.
async function getModelStatus(options, token) {
    const checked = checkOptions(options);
    const quick = Object.assign({}, checked, { timeoutMs: Math.min(checked.timeoutMs, 15000) });
    const status = {
        schema: 'ai-chat-model-status/v1',
        host: quick.host,
        port: quick.port,
        model: quick.model,
        checkedAt: new Date().toISOString(),
        reachable: false,
        installed: false,
        resident: false,
        expiresAt: null,
        sizeBytes: null,
        error: null
    };
    let tags;
    try {
        tags = await getJson(quick, '/api/tags', token);
    } catch (error) {
        if (token && token.aborted) { throw error; }
        status.error = 'tags check failed: ' + describeFailure(error, quick.model);
        return status;
    }
    if (token) { token.throwIfCanceled(); }
    const installedModels = Array.isArray(tags.models) ? tags.models : [];
    status.reachable = true;
    status.installed = installedModels.some((entry) => entry
        && (entry.name === quick.model || entry.model === quick.model));

    let ps;
    try {
        ps = await getJson(quick, '/api/ps', token);
    } catch (error) {
        if (token && token.aborted) { throw error; }
        status.error = 'ps check failed: ' + describeFailure(error, quick.model);
        return status;
    }
    const loaded = Array.isArray(ps.models) ? ps.models : [];
    const match = loaded.find((entry) => entry
        && (entry.name === quick.model || entry.model === quick.model));
    status.resident = !!match;
    if (match) {
        status.expiresAt = match.expires_at ? String(match.expires_at) : null;
        status.sizeBytes = Number.isFinite(match.size) ? match.size
            : (Number.isFinite(match.size_vram) ? match.size_vram : null);
    }
    return status;
}

// Turn a low-level adapter error into a short, actionable reason that fits the
// 140-character label cap and never contains credentials or host paths.
function describeFailure(error, model) {
    const message = String((error && error.message) || error || 'unknown error');
    if (message.includes('local model request cancelled')) { return 'cancelled by user'; }
    if (message.includes('local model timeout')) {
        return message.includes('answer generation')
            ? 'timed out (900s) generating — likely cold load under host load; check status or use 0.5B'
            : 'timed out (15s) checking installed model on loopback';
    }
    if (message.includes('not installed')) {
        return 'selected model is not installed; no download was attempted';
    }
    const match = message.match(/HTTP (\d+)/);
    if (match) {
        return 'local Ollama returned HTTP ' + match[1]
            + ' (model may still be loading or busy under load)';
    }
    // Never echo low-level error text: it may include host paths or credentials.
    if (message.includes('empty answer')) { return 'local Ollama returned an empty answer'; }
    if (message.includes('size limit')) { return 'local Ollama response exceeded the size limit'; }
    if (message.includes('invalid local model response')) { return 'local Ollama returned invalid JSON'; }
    if (message.includes('ECONNREFUSED') || message.includes('connection')) {
        return 'loopback Ollama refused or closed the connection (check that Ollama is running)';
    }
    return 'local model request failed (check loopback readiness with Warm model or Diagnostics)';
}

// Load the already-installed model ahead of the first real question, so the
// chat is not stuck behind a cold load. Still fails closed if the model is
// absent; it never asks Ollama to download anything.
async function warmModel(options, token) {
    const checked = checkOptions(options);
    await ensureModelInstalled(checked, token);
    await postJson(checked, '/api/generate', {
        model: checked.model,
        prompt: 'Reply with exactly: OK',
        stream: false,
        keep_alive: '30m',
        options: { temperature: 0, num_predict: 1, num_ctx: 64 }
    }, token);
    return true;
}

function buildPrompt(message, topic) {
    return [
        'You are a short, careful assistant for a local hardened host.',
        'Topic: ' + String(topic || 'general') + '.',
        'Answer in at most five short lines. No credentials, no network instructions, no code execution.',
        'Question: ' + String(message || '').slice(0, 2000),
        'Answer:'
    ].join('\n');
}

// Ollama reports done_reason "length" when it stopped at num_predict, and
// returns a context token list that can be replayed to continue generation.
function continuationState(result) {
    const context = Array.isArray(result.context) ? result.context.slice(-NUM_CTX) : [];
    const truncated = result.done_reason === 'length'
        || (Number.isFinite(result.eval_count) && result.eval_count >= NUM_PREDICT);
    return { context, truncated };
}

async function sendChat(options, message, topic, token) {
    const checked = checkOptions(options);
    await ensureModelInstalled(checked, token);

    const result = await postJson(checked, '/api/generate', {
        model: checked.model,
        prompt: buildPrompt(message, topic),
        stream: false,
        keep_alive: '30m',
        options: { temperature: 0, num_predict: NUM_PREDICT, num_ctx: NUM_CTX }
    }, token);

    if (typeof result.response !== 'string' || result.response.trim().length === 0) {
        throw new Error('local model returned an empty answer');
    }

    const state = continuationState(result);
    return validateReply({
        schema: REPLY_SCHEMA,
        source: 'local-ollama',
        label: 'LOCAL MODEL — ' + checked.model,
        offlineLabel: OFFLINE_LABEL,
        topic: String(topic || 'general'),
        answer: result.response.trim().slice(0, MAX_ANSWER_CHARS),
        hints: [' LOCAL MODEL OUTPUT — verify against host evidence before acting.'],
        truncated: state.truncated,
        context: state.truncated ? state.context : []
    });
}

// Detailed explanation prompt used by the Explain button when the installed
// loopback model is enabled. The user's pasted code/command/error is the model
// input; no file, credential, or non-loopback resource is read.
function buildExplainPrompt(text) {
    return [
        'You are a careful, thorough tutor for a hardened Linux host.',
        'Give a long, detailed, step-by-step explanation of the input below.',
        'Cover: what each part does, why it matters, concrete examples, likely',
        'pitfalls, and safe read-only checks. Do not invent credentials, do not',
        'suggest disabling security controls, and do not claim to run commands.',
        'Answer in clear sections and be explicit rather than brief.',
        'INPUT TO EXPLAIN:',
        String(text || '').slice(0, EXPLAIN_INPUT_MAX),
        'DETAILED EXPLANATION:'
    ].join('\n');
}

// Sends the Explain button's input to the selected installed loopback model and
// returns a longer labelled answer. Always uses /api/tags pre-flight and the
// same loopback-only bounds as sendChat; never downloads a model.
async function sendExplain(options, text, token) {
    const checked = checkOptions(options);
    const input = String(text || '').trim();
    if (!input) {
        throw new Error('nothing to explain');
    }
    await ensureModelInstalled(checked, token);
    const prompt = buildExplainPrompt(input);
    if (Buffer.byteLength(prompt, 'utf8') > MAX_PROMPT_BYTES) {
        throw new Error('explain input exceeded size limit');
    }

    const result = await postJson(checked, '/api/generate', {
        model: checked.model,
        prompt,
        stream: false,
        keep_alive: '30m',
        options: {
            temperature: 0,
            num_predict: checked.explainPredict,
            num_ctx: EXPLAIN_NUM_CTX
        }
    }, token);

    if (typeof result.response !== 'string' || result.response.trim().length === 0) {
        throw new Error('local model returned an empty explanation');
    }
    const truncated = result.done_reason === 'length'
        || (Number.isFinite(result.eval_count) && result.eval_count >= checked.explainPredict);
    return validateReply({
        schema: REPLY_SCHEMA,
        source: 'local-ollama',
        label: 'LOCAL MODEL — detailed explanation (' + checked.model + ')',
        offlineLabel: OFFLINE_LABEL,
        topic: 'explain',
        answer: result.response.trim().slice(0, MAX_ANSWER_CHARS),
        hints: [' LOCAL MODEL OUTPUT — verify against host evidence before acting.'],
        truncated,
        context: truncated && Array.isArray(result.context)
            ? result.context.slice(-EXPLAIN_NUM_CTX) : [],
        explain: true,
        explainInputChars: input.length,
        modelInput: prompt
    });
}

// Build a code-continuation prompt from free-form user input (a comment,
// pseudocode, or a code fragment). Works for every programming language; the
// model is asked to respect the user's comment style and not invent secrets.
function buildCodePrompt(text) {
    return [
        'Continue this code request in the requested programming language.',
        'Return code only plus brief comments. No real credentials/keys/hosts;',
        'use placeholders like DB_HOST/DB_USER/DB_PASS for DB examples.',
        'If reverse engineering is requested, give safe legal high-level steps only.',
        'REQUEST:',
        String(text || '').slice(0, CODE_INPUT_MAX),
        'CODE:'
    ].join('\n');
}

async function sendCodeContinue(options, text, token) {
    const checked = checkOptions(options);
    const input = String(text || '').trim();
    if (!input) { throw new Error('nothing to continue'); }
    await ensureModelInstalled(checked, token);
    const prompt = buildCodePrompt(input);
    if (Buffer.byteLength(prompt, 'utf8') > MAX_PROMPT_BYTES) {
        throw new Error('code input exceeded size limit');
    }

    const result = await postJson(checked, '/api/generate', {
        model: checked.model,
        prompt,
        stream: false,
        keep_alive: '30m',
        options: {
            temperature: 0,
            num_predict: checked.explainPredict,
            num_ctx: CODE_NUM_CTX
        }
    }, token);

    if (typeof result.response !== 'string' || result.response.trim().length === 0) {
        throw new Error('local model returned an empty code answer');
    }
    const truncated = result.done_reason === 'length'
        || (Number.isFinite(result.eval_count) && result.eval_count >= checked.explainPredict);
    return validateReply({
        schema: REPLY_SCHEMA,
        source: 'local-ollama',
        label: 'LOCAL MODEL — code continuation (' + checked.model + ')',
        offlineLabel: OFFLINE_LABEL,
        topic: 'code',
        answer: result.response.trim().slice(0, MAX_ANSWER_CHARS),
        hints: [' LOCAL MODEL OUTPUT — verify code before running; no real credentials were provided.'],
        truncated,
        context: truncated && Array.isArray(result.context)
            ? result.context.slice(-CODE_NUM_CTX) : [],
        code: true,
        codeInputChars: input.length,
        modelInput: prompt
    });
}

// Repetition checks for continued answers. The small deterministic model can
// fall into a numbered-list loop where only the number changes ("3. Use a CDN",
// "4. Use a CDN"). Comparing whole answers or just their starts misses that, so
// compare marker-stripped lines and also cap how many Continue steps are used.
function normalizeAnswer(value) {
    return String(value || '').replace(/\s+/g, ' ').trim();
}

function meaningfulLines(value) {
    return String(value || '').split(/\r?\n/)
        .map((line) => String(line).replace(/^\s*(?:[-*+]|\d+[.)])\s+/, '').trim())
        .filter((line) => line.length >= 25);
}

function sameContent(a, b) {
    if (a === b) { return true; }
    const length = Math.min(a.length, b.length, 60);
    return length >= 30 && a.slice(0, length) === b.slice(0, length);
}

function detectRepetition(answer, prior) {
    const cleanAnswer = normalizeAnswer(answer);
    const cleanPrior = normalizeAnswer(prior);
    const head = cleanAnswer.slice(0, 60);
    if (cleanAnswer === cleanPrior
        || (cleanAnswer.length >= 60 && (cleanPrior.startsWith(head) || cleanPrior.includes(head)))) {
        return true;
    }
    const priorLines = meaningfulLines(prior);
    const answerLines = meaningfulLines(answer);
    if (!answerLines.length || !priorLines.length) { return false; }
    let copied = 0;
    for (const line of answerLines) {
        if (priorLines.some((old) => sameContent(old, line))) { copied += 1; }
    }
    if (copied >= Math.ceil(answerLines.length / 2)) { return true; }
    const seen = [];
    let selfRepeat = 0;
    for (const line of answerLines) {
        if (seen.some((old) => sameContent(old, line))) { selfRepeat += 1; }
        else { seen.push(line); }
    }
    return selfRepeat >= 2;
}

// Continue a truncated answer by replaying Ollama's context AND seeding the
// prompt with the tail of the answer it already produced. The explicit
// "continue this paragraph please :" instruction keeps the small deterministic
// model in paragraph-continuation mode instead of restarting the answer.
// This is still the same installed model on loopback; no new model is loaded.
async function continueChat(options, context, topic, priorAnswer, token) {
    const checked = checkOptions(options);
    if (!Array.isArray(context) || context.length === 0) {
        throw new Error('no continuation context available');
    }
    const prior = String(priorAnswer || '').trim();
    if (!prior) {
        throw new Error('no previous answer available to continue');
    }
    await ensureModelInstalled(checked, token);

    const tail = prior.slice(-120);
    const result = await postJson(checked, '/api/generate', {
        model: checked.model,
        prompt: 'continue this paragraph please :\n' + tail,
        context: context.slice(-NUM_CTX),
        stream: false,
        keep_alive: '30m',
        options: { temperature: 0, num_predict: NUM_PREDICT, num_ctx: NUM_CTX }
    }, token);

    if (typeof result.response !== 'string' || result.response.trim().length === 0) {
        throw new Error('local model returned an empty continuation');
    }

    const answer = result.response.trim().slice(0, MAX_ANSWER_CHARS);
    // Safety net: whole-answer repeats, marker-only numbered loops and repeated
    // lines inside one continuation are all marked so the caller adds nothing.
    const repeated = detectRepetition(answer, prior);

    const state = continuationState(result);
    return validateReply({
        schema: REPLY_SCHEMA,
        source: 'local-ollama',
        label: 'LOCAL MODEL — continued',
        offlineLabel: OFFLINE_LABEL,
        topic: String(topic || 'general'),
        answer,
        hints: [' LOCAL MODEL CONTINUATION — verify against host evidence before acting.'],
        truncated: state.truncated,
        context: state.truncated ? state.context : [],
        repeated
    });
}

module.exports = {
    MODEL: DEFAULT_MODEL,
    DEFAULT_MODEL,
    REPLY_SCHEMA,
    ALLOWED_HOSTS: Array.from(ALLOWED_HOSTS),
    DEFAULT_TIMEOUT_MS,
    DEFAULT_EXPLAIN_PREDICT,
    EXPLAIN_PREDICT_BY_MODEL,
    MAX_EXPLAIN_PREDICT,
    EXPLAIN_NUM_CTX,
    createCancelToken,
    normalizeModelName,
    isLoopback,
    validateReply,
    ensureModelInstalled,
    getModelStatus,
    describeFailure,
    warmModel,
    sendChat,
    sendExplain,
    sendCodeContinue,
    continueChat,
    continuationState,
    detectRepetition
};
