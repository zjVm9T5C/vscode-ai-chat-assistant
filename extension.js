'use strict';

const vscode = require('vscode');
const crypto = require('node:crypto');
const os = require('node:os');
const path = require('node:path');
const {
    createSampleSnapshot, offlineReply, developerExplain, hintsDocumentText,
    chatDocumentText, HINTS_LABEL, CHAT_EXPORT_LABEL, TOPICS, TOPIC_LABEL, REPLY_SCHEMA
} = require('./chat-data');
const {
    sendChat, sendExplain, sendCodeContinue, continueChat, warmModel,
    getModelStatus, describeFailure, createCancelToken,
    DEFAULT_MODEL, MAX_EXPLAIN_PREDICT, normalizeModelName
} = require('./adapter');
const { renderChatHtml } = require('./chat');
const { offlineCodeContinue } = require('./code-detect');
const { scanForSecrets, secretGuardNotice } = require('./secret-guard');
const {
    FEATURE_IDS,
    normalizeFeatureFlags,
    planFromSettings,
    settingKey,
    summary: autoConfigSummary
} = require('./auto-config');

const PANEL_TYPE = 'aiChatAssistant';
// A small deterministic local model can keep producing the same numbered item
// forever. Retire Continue after this many steps in one chain; a new question
// resets the counter.
const MAX_CONTINUES = 5;
// Installed loopback models offered in the chat header picker. Both are already
// present on this host in Ollama's /api/tags; picking one only writes the
// aiChat.adapter.model setting and never enables the adapter or downloads.
const MODEL_OPTIONS = Object.freeze([
    Object.freeze({
        id: 'hf.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF:Q4_K_M',
        label: 'Qwen2.5 0.5B — fast (default)'
    }),
    Object.freeze({
        id: 'hf.co/Qwen/Qwen2.5-3B-Instruct-GGUF:Q4_K_M',
        label: 'Qwen2.5 3B — detailed, slower'
    })
]);

// Chat history lives only in VS Code's ExtensionContext.globalState. There is
// no file, network, command, token or credential access anywhere in this path.
const HISTORY_KEY = 'aiChat.history.v1';
const HISTORY_SCHEMA = 'ai-chat-history/v1';
const EASY_READ_KEY = 'aiChat.easyRead.v1';
const HISTORY_LIMITS = Object.freeze({
    maxChats: 30,
    maxMessages: 100,
    maxMessageChars: 4000,
    maxHints: 8
});

let currentPanel = null;
let cachedState = null;
let extensionContext = null;
let history = null;
// Plain high-contrast reading mode. Stored locally like history; no settings
// file, network or credential access. null means "not loaded yet".
let easyRead = null;
// Only the most recent model reply can be continued. Cleared on a new
// question, a chat switch, a cancel, disable, or panel close so no stale
// context is replayed into another conversation.
let continuation = null;
let continueCount = 0;
// At most one installed-model request is in flight. Its cancel token destroys
// the loopback HTTP socket on demand and prevents a stale reply from landing
// in another chat. Messages sent before the webview finishes loading are queued
// and flushed when the webview posts 'ready'.
let activeCancelToken = null;
let webviewReady = false;
let pendingWebviewMessages = [];
// Last loopback /api/tags + /api/ps readiness snapshot (never credentials).
let lastModelStatus = null;
// Last sanitized model failure reason (describeFailure output only, never raw
// error text, host paths or credentials). Cleared on successful model calls.
let lastModelError = null;
// In-memory only: last successful/failed request duration per model name.
const modelLatency = Object.create(null);

function recordModelLatency(model, startedAt, outcome) {
    if (!model || !Number.isFinite(startedAt)) { return; }
    const state = String(outcome || 'ok').slice(0, 20);
    modelLatency[model] = {
        ms: Math.max(1, Date.now() - startedAt),
        at: nowIso(),
        outcome: state
    };
    if (state === 'ok') { lastModelError = null; }
}

// Bounded readiness check used by the header status line and after failures.
async function refreshModelStatus() {
    const config = adapterOptions();
    const quick = {
        host: config.host,
        port: config.port,
        model: config.model,
        timeoutMs: 15000
    };
    try {
        lastModelStatus = await getModelStatus(quick);
    } catch (error) {
        lastModelStatus = {
            schema: 'ai-chat-model-status/v1',
            host: quick.host,
            port: quick.port,
            model: quick.model,
            checkedAt: nowIso(),
            reachable: false,
            installed: false,
            resident: false,
            error: describeFailure(error, quick.model)
        };
    }
    const latency = modelLatency[quick.model];
    if (latency) {
        lastModelStatus.lastLatencyMs = latency.ms;
        lastModelStatus.lastLatencyAt = latency.at;
        lastModelStatus.lastLatencyOutcome = latency.outcome;
    }
    postToPanel({ type: 'modelStatus', status: lastModelStatus });
    return lastModelStatus;
}

// When a slower model times out on this CPU-only host, offer a one-click switch
// to the already-installed 0.5B model. Writes aiChat.adapter.model only; never
// enables the adapter or downloads anything.
function maybeTimeoutHint(error, config) {
    const message = String((error && error.message) || '');
    if (!message.includes('local model timeout') || !config || config.model === DEFAULT_MODEL) {
        return;
    }
    postToPanel({
        type: 'notice',
        answer: 'The selected model (' + config.model + ') timed out on this CPU-only host. '
            + 'Qwen2.5 0.5B (already installed) is much faster. Click "Use 0.5B instead" to switch '
            + 'models only; this does not enable the adapter or download anything.',
        label: 'LOCAL MODEL — faster model available',
        hints: [],
        action: 'useFastModel',
        actionLabel: 'Use 0.5B instead'
    });
}

function statusHint() {
    const status = lastModelStatus;
    if (!status) { return ''; }
    if (status.reachable === false) { return 'Model status: unreachable on loopback'; }
    if (!status.installed) { return 'Model status: selected model not installed (no download attempted)'; }
    return status.resident
        ? 'Model status: resident in Ollama (ready)'
        : 'Model status: installed but not loaded (cold load needed)';
}

function describeModelError(error, config) {
    const reason = describeFailure(error, config && config.model);
    const hint = statusHint();
    return (reason + (hint ? ' — ' + hint : '')).slice(0, 200);
}

function recordModelFailure(error, config, startedAt) {
    recordModelLatency(config.model, startedAt,
        String(error.message || '').includes('timeout') ? 'timeout' : 'failed');
    lastModelError = describeModelError(error, config);
    return lastModelError;
}

// Local, read-only diagnostics summary for the chat Diagnostics button and
// aiChat.diagnostics command. Contains only settings, sanitized readiness/error
// text, in-memory latency and local history counts — never credentials or paths.
function diagnosticsSnapshot() {
    const config = adapterOptions();
    const status = lastModelStatus;
    const latency = modelLatency[config.model] || null;
    let readiness = 'unknown (click Diagnostics or Warm model to check)';
    if (status) {
        if (status.reachable === false) { readiness = 'unreachable on loopback'; }
        else if (!status.installed) { readiness = 'selected model not installed (no download attempted)'; }
        else {
            readiness = status.resident
                ? 'resident in Ollama (ready)'
                : 'installed, not loaded (cold load needed)';
        }
        if (status.error) { readiness += ' — ' + status.error; }
    }
    const state = history || emptyHistory();
    let messageCount = 0;
    let charCount = 0;
    for (const chat of state.chats) {
        for (const msg of chat.messages) {
            messageCount += 1;
            charCount += String(msg.text || '').length;
        }
    }
    return {
        schema: 'ai-chat-diagnostics/v1',
        generatedAt: nowIso(),
        enabled: config.enabled,
        host: config.host,
        port: config.port,
        model: config.model,
        explainPredict: config.explainPredict || 'auto',
        timeoutMs: 900000,
        readinessTimeoutMs: 15000,
        readiness,
        lastError: lastModelError || 'none',
        lastLatency: latency
            ? (latency.ms / 1000).toFixed(1) + 's (' + latency.outcome + ') at ' + latency.at
            : 'none',
        history: state.chats.length + ' chats / ' + messageCount + ' messages / '
            + charCount + ' chars (local only)',
        features: featureFlags(),
        status: status
    };
}

function showDiagnostics() {
    const report = diagnosticsSnapshot();
    if (!currentPanel && extensionContext) { openPanel(extensionContext); }
    postToPanel({ type: 'diagnostics', report });
    return report;
}

// Explicit user action only: inserts the chosen reply into the active editor
// at the cursor or replaces the current selection using VS Code's edit API.
// Never applies anything automatically and never reads/writes files directly.
async function insertIntoEditor(text, mode) {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
        postToPanel({
            type: 'notice',
            answer: 'No active editor. Open a file first, then click Insert at cursor or Replace selection.',
            label: 'EDITOR INSERT — no active editor',
            hints: []
        });
        return false;
    }
    const clean = String(text == null ? '' : text).slice(0, 20000);
    if (!clean) { return false; }
    const replace = mode === 'replace';
    if (replace && editor.selection.isEmpty) {
        postToPanel({
            type: 'notice',
            answer: 'Select the text you want to replace in the editor first, then click Replace selection.',
            label: 'EDITOR INSERT — empty selection',
            hints: []
        });
        return false;
    }
    const range = replace
        ? editor.selection
        : new vscode.Range(editor.selection.active, editor.selection.active);
    const edit = new vscode.WorkspaceEdit();
    edit.replace(editor.document.uri, range, clean);
    const applied = await vscode.workspace.applyEdit(edit);
    postToPanel({
        type: 'notice',
        answer: applied
            ? (replace ? 'Replaced the editor selection with the reply (explicit action).'
                : 'Inserted the reply at the editor cursor (explicit action).')
            : 'VS Code did not apply the editor edit.',
        label: applied ? 'EDITOR INSERT — applied' : 'EDITOR INSERT — failed',
        hints: []
    });
    return applied === true;
}

// User-triggered Warm model: checks /api/ps and loads the selected installed
// model ahead of a question. Uses the same cancelable loopback request path.
async function warmModelRequest() {
    const config = adapterOptions();
    if (!config.enabled) {
        postToPanel({
            type: 'notice',
            answer: 'Enable the installed loopback model first (Use installed model), then click Warm model.',
            label: 'LOCAL MODEL — warm-up skipped',
            hints: []
        });
        return false;
    }
    const token = beginModelRequest(
        'LOCAL MODEL — warming',
        'Checking /api/ps and loading ' + config.model + ' on loopback (no download). Click Cancel request to abort.'
    );
    const startedAt = Date.now();
    try {
        await warmModel({ host: config.host, port: config.port, model: config.model }, token);
        if (token.aborted) { return false; }
        recordModelLatency(config.model, startedAt, 'ok');
        postToPanel({
            type: 'notice',
            answer: 'Installed model is loaded and resident in Ollama. Replies are labelled LOCAL MODEL; verify them against host evidence before acting.',
            label: 'LOCAL MODEL — warm and ready',
            hints: []
        });
        await refreshModelStatus();
        return true;
    } catch (error) {
        if (token.aborted) { return false; }
        const reason = recordModelFailure(error, config, startedAt);
        postToPanel({
            type: 'notice',
            answer: 'Warm-up failed: ' + reason + '. Chat stays on labelled offline answers until the model is available.',
            label: 'LOCAL MODEL — unavailable',
            hints: []
        });
        maybeTimeoutHint(error, config);
        await refreshModelStatus();
        return false;
    } finally {
        endModelRequest(token);
    }
}

function guardInput(text, allowSecrets, label) {
    if (allowSecrets === true) { return null; }
    const scan = scanForSecrets(text);
    if (!scan.flagged) { return null; }
    postToPanel({
        type: 'notice',
        answer: secretGuardNotice(scan),
        label: 'SECRET GUARD — nothing sent',
        hints: []
    });
    return scan;
}

function postToPanel(message) {
    if (!currentPanel || !message) { return; }
    if (webviewReady) {
        const panel = currentPanel;
        panel.webview.postMessage(message);
    } else if (pendingWebviewMessages.length < 30) {
        pendingWebviewMessages.push(message);
    }
}

function beginModelRequest(label, answer) {
    cancelModelRequest(false);
    const token = createCancelToken();
    activeCancelToken = token;
    postToPanel({ type: 'progress', active: true, cancelable: true, label, answer });
    return token;
}

function endModelRequest(token) {
    if (activeCancelToken && (!token || activeCancelToken === token)) {
        activeCancelToken = null;
    }
    postToPanel({ type: 'progress', active: false });
}

// Explicit user Cancel: aborts the loopback HTTP request and shows a labelled
// notice. No offline fallback or model reply is added for a cancelled request.
function cancelModelRequest(showNotice) {
    const token = activeCancelToken;
    if (!token) { return false; }
    token.cancel();
    activeCancelToken = null;
    postToPanel({ type: 'progress', active: false });
    if (showNotice !== false) {
        postToPanel({
            type: 'notice',
            answer: 'Local model request cancelled; no reply was added and no fallback was used.',
            label: 'LOCAL MODEL — cancelled',
            hints: []
        });
    }
    return true;
}

// --- local chat history ------------------------------------------------------
// All helpers below operate on plain, sanitized objects. A malformed or stale
// stored value is normalized rather than trusted, and every write is capped so
// a long-running local session cannot grow without bound.

function nowIso() {
    return new Date().toISOString();
}

function newChatId() {
    return 'chat-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
}

function asText(value, max) {
    const limit = Number.isInteger(max) && max > 0 ? max : 120;
    return String(value == null ? '' : value).slice(0, limit);
}

function emptyHistory() {
    return { schema: HISTORY_SCHEMA, activeId: '', chats: [] };
}

function normalizeMessage(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) { return null; }
    const role = raw.role === 'user' ? 'user' : (raw.role === 'assistant' ? 'assistant' : null);
    if (!role) { return null; }
    const text = asText(raw.text, HISTORY_LIMITS.maxMessageChars);
    if (!text) { return null; }
    const hints = Array.isArray(raw.hints)
        ? raw.hints.slice(0, HISTORY_LIMITS.maxHints).map((hint) => asText(hint, 200)).filter(Boolean)
        : [];
    return {
        role,
        text,
        label: asText(raw.label, 140),
        hints,
        at: asText(raw.at, 40) || nowIso()
    };
}

function normalizeChat(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) { return null; }
    const messages = (Array.isArray(raw.messages) ? raw.messages : [])
        .map(normalizeMessage)
        .filter(Boolean)
        .slice(-HISTORY_LIMITS.maxMessages);
    const timestamp = nowIso();
    const importedChecksum = asText(raw.importedChecksum, 64).toLowerCase();
    return {
        id: asText(raw.id, 80) || newChatId(),
        title: asText(raw.title, 80) || 'New chat',
        createdAt: asText(raw.createdAt, 40) || timestamp,
        updatedAt: asText(raw.updatedAt, 40) || timestamp,
        is_slide: raw.is_slide === true,
        locked: raw.locked === true,
        importedChecksum: /^[a-f0-9]{64}$/.test(importedChecksum) ? importedChecksum : '',
        messages
    };
}

function normalizeHistory(raw) {
    const result = emptyHistory();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) { return result; }
    const chats = (Array.isArray(raw.chats) ? raw.chats : [])
        .map(normalizeChat)
        .filter(Boolean)
        .slice(-HISTORY_LIMITS.maxChats);
    result.chats = chats;
    const requested = asText(raw.activeId, 80);
    result.activeId = chats.some((chat) => chat.id === requested)
        ? requested
        : (chats.length ? chats[0].id : '');
    return result;
}

function cloneHistory(input) {
    const source = input || emptyHistory();
    return {
        schema: HISTORY_SCHEMA,
        activeId: source.activeId,
        chats: source.chats.map((chat) => ({
            id: chat.id,
            title: chat.title,
            createdAt: chat.createdAt,
            updatedAt: chat.updatedAt,
            is_slide: chat.is_slide === true,
            locked: chat.locked === true,
            importedChecksum: asText(chat.importedChecksum, 64),
            messages: chat.messages.map((message) => ({
                role: message.role,
                text: message.text,
                label: message.label,
                hints: message.hints.slice(),
                at: message.at
            }))
        }))
    };
}

function createChatRecord() {
    const timestamp = nowIso();
    return {
        id: newChatId(), title: 'New chat', createdAt: timestamp, updatedAt: timestamp,
        is_slide: false, locked: false, messages: []
    };
}

function activeChat() {
    if (!history) { return null; }
    return history.chats.find((chat) => chat.id === history.activeId) || null;
}

function ensureHistory(context) {
    if (context) { extensionContext = context; }
    if (history) { return history; }
    let stored = null;
    if (extensionContext && extensionContext.globalState) {
        stored = extensionContext.globalState.get(HISTORY_KEY, null);
    }
    history = normalizeHistory(stored);
    if (!history.chats.length) {
        const first = createChatRecord();
        history.chats.push(first);
        history.activeId = first.id;
        saveHistory();
    }
    return history;
}

async function saveHistory() {
    if (!extensionContext || !extensionContext.globalState || !history) { return false; }
    try {
        await extensionContext.globalState.update(HISTORY_KEY, cloneHistory(history));
        return true;
    } catch (error) {
        // Persistence is best-effort; the in-memory chat still works and stays
        // local. No error text is shown because it may contain host paths.
        return false;
    }
}

function historyView() {
    const state = ensureHistory();
    return cloneHistory(state);
}

function postHistory() {
    if (currentPanel) {
        postToPanel({ type: 'history', history: historyView() });
    }
}

// Readability preference: default off, explicit toggle only, local globalState
// only. It does not change any VS Code setting or any adapter behaviour.
function ensureEasyRead(context) {
    if (context) { extensionContext = context; }
    if (easyRead === null) {
        easyRead = false;
        if (extensionContext && extensionContext.globalState) {
            easyRead = extensionContext.globalState.get(EASY_READ_KEY, false) === true;
        }
    }
    return easyRead;
}

async function setEasyRead(value) {
    const next = value === true;
    easyRead = next;
    if (extensionContext && extensionContext.globalState) {
        try {
            await extensionContext.globalState.update(EASY_READ_KEY, next);
        } catch (error) {
            // Best effort only; the in-memory toggle still works locally.
        }
    }
    return next;
}

// Lightweight reload used when VS Code activates the extension (including
// after a tools restart). It re-reads only local globalState and the labelled
// sample snapshot; it never reloads the window or touches files, tokens,
// credentials or the network.
async function reloadLocalState(context) {
    if (context) { extensionContext = context; }
    history = null;
    easyRead = null;
    continuation = null;
    continueCount = 0;
    ensureHistory(extensionContext);
    ensureEasyRead(extensionContext);
    // Optional JSON-driven self-configuration. Off by default; when enabled it
    // only writes aiChat.features.* settings, never the adapter toggle.
    const startupPlan = planFromSettings(autoConfigSettings(), featureFlags());
    if (startupPlan.enabled && startupPlan.applyOnStartup && startupPlan.changes.length) {
        await autoConfigure({ silent: true });
    }
    await loadSnapshot();
    postHistory();
    if (currentPanel) {
        postToPanel({ type: 'easyReadState', enabled: easyRead === true });
    }
    return true;
}

function deriveTitle(text) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (!clean) { return 'New chat'; }
    return clean.length > 42 ? clean.slice(0, 41) + '…' : clean;
}

// Short Markdown quote of the user's question. It is capped so a pasted log or
// source file cannot dominate the answer or duplicate a long code block.
function quotePrefix(text) {
    if (featureFlags().quote !== true) { return ''; }
    const clean = String(text == null ? '' : text).replace(/\r/g, '').trim();
    if (!clean) { return ''; }
    const capped = clean.length > 400 ? clean.slice(0, 397) + '…' : clean;
    const lines = capped.split('\n').slice(0, 6);
    return lines.map((line) => '> ' + line.trim()).join('\n') + '\n\n';
}

async function appendMessage(role, text, label, hints) {
    const state = ensureHistory();
    let chat = activeChat();
    if (!chat) {
        chat = createChatRecord();
        state.chats.push(chat);
        state.activeId = chat.id;
    }
    const message = normalizeMessage({
        role,
        text,
        label,
        hints: Array.isArray(hints) ? hints : [],
        at: nowIso()
    });
    if (!message) { return null; }
    chat.messages.push(message);
    if (chat.messages.length > HISTORY_LIMITS.maxMessages) {
        chat.messages.splice(0, chat.messages.length - HISTORY_LIMITS.maxMessages);
    }
    if (message.role === 'user' && chat.title === 'New chat') {
        chat.title = deriveTitle(message.text);
    }
    chat.updatedAt = message.at;
    await saveHistory();
    postHistory();
    return cloneHistory(state).chats.find((item) => item.id === chat.id).messages.slice(-1)[0];
}

async function newChat() {
    const state = ensureHistory();
    const chat = createChatRecord();
    state.chats.push(chat);
    while (state.chats.length > HISTORY_LIMITS.maxChats) {
        state.chats.shift();
    }
    state.activeId = chat.id;
    cancelModelRequest(false);
    cancelContinue();
    await saveHistory();
    postHistory();
    return cloneHistory(state).chats.find((item) => item.id === chat.id);
}

async function selectChat(id) {
    const state = ensureHistory();
    const requested = asText(id, 80);
    const found = state.chats.find((chat) => chat.id === requested);
    if (!found) { return null; }
    if (state.activeId !== found.id) {
        cancelModelRequest(false);
        cancelContinue();
    }
    state.activeId = found.id;
    await saveHistory();
    postHistory();
    return cloneHistory(state).chats.find((chat) => chat.id === found.id);
}

// Owner-controlled title for a locally stored chat. Only the title field is
// touched: messages, slide flag, caps and schema stay exactly as they are.
async function renameChat(id, title) {
    const state = ensureHistory();
    const requested = asText(id, 80);
    const chat = state.chats.find((item) => item.id === requested);
    if (!chat) { return null; }
    const clean = asText(title, 80).trim();
    if (!clean) { return null; }
    chat.title = clean;
    await saveHistory();
    postHistory();
    return cloneHistory(state).chats.find((item) => item.id === chat.id);
}

async function deleteChat(id) {
    const state = ensureHistory();
    const requested = asText(id, 80);
    const index = state.chats.findIndex((chat) => chat.id === requested);
    if (index < 0) { return false; }
    const wasActive = state.activeId === requested;
    state.chats.splice(index, 1);
    if (!state.chats.length) {
        const fresh = createChatRecord();
        state.chats.push(fresh);
        state.activeId = fresh.id;
    } else if (wasActive) {
        const recent = state.chats.slice().sort((a, b) =>
            String(b.updatedAt).localeCompare(String(a.updatedAt)))[0];
        state.activeId = recent.id;
    }
    if (wasActive) {
        cancelModelRequest(false);
        cancelContinue();
    }
    await saveHistory();
    postHistory();
    return true;
}

async function clearChat() {
    const state = ensureHistory();
    const chat = activeChat();
    if (!chat) { return false; }
    if (chat.locked === true) { postLockedNotice(); return false; }
    chat.messages = [];
    chat.title = 'New chat';
    chat.updatedAt = nowIso();
    cancelModelRequest(false);
    cancelContinue();
    await saveHistory();
    postHistory();
    return true;
}

// A locked conversation is read-only. The flag is a strict boolean on the chat
// record in the same local history, just like is_slide; it changes no setting
// and adds no file, network, token or credential access. It is enforced here as
// well as in the webview so an old or stale panel cannot add turns to a locked
// chat.
function activeIsLocked() {
    const chat = activeChat();
    return !!(chat && chat.locked === true);
}

function postLockedNotice() {
    if (currentPanel) {
        postToPanel({
            type: 'notice',
            answer: 'This conversation is locked. Unlock it before adding messages or clearing it.',
            label: 'CONVERSATION LOCKED — read only',
            hints: []
        });
    }
}

async function setLocked(id, value) {
    const state = ensureHistory();
    const requested = asText(id, 80) || state.activeId;
    const chat = state.chats.find((item) => item.id === requested) || null;
    if (!chat) { return null; }
    chat.locked = value === true;
    if (chat.locked) { cancelContinue(); }
    await saveHistory();
    postHistory();
    return cloneHistory(state).chats.find((item) => item.id === chat.id);
}

async function toggleLocked(id) {
    const state = ensureHistory();
    const requested = asText(id, 80) || state.activeId;
    const chat = state.chats.find((item) => item.id === requested) || null;
    if (!chat) { return null; }
    return setLocked(chat.id, chat.locked !== true);
}

// Slide mode is a flag on a chat, never a rewrite of its messages. The flag is
// persisted in the same local globalState history. The webview shows the
// history toggle only while is_slide is true.
async function setSlide(id, value) {
    const state = ensureHistory();
    const requested = asText(id, 80) || state.activeId;
    const chat = state.chats.find((item) => item.id === requested) || null;
    if (!chat) { return null; }
    chat.is_slide = value === true;
    await saveHistory();
    postHistory();
    return cloneHistory(state).chats.find((item) => item.id === chat.id);
}

async function toggleSlide(id) {
    const state = ensureHistory();
    const requested = asText(id, 80) || state.activeId;
    const chat = state.chats.find((item) => item.id === requested) || null;
    if (!chat) { return null; }
    return setSlide(chat.id, chat.is_slide !== true);
}

async function makeSlide(id) {
    return setSlide(id, true);
}

// Closing the AI Chat Assistant closes every slide deck with it: no deck is
// left open to reappear when the panel is opened again. Messages and history
// are untouched; only the transient is_slide flags are cleared.
async function closeSlideDecks() {
    const state = ensureHistory();
    let closed = 0;
    state.chats.forEach((chat) => {
        if (chat.is_slide === true) {
            chat.is_slide = false;
            closed += 1;
        }
    });
    if (closed) { await saveHistory(); }
    return closed;
}

function viewState(data, source, error, features) {
    return {
        kubernetes: data && data.kubernetes ? data.kubernetes : {},
        languages: data && Array.isArray(data.languages) ? data.languages : [],
        frameworks: data && Array.isArray(data.frameworks) ? data.frameworks : [],
        algorithms: data && Array.isArray(data.algorithms) ? data.algorithms : [],
        safety: data && Array.isArray(data.safety) ? data.safety : [],
        source,
        label: data && data.label ? data.label : '',
        error: error || null,
        endpoint: 'not configured',
        modelName: DEFAULT_MODEL,
        modelOptions: MODEL_OPTIONS,
        modelActive: false,
        features: normalizeFeatureFlags(features),
        updatedAt: new Date().toISOString()
    };
}

function sampleState(error, features) {
    return viewState(createSampleSnapshot(), 'sample', error, features);
}

function adapterOptions() {
    const settings = vscode.workspace.getConfiguration('aiChat');
    const model = normalizeModelName(settings.get('adapter.model', DEFAULT_MODEL));
    const rawExplain = Number(settings.get('adapter.explainTokens', 0));
    // 0 means automatic per-model budget (160 for 0.5B, 48 for 3B).
    const explainPredict = Number.isInteger(rawExplain) && rawExplain > 0
        ? Math.min(MAX_EXPLAIN_PREDICT, Math.max(32, rawExplain))
        : undefined;
    return {
        enabled: settings.get('adapter.enabled', false) === true,
        host: String(settings.get('adapter.host', '127.0.0.1')),
        port: Number(settings.get('adapter.port', 11434)),
        model,
        explainPredict
    };
}

function modelOptions(selected) {
    const options = MODEL_OPTIONS.map((item) => ({
        id: item.id,
        label: item.label
    }));
    if (selected && !options.some((item) => item.id === selected)) {
        options.push({ id: selected, label: selected + ' (custom)' });
    }
    return options;
}

function featureFlags() {
    const settings = vscode.workspace.getConfiguration('aiChat');
    const current = {};
    FEATURE_IDS.forEach((id) => {
        current[id] = settings.get('features.' + id, undefined);
    });
    return normalizeFeatureFlags(current);
}

function autoConfigSettings() {
    const settings = vscode.workspace.getConfiguration('aiChat');
    return {
        enabled: settings.get('autoConfig.enabled', false),
        applyOnStartup: settings.get('autoConfig.applyOnStartup', true),
        profile: settings.get('autoConfig.profile', 'safe'),
        features: settings.get('autoConfig.features', {})
    };
}

// Reads aiChat.autoConfig.* from VS Code JSON settings, computes a validated
// feature plan, and writes only aiChat.features.* back to the global VS Code
// settings target. It never enables the model adapter and never touches files,
// processes, tokens, credentials or the network.
async function autoConfigure(options) {
    const opts = options || {};
    const settings = vscode.workspace.getConfiguration('aiChat');
    const plan = planFromSettings(autoConfigSettings(), featureFlags());

    if (!plan.enabled) {
        if (!opts.silent && currentPanel) {
            postToPanel({
                type: 'notice',
                answer: autoConfigSummary(plan),
                label: 'AUTO CONFIG — off',
                hints: []
            });
        }
        return { applied: false, plan };
    }

    if (plan.changes.length) {
        const target = vscode.ConfigurationTarget ? vscode.ConfigurationTarget.Global : undefined;
        for (const id of plan.changes) {
            await settings.update(settingKey(id), plan.features[id], target);
        }
    }

    await loadSnapshot();
    if (!opts.silent && currentPanel) {
        postToPanel({
            type: 'notice',
            answer: autoConfigSummary(plan),
            label: 'AUTO CONFIG — applied from VS Code JSON',
            hints: []
        });
    }
    return { applied: true, plan };
}

async function loadSnapshot() {
    // The context panel is always the bundled, labelled sample snapshot. This
    // extension never reads live cluster state or Pulumi state, even when the
    // optional local model adapter is enabled.
    cachedState = sampleState(null, featureFlags());
    const config = adapterOptions();
    cachedState.modelName = config.model;
    cachedState.modelOptions = modelOptions(config.model);
    if (config.enabled) {
        cachedState.endpoint = config.host + ':' + config.port + ' (local model, opt-in)';
        cachedState.modelActive = true;
    }
    postState();
    return cachedState;
}

function postState() {
    if (currentPanel && cachedState) {
        postToPanel({ type: 'snapshot', state: cachedState });
    }
}

// Explicit user action from the chat header. This is the only path that
// changes aiChat.adapter.enabled; nothing is enabled by default or on install.
async function setModelEnabled(enabled) {
    const settings = vscode.workspace.getConfiguration('aiChat');
    const value = enabled === true;
    const target = vscode.ConfigurationTarget ? vscode.ConfigurationTarget.Global : undefined;
    await settings.update('adapter.enabled', value, target);
    await loadSnapshot();
    const config = adapterOptions();
    // Disabling the model invalidates any pending request or continuation.
    if (!value) {
        cancelModelRequest(false);
        cancelContinue();
    }

    // Warm the installed model in the background. The toggle response is not
    // held up by a cold load, and the notice tells the owner when it is ready.
    if (value) {
        const panel = currentPanel;
        warmModel({ host: config.host, port: config.port, model: config.model }).then(() => {
            if (panel) {
                panel.webview.postMessage({
                    type: 'notice',
                    answer: 'Installed model is loaded and ready. Replies are labelled LOCAL MODEL; verify them against host evidence before acting.',
                    label: 'LOCAL MODEL — ready',
                    hints: []
                });
            }
        }).catch((error) => {
            lastModelError = describeModelError(error, config);
            if (panel) {
                panel.webview.postMessage({
                    type: 'notice',
                    answer: 'Installed model warm-up failed: ' + lastModelError
                        + '. Chat will stay on labelled offline answers until it is available.',
                    label: 'LOCAL MODEL — unavailable',
                    hints: []
                });
            }
        });
        void refreshModelStatus();
    } else {
        void refreshModelStatus();
    }

    if (currentPanel) {
        postToPanel({
            type: 'notice',
            answer: value
                ? 'Installed loopback model enabled (' + config.model + '). It is checked against /api/tags first, so no model is downloaded. Settings Guard will show WARN while opt-in is active.'
                : 'Installed loopback model disabled. Chat answers are offline and labelled again.',
            label: value ? 'LOCAL MODEL — loopback only' : 'OFFLINE SAMPLE — not a live model',
            hints: []
        });
    }
    return value;
}

// Model picker in the chat header. Writes only aiChat.adapter.model; it never
// enables the adapter, downloads a model, or contacts a non-loopback host.
async function setAdapterModel(model) {
    const name = normalizeModelName(model);
    const settings = vscode.workspace.getConfiguration('aiChat');
    const target = vscode.ConfigurationTarget ? vscode.ConfigurationTarget.Global : undefined;
    cancelModelRequest(false);
    await settings.update('adapter.model', name, target);
    await loadSnapshot();
    void refreshModelStatus();
    if (currentPanel) {
        postToPanel({
            type: 'notice',
            answer: 'Selected installed model: ' + name + '. It is used only when the installed loopback model is enabled; /api/tags is checked before each request and no model is downloaded.',
            label: 'LOCAL MODEL — selection saved',
            hints: []
        });
    }
    return name;
}

async function answerMessage(message, topic, allowSecrets) {
    if (activeIsLocked()) { postLockedNotice(); return null; }
    if (!String(message == null ? '' : message).trim()) { return null; }
    if (guardInput(message, allowSecrets)) { return null; }
    const config = adapterOptions();
    let reply;
    // A new question invalidates the previous answer's continuation context.
    continuation = null;
    continueCount = 0;
    postClearContinue();

    // Persist the user turn before any model or offline work. The webview
    // re-renders from history, so both sides stay in sync without a second
    // local copy and without writing a file.
    await appendMessage('user', message, '', []);

    try {
        if (config.enabled) {
            // A status bar with a Cancel button, not a chat bubble. A cold load
            // on this CPU-only host can take many minutes; an interrupted
            // request must never leave a permanent "waiting" message.
            const token = beginModelRequest(
                'LOCAL MODEL — loading',
                'Asking the installed loopback model. On this host a cold reply can take several minutes; click Cancel request to stop it. The answer will be labelled LOCAL MODEL.'
            );
            const startedAt = Date.now();
            try {
                reply = await sendChat({
                    host: config.host,
                    port: config.port,
                    model: config.model
                }, message, topic, token);
                if (token.aborted) { return null; }
                recordModelLatency(config.model, startedAt, 'ok');
                void refreshModelStatus();
            } catch (error) {
                if (token.aborted) { return null; }
                recordModelFailure(error, config, startedAt);
                const fallback = offlineReply(message, topic);
                fallback.label = 'LOCAL MODEL FALLBACK — offline answer ('
                    + lastModelError + ')';
                fallback.hints = (fallback.hints || []).concat(statusHint() ? [statusHint()] : []);
                reply = fallback;
                maybeTimeoutHint(error, config);
                void refreshModelStatus();
            } finally {
                endModelRequest(token);
            }
        } else {
            reply = offlineReply(message, topic);
        }
    } finally {
        endModelRequest();
    }

    const quoted = quotePrefix(message);
    if (quoted) {
        reply.answer = quoted + String(reply.answer || '');
    }

    if (reply.source === 'local-ollama' && reply.truncated
        && Array.isArray(reply.context) && reply.context.length > 0) {
        const state = ensureHistory();
        continueCount = 0;
        continuation = {
            context: reply.context.slice(),
            topic: String(topic || 'general'),
            chatId: state.activeId,
            answer: reply.answer
        };
        reply.continueAvailable = true;
    }

    await appendMessage('assistant', reply.answer, reply.label, reply.hints);
    if (currentPanel) {
        // The assistant message is already in history; the webview only needs
        // the continuation state from this message.
        postToPanel({ type: 'reply', persisted: true, reply });
    }
    return reply;
}

// Continue must extend the existing truncated answer, not create a second
// assistant message. A new message made the paragraph look repeated and lost
// the visual continuity of the original reply.
async function appendContinuation(text, label, hints) {
    const state = ensureHistory();
    const chat = activeChat();
    const extra = String(text || '').trim();
    if (!extra) { return null; }
    let index = -1;
    if (chat && Array.isArray(chat.messages)) {
        for (let i = chat.messages.length - 1; i >= 0; i -= 1) {
            if (chat.messages[i].role === 'assistant') { index = i; break; }
        }
    }
    if (index < 0) {
        return appendMessage('assistant', text, label, hints);
    }
    const message = chat.messages[index];
    const original = String(message.text || '').trimEnd();
    const room = HISTORY_LIMITS.maxMessageChars - original.length - 1;
    if (room > 0) {
        message.text = original + ' ' + extra.slice(0, room);
    }
    if (label) { message.label = asText(label, 140); }
    if (Array.isArray(hints) && hints.length) {
        message.hints = hints.slice(0, HISTORY_LIMITS.maxHints)
            .map((hint) => asText(hint, 200)).filter(Boolean);
    }
    message.at = nowIso();
    chat.updatedAt = message.at;
    await saveHistory();
    postHistory();
    return cloneHistory(state).chats.find((item) => item.id === chat.id).messages[index];
}

function postClearContinue() {
    if (currentPanel) {
        postToPanel({ type: 'clearContinue' });
    }
}

// Explicit user action from the Continue button. Replays Ollama's context so
// the same installed model continues, then posts a NEW assistant message that
// quotes the previous AI reply and contains the continuation/new response.
async function continueAnswer() {
    if (activeIsLocked()) { postLockedNotice(); return null; }
    if (!continuation) {
        postClearContinue();
        return null;
    }
    const state = ensureHistory();
    if (continuation.chatId && continuation.chatId !== state.activeId) {
        cancelContinue();
        return null;
    }
    const config = adapterOptions();
    if (!config.enabled) {
        cancelContinue();
        return null;
    }
    if (continueCount >= MAX_CONTINUES) {
        continuation = null;
        continueCount = 0;
        postClearContinue();
        if (currentPanel) {
            postToPanel({
                type: 'notice',
                answer: 'Continue stopped after ' + MAX_CONTINUES + ' steps. Ask a new question to reset; no text was added.',
                label: 'LOCAL MODEL — continuation limit',
                hints: []
            });
        }
        return null;
    }
    const previousAnswer = String(continuation.answer || '').trim();
    let reply;
    const token = beginModelRequest(
        'LOCAL MODEL — continuing',
        'Continuing from the previous AI reply (quoted) with the installed loopback model. This host can take several minutes per step; click Cancel request to stop it.'
    );
    const startedAt = Date.now();
    try {
        try {
            reply = await continueChat(
                { host: config.host, port: config.port, model: config.model },
                continuation.context,
                continuation.topic,
                continuation.answer,
                token
            );
            if (token.aborted) { return null; }
            recordModelLatency(config.model, startedAt, 'ok');
            void refreshModelStatus();
        } catch (error) {
            if (token.aborted) { return null; }
            recordModelFailure(error, config, startedAt);
            reply = offlineReply('continue the previous answer', continuation.topic);
            reply.label = 'LOCAL MODEL FALLBACK — continuation unavailable ('
                + lastModelError + ')';
            maybeTimeoutHint(error, config);
            void refreshModelStatus();
        }
    } finally {
        endModelRequest(token);
    }
    if (reply.repeated) {
        continuation = null;
        continueCount = 0;
        postClearContinue();
        if (currentPanel) {
            postToPanel({
                type: 'notice',
                answer: 'Continue stopped: the local model repeated the previous answer, so no text was added. Try again or ask a new question.',
                label: 'LOCAL MODEL — continuation unavailable',
                hints: []
            });
        }
        return null;
    }
    const chatId = continuation.chatId;
    const quotedOld = quotePrefix(previousAnswer);
    const newAnswer = (quotedOld ? quotedOld + '\n' : '') + String(reply.answer || '').trim();
    reply.answer = newAnswer;
    const combined = String(continuation.answer || '') + ' ' + String(reply.answer || '');
    if (reply.source === 'local-ollama' && reply.truncated
        && Array.isArray(reply.context) && reply.context.length > 0) {
        continueCount += 1;
        continuation = {
            context: reply.context.slice(),
            topic: continuation.topic,
            chatId,
            answer: combined.trim()
        };
        reply.continueAvailable = true;
    } else {
        continuation = null;
        continueCount = 0;
        reply.continueAvailable = false;
    }
    await appendMessage('assistant', reply.answer, reply.label, reply.hints || []);
    if (currentPanel) {
        postToPanel({ type: 'reply', persisted: true, reply });
    }
    return reply;
}

// Explicit user action from the Cancel button, or a reset on new question.
function cancelContinue() {
    continuation = null;
    continueCount = 0;
    postClearContinue();
}

// Opens a new untitled Markdown document with the labelled hint sheet.
// This never writes a file: no workspace edit, no save and no fs call.
async function getHints() {
    const document = await vscode.workspace.openTextDocument({
        language: 'markdown',
        content: hintsDocumentText()
    });
    await vscode.window.showTextDocument(document, vscode.ViewColumn.Beside);
    if (currentPanel) {
        postToPanel({
            type: 'notice',
            answer: HINTS_LABEL + ' opened in an untitled document. It shows a local template for Goal, Environment, Preference, and Constraints. Nothing was written to disk.',
            label: HINTS_LABEL,
            hints: []
        });
    }
    return document;
}

const CAPSULE_SCHEMA = 'ai-chat-capsule/v1';
const CAPSULE_LIMITS = Object.freeze({
    maxBytes: 512 * 1024,
    maxMessages: HISTORY_LIMITS.maxMessages,
    maxMessageChars: HISTORY_LIMITS.maxMessageChars
});

function capsuleAppMeta() {
    let version = '0.0.0';
    try {
        version = String(require('./package.json').version || version);
    } catch (_e) {
        // local metadata only; no host details
    }
    return { name: 'ai-chat-assistant', version: version };
}

function canonicalCapsulePayload(payload) {
    return JSON.stringify(payload);
}

function sha256Hex(text) {
    return crypto.createHash('sha256').update(String(text), 'utf8').digest('hex');
}

function chatSecretScanText(chat) {
    if (!chat || typeof chat !== 'object') { return ''; }
    const parts = [chat.title || ''];
    const messages = Array.isArray(chat.messages) ? chat.messages : [];
    for (let i = 0; i < messages.length; i += 1) {
        const msg = messages[i] || {};
        parts.push(String(msg.text || ''));
        parts.push(String(msg.label || ''));
        if (Array.isArray(msg.hints)) { parts.push(msg.hints.join('\n')); }
    }
    return parts.join('\n');
}

function buildChatCapsule(chat) {
    const normalized = normalizeChat(chat);
    if (!normalized) { return null; }
    const payload = {
        schema: CAPSULE_SCHEMA,
        exportedAt: nowIso(),
        app: capsuleAppMeta(),
        chat: {
            id: normalized.id,
            title: normalized.title,
            createdAt: normalized.createdAt,
            updatedAt: normalized.updatedAt,
            is_slide: normalized.is_slide === true,
            locked: normalized.locked === true,
            messages: normalized.messages.map((message) => ({
                role: message.role,
                text: message.text,
                label: message.label,
                hints: message.hints.slice(),
                at: message.at
            }))
        }
    };
    const checksum = sha256Hex(canonicalCapsulePayload(payload));
    return Object.assign({}, payload, { checksum: checksum });
}

function parseChatCapsule(text) {
    const rawText = String(text == null ? '' : text);
    if (Buffer.byteLength(rawText, 'utf8') > CAPSULE_LIMITS.maxBytes) {
        throw new Error('capsule is too large');
    }
    let parsed;
    try {
        parsed = JSON.parse(rawText);
    } catch (_e) {
        throw new Error('capsule is not valid JSON');
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('capsule format is invalid');
    }
    if (parsed.schema !== CAPSULE_SCHEMA) {
        throw new Error('capsule schema is unsupported');
    }
    const checksum = asText(parsed.checksum, 128);
    if (!/^[a-f0-9]{64}$/i.test(checksum)) {
        throw new Error('capsule checksum is missing or invalid');
    }
    const payload = {
        schema: CAPSULE_SCHEMA,
        exportedAt: asText(parsed.exportedAt, 40),
        app: parsed.app && typeof parsed.app === 'object' && !Array.isArray(parsed.app)
            ? {
                name: asText(parsed.app.name, 80),
                version: asText(parsed.app.version, 40)
            }
            : { name: '', version: '' },
        chat: parsed.chat
    };
    const expected = sha256Hex(canonicalCapsulePayload(payload));
    if (expected !== String(checksum).toLowerCase()) {
        throw new Error('capsule checksum does not match');
    }
    const normalized = normalizeChat(payload.chat);
    if (!normalized || !Array.isArray(normalized.messages)) {
        throw new Error('capsule chat is invalid');
    }
    if (normalized.messages.length > CAPSULE_LIMITS.maxMessages) {
        normalized.messages = normalized.messages.slice(-CAPSULE_LIMITS.maxMessages);
    }
    return { schema: CAPSULE_SCHEMA, checksum: String(checksum).toLowerCase(), chat: normalized };
}

// Opens the requested (or active) locally stored chat as a labelled untitled
// Markdown document. chatDocumentText() is a pure data function: no file write,
// no model call, no token or credential read.
async function exportChat(id) {
    const content = chatDocumentText(historyView(), asText(id, 80), CHAT_EXPORT_LABEL);
    const document = await vscode.workspace.openTextDocument({
        language: 'markdown',
        content
    });
    await vscode.window.showTextDocument(document, vscode.ViewColumn.Beside);
    if (currentPanel) {
        postToPanel({
            type: 'notice',
            answer: CHAT_EXPORT_LABEL + ' opened in an untitled document. It is a copy of locally stored chat text, not model output; nothing was written to disk.',
            label: CHAT_EXPORT_LABEL,
            hints: []
        });
    }
    return document;
}

async function exportChatCapsule(id) {
    ensureHistory(extensionContext);
    const requested = asText(id, 80);
    const chat = requested
        ? history.chats.find((item) => item.id === requested) || null
        : activeChat();
    if (!chat) {
        postToPanel({ type: 'notice', answer: 'No chat is available to export as a capsule.', label: 'CHAT CAPSULE', hints: [] });
        return null;
    }
    const scan = scanForSecrets(chatSecretScanText(chat));
    if (scan.flagged) {
        postToPanel({
            type: 'notice',
            answer: 'Capsule export blocked: possible credential detected (' + scan.labels.join(', ')
                + '). Remove secrets before exporting. Nothing was written.',
            label: 'CHAT CAPSULE — blocked by secret guard',
            hints: ['Use placeholders such as DB_HOST/DB_USER/DB_PASS.', 'Export only after removing credentials.']
        });
        return null;
    }
    const capsule = buildChatCapsule(chat);
    if (!capsule) {
        postToPanel({ type: 'notice', answer: 'Could not build a chat capsule.', label: 'CHAT CAPSULE', hints: [] });
        return null;
    }
    const json = JSON.stringify(capsule, null, 2) + '\n';
    const bytes = Buffer.byteLength(json, 'utf8');
    if (bytes > CAPSULE_LIMITS.maxBytes) {
        postToPanel({ type: 'notice', answer: 'Capsule export blocked: chat is too large for the safety size limit.', label: 'CHAT CAPSULE', hints: [] });
        return null;
    }
    const slug = asText(chat.title, 40).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
    const defaultPath = path.join(os.homedir(), 'ai-chat-capsule-' + (slug || 'chat') + '.json');
    const target = await vscode.window.showSaveDialog({
        defaultUri: vscode.Uri.file(defaultPath),
        filters: { 'AI Chat Capsule': ['json'] },
        saveLabel: 'Export Chat Capsule'
    });
    if (!target) { return null; }
    await vscode.workspace.fs.writeFile(target, Buffer.from(json, 'utf8'));
    postToPanel({
        type: 'notice',
        answer: 'Chat capsule exported locally with SHA-256 checksum (' + capsule.checksum.slice(0, 12) + '…). '
            + 'The file contains chat text only; review it before sharing. Import requires explicit confirmation.',
        label: 'CHAT CAPSULE — exported',
        hints: ['Stored locally only.', 'No credentials, tokens, or model output metadata beyond chat text are added.']
    });
    return { uri: target, checksum: capsule.checksum };
}

async function importCapsuleChat(capsule) {
    const title = asText(capsule.chat.title, 80) || 'Imported chat';
    const count = Array.isArray(capsule.chat.messages) ? capsule.chat.messages.length : 0;
    const choice = await vscode.window.showWarningMessage(
        'Import chat capsule "' + title + '" (' + count + ' messages) into local VS Code history? The capsule checksum was verified.',
        { modal: true },
        'Import'
    );
    if (choice !== 'Import') {
        postToPanel({ type: 'notice', answer: 'Capsule import cancelled.', label: 'CHAT CAPSULE — cancelled', hints: [] });
        return null;
    }
    const chat = normalizeChat(capsule.chat);
    chat.id = newChatId();
    chat.title = asText(title, 72) + ' (imported)';
    chat.updatedAt = nowIso();
    chat.importedChecksum = capsule.checksum;
    history.chats.push(chat);
    if (history.chats.length > HISTORY_LIMITS.maxChats) {
        history.chats = history.chats.slice(-HISTORY_LIMITS.maxChats);
    }
    history.activeId = chat.id;
    cancelContinue();
    await saveHistory();
    postHistory();
    postToPanel({
        type: 'notice',
        answer: 'Chat capsule imported into local history as "' + chat.title + '". Checksum verified; no network or model call was used.',
        label: 'CHAT CAPSULE — imported',
        hints: []
    });
    return chat;
}

async function importCapsuleFromText(text) {
    ensureHistory(extensionContext);
    let capsule;
    try {
        capsule = parseChatCapsule(text);
    } catch (error) {
        const reason = error && error.message ? String(error.message) : 'invalid capsule';
        postToPanel({
            type: 'notice',
            answer: 'Capsule import blocked: ' + reason + '.',
            label: 'CHAT CAPSULE — invalid',
            hints: ['Only checksummed ai-chat-capsule/v1 JSON is accepted.']
        });
        return null;
    }
    const scan = scanForSecrets(chatSecretScanText(capsule.chat));
    if (scan.flagged) {
        postToPanel({
            type: 'notice',
            answer: 'Capsule import blocked: possible credential detected (' + scan.labels.join(', ')
                + '). Remove secrets from the capsule before importing.',
            label: 'CHAT CAPSULE — blocked by secret guard',
            hints: []
        });
        return null;
    }
    return importCapsuleChat(capsule);
}

async function importChatCapsuleFromEditor() {
    ensureHistory(extensionContext);
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
        postToPanel({
            type: 'notice',
            answer: 'No active editor. Open a capsule JSON file or select capsule JSON, then run this command.',
            label: 'CHAT CAPSULE',
            hints: []
        });
        return null;
    }
    const selection = editor.selection;
    const text = selection && !selection.isEmpty
        ? editor.document.getText(selection)
        : editor.document.getText();
    if (!String(text || '').trim()) {
        postToPanel({
            type: 'notice',
            answer: 'Active editor is empty. Select capsule JSON or open a capsule file.',
            label: 'CHAT CAPSULE',
            hints: []
        });
        return null;
    }
    return importCapsuleFromText(text);
}

async function importChatCapsule() {
    ensureHistory(extensionContext);
    const picks = await vscode.window.showOpenDialog({
        canSelectFiles: true,
        canSelectFolders: false,
        canSelectMany: false,
        filters: { 'AI Chat Capsule': ['json'] },
        openLabel: 'Import Chat Capsule'
    });
    if (!picks || !picks.length) {
        postToPanel({ type: 'notice', answer: 'Capsule import cancelled.', label: 'CHAT CAPSULE — cancelled', hints: [] });
        return null;
    }
    const uri = picks[0];
    let stat;
    try {
        stat = await vscode.workspace.fs.stat(uri);
    } catch (_e) {
        postToPanel({ type: 'notice', answer: 'Could not read the selected capsule file.', label: 'CHAT CAPSULE', hints: [] });
        return null;
    }
    if (stat && typeof stat.size === 'number' && stat.size > CAPSULE_LIMITS.maxBytes) {
        postToPanel({ type: 'notice', answer: 'Capsule import blocked: file exceeds the safety size limit.', label: 'CHAT CAPSULE', hints: [] });
        return null;
    }
    let raw;
    try {
        raw = Buffer.from(await vscode.workspace.fs.readFile(uri)).toString('utf8');
    } catch (_e) {
        postToPanel({ type: 'notice', answer: 'Could not read the selected capsule file.', label: 'CHAT CAPSULE', hints: [] });
        return null;
    }
    if (Buffer.byteLength(raw, 'utf8') > CAPSULE_LIMITS.maxBytes) {
        postToPanel({ type: 'notice', answer: 'Capsule import blocked: file exceeds the safety size limit.', label: 'CHAT CAPSULE', hints: [] });
        return null;
    }
    return importCapsuleFromText(raw);
}

// Topic chips are labelled offline reference answers. They are recorded in the
// active chat so the history reflects what the owner actually saw.
async function topicMessage(topic) {
    if (activeIsLocked()) { postLockedNotice(); return null; }
    cancelContinue();
    const selected = TOPICS.find((item) => item.id === String(topic || '')) || {};
    const answer = typeof selected.sample === 'string' ? selected.sample : '';
    if (!answer) { return null; }
    const reply = {
        schema: REPLY_SCHEMA,
        source: 'offline-topic',
        answer,
        label: TOPIC_LABEL,
        hints: Array.isArray(selected.sampleHints) ? selected.sampleHints.slice() : [],
        continueAvailable: false
    };
    await appendMessage('assistant', reply.answer, reply.label, reply.hints);
    if (currentPanel) {
        postToPanel({ type: 'reply', persisted: true, reply });
    }
    return reply;
}

// Explicit Explain button. When the installed loopback model is enabled, the
// pasted code/command/error becomes the model input for a long, detailed answer;
// otherwise it falls back to deterministic offline developer notes. Every
// outcome is clearly labelled; no token or credential is ever read.
async function explainMessage(text, allowSecrets) {
    if (activeIsLocked()) { postLockedNotice(); return null; }
    const input = String(text == null ? '' : text).trim();
    if (!input) { return null; }
    if (guardInput(input, allowSecrets)) { return null; }
    cancelContinue();
    const config = adapterOptions();
    let reply;
    if (config.enabled) {
        await appendMessage('user', 'Explain in detail:\n' + input.slice(0, 2000), '', []);
        const token = beginModelRequest(
            'LOCAL MODEL — detailed explanation',
            'Asking the installed loopback model (' + config.model + ') for a long, detailed explanation. On this host this can take several minutes; click Cancel request to stop it.'
        );
        const startedAt = Date.now();
        try {
            reply = await sendExplain({
                host: config.host,
                port: config.port,
                model: config.model,
                explainPredict: config.explainPredict
            }, input, token);
            if (token.aborted) { return null; }
            recordModelLatency(config.model, startedAt, 'ok');
            void refreshModelStatus();
        } catch (error) {
            if (token.aborted) { return null; }
            recordModelFailure(error, config, startedAt);
            const fallback = developerExplain(input);
            fallback.label = 'LOCAL MODEL FALLBACK — offline explanation ('
                + lastModelError + ')';
            reply = fallback;
            maybeTimeoutHint(error, config);
            void refreshModelStatus();
        } finally {
            endModelRequest(token);
        }
    } else {
        reply = developerExplain(input);
    }
    if (!reply) { return null; }
    const quoted = quotePrefix(input);
    if (quoted) {
        reply.answer = quoted + String(reply.answer || '');
    }
    // A truncated detailed explanation can be extended step by step with the
    // same Continue this paragraph button used for chat answers.
    if (reply.source === 'local-ollama' && reply.truncated
        && Array.isArray(reply.context) && reply.context.length > 0) {
        const state = ensureHistory();
        continueCount = 0;
        continuation = {
            context: reply.context.slice(),
            topic: 'explain',
            chatId: state.activeId,
            answer: reply.answer
        };
        reply.continueAvailable = true;
    } else {
        continuation = null;
        continueCount = 0;
        postClearContinue();
        reply.continueAvailable = false;
    }
    await appendMessage('assistant', reply.answer, reply.label, reply.hints);
    if (currentPanel) {
        postToPanel({ type: 'reply', persisted: true, reply });
    }
    return reply;
}

// "Continue the code" button: the user can type a comment like
//   // php code echo hello word with reverse engnier
//   # php code function connect to database
// or any other language/comment style. With the installed loopback model
// enabled, the input is sent as a bounded prompt and the model returns code.
// Otherwise a labelled offline scaffold is shown. No secrets, no files.
async function codeContinueMessage(text, allowSecrets) {
    if (activeIsLocked()) { postLockedNotice(); return null; }
    const input = String(text == null ? '' : text).trim();
    if (!input) { return null; }
    if (guardInput(input, allowSecrets)) { return null; }
    cancelContinue();
    const config = adapterOptions();
    let reply;
    if (config.enabled) {
        await appendMessage('user', 'Continue the code:\n' + input.slice(0, 2000), '', []);
        const token = beginModelRequest(
            'LOCAL MODEL — code continuation',
            'Asking the installed loopback model (' + config.model + ') to continue the code. This can take several minutes on this host; click Cancel request to stop it.'
        );
        const startedAt = Date.now();
        try {
            reply = await sendCodeContinue({
                host: config.host,
                port: config.port,
                model: config.model,
                explainPredict: config.explainPredict
            }, input, token);
            if (token.aborted) { return null; }
            recordModelLatency(config.model, startedAt, 'ok');
            void refreshModelStatus();
        } catch (error) {
            if (token.aborted) { return null; }
            recordModelFailure(error, config, startedAt);
            const fallback = offlineCodeContinue(input);
            fallback.label = 'LOCAL MODEL FALLBACK — offline code scaffold ('
                + lastModelError + ')';
            reply = fallback;
            maybeTimeoutHint(error, config);
            void refreshModelStatus();
        } finally {
            endModelRequest(token);
        }
    } else {
        reply = offlineCodeContinue(input);
    }
    if (!reply) { return null; }
    const quoted = quotePrefix(input);
    if (quoted) {
        reply.answer = quoted + String(reply.answer || '');
    }
    if (reply.source === 'local-ollama' && reply.truncated
        && Array.isArray(reply.context) && reply.context.length > 0) {
        const state = ensureHistory();
        continueCount = 0;
        continuation = {
            context: reply.context.slice(),
            topic: 'code',
            chatId: state.activeId,
            answer: reply.answer
        };
        reply.continueAvailable = true;
    } else {
        if (!reply.continueAvailable) { postClearContinue(); }
    }
    await appendMessage('assistant', reply.answer, reply.label, reply.hints);
    if (currentPanel) {
        postToPanel({ type: 'reply', persisted: true, reply });
    }
    return reply;
}

function openPanel(context) {
    if (context) { extensionContext = context; }
    if (currentPanel) {
        currentPanel.reveal(vscode.ViewColumn.Active);
        postHistory();
        return currentPanel;
    }

    if (!cachedState) {
        cachedState = sampleState(null, featureFlags());
    }
    const initialHistory = ensureHistory(context);

    const panel = vscode.window.createWebviewPanel(
        PANEL_TYPE,
        'AI Chat Assistant',
        vscode.ViewColumn.Active,
        {
            enableScripts: true,
            retainContextWhenHidden: true,
            localResourceRoots: []
        }
    );
    currentPanel = panel;
    webviewReady = false;
    pendingWebviewMessages = [];
    panel.webview.html = renderChatHtml(
        cachedState, panel.webview.cspSource, historyView(), ensureEasyRead(context)
    );
    panel.onDidDispose(() => {
        if (currentPanel === panel) {
            currentPanel = null;
            webviewReady = false;
            pendingWebviewMessages = [];
            cancelModelRequest(false);
            // No point retaining context for a panel that is gone.
            continuation = null;
            continueCount = 0;
            closeSlideDecks().catch(() => {
                // Best effort: the panel is already closed; state stays local.
            });
        }
    });
    panel.webview.onDidReceiveMessage(async (message) => {
        if (!message) { return; }
        if (message.type === 'ready') {
            if (currentPanel !== panel) { return; }
            webviewReady = true;
            const queued = pendingWebviewMessages.splice(0);
            for (const queuedMessage of queued) {
                panel.webview.postMessage(queuedMessage);
            }
        } else if (message.type === 'cancelRequest') {
            cancelModelRequest(true);
        } else if (message.type === 'openChat') {
            openPanel(context);
        } else if (message.type === 'reloadWindow') {
            await vscode.commands.executeCommand('workbench.action.reloadWindow');
        } else if (message.type === 'send') {
            await answerMessage(message.message, message.topic, message.allowSecrets);
        } else if (message.type === 'topic') {
            await topicMessage(message.topic);
        } else if (message.type === 'explain') {
            await explainMessage(message.text, message.allowSecrets);
        } else if (message.type === 'continueCode') {
            await codeContinueMessage(message.text, message.allowSecrets);
        } else if (message.type === 'warmModel') {
            await warmModelRequest();
        } else if (message.type === 'diagnostics') {
            showDiagnostics();
        } else if (message.type === 'setFastModel') {
            await setAdapterModel(DEFAULT_MODEL);
        } else if (message.type === 'insertIntoEditor') {
            await insertIntoEditor(message.text, message.mode);
        } else if (message.type === 'getHints') {
            await getHints();
        } else if (message.type === 'autoConfig') {
            await autoConfigure();
        } else if (message.type === 'toggleModel') {
            await setModelEnabled(message.enabled);
        } else if (message.type === 'setModel') {
            await setAdapterModel(message.model);
        } else if (message.type === 'continue') {
            await continueAnswer();
        } else if (message.type === 'cancelContinue') {
            cancelContinue();
        } else if (message.type === 'newChat') {
            await newChat();
        } else if (message.type === 'selectChat' || message.type === 'loadChat') {
            await selectChat(message.id);
        } else if (message.type === 'deleteChat') {
            await deleteChat(message.id);
        } else if (message.type === 'renameChat') {
            await renameChat(message.id, message.title);
        } else if (message.type === 'exportChat') {
            await exportChat(message.id);
        } else if (message.type === 'exportChatCapsule') {
            await exportChatCapsule(message.id);
        } else if (message.type === 'importChatCapsule') {
            await importChatCapsule();
        } else if (message.type === 'importCapsuleText') {
            await importCapsuleFromText(message.text);
        } else if (message.type === 'clearChat') {
            await clearChat();
        } else if (message.type === 'toggleLock') {
            await toggleLocked(message.id);
        } else if (message.type === 'setLock') {
            await setLocked(message.id, message.value === true);
        } else if (message.type === 'makeSlide') {
            await makeSlide(message.id);
        } else if (message.type === 'toggleSlide') {
            await toggleSlide(message.id);
        } else if (message.type === 'setSlide') {
            await setSlide(message.id, message.value === true);
        } else if (message.type === 'easyRead') {
            await setEasyRead(message.enabled);
        }
    });
    if (context && Array.isArray(context.subscriptions)) {
        context.subscriptions.push(panel);
    }
    loadSnapshot();
    void refreshModelStatus();
    return panel;
}

// Reads only the current editor selection; never opens or writes a file.
function activeSelection() {
    const editor = vscode.window.activeTextEditor;
    return editor ? String(editor.document.getText(editor.selection) || '').trim() : '';
}

function activate(context) {
    extensionContext = context;
    ensureHistory(context);
    ensureEasyRead(context);
    context.subscriptions.push(
        vscode.commands.registerCommand('aiChat.open', () => openPanel(context)),
        vscode.commands.registerCommand('aiChat.getHints', () => getHints()),
        vscode.commands.registerCommand('aiChat.autoConfig', () => autoConfigure()),
        vscode.commands.registerCommand('aiChat.continueCode', () => {
            openPanel(context);
            if (currentPanel) {
                postToPanel({
                    type: 'notice',
                    answer: 'Type a code comment in the composer (any language), for example: // php code echo hello word with reverse engineering   or   # python code function connect to database (example). Then click "Continue code".',
                    label: 'CODE CONTINUATION — ready',
                    hints: []
                });
            }
        }),
        vscode.commands.registerCommand('aiChat.askSelection', async () => {
            const selected = activeSelection();
            openPanel(context);
            postToPanel({
                type: 'prefill',
                text: selected,
                label: 'SELECTION — ready to ask'
            });
            return selected;
        }),
        vscode.commands.registerCommand('aiChat.explainSelection', async () => {
            const selected = activeSelection();
            openPanel(context);
            if (!selected) {
                postToPanel({
                    type: 'notice',
                    answer: 'Select code or text in an editor first, then right-click → Explain selection in Chat AI Assistant.',
                    label: 'SELECTION — empty',
                    hints: []
                });
                return null;
            }
            postToPanel({ type: 'prefill', text: selected });
            return explainMessage(selected);
        }),
        vscode.commands.registerCommand('aiChat.continueCodeSelection', async () => {
            const selected = activeSelection();
            openPanel(context);
            if (!selected) {
                postToPanel({
                    type: 'notice',
                    answer: 'Select a code comment or request first, then right-click → Continue code selection in Chat AI Assistant.',
                    label: 'SELECTION — empty',
                    hints: []
                });
                return null;
            }
            postToPanel({ type: 'prefill', text: selected });
            return codeContinueMessage(selected);
        }),
        vscode.commands.registerCommand('aichat.open', () => openPanel(context)),
        vscode.commands.registerCommand('aichat.getHints', () => getHints()),
        vscode.commands.registerCommand('aichat.autoConfig', () => autoConfigure()),
        vscode.commands.registerCommand('aiChat.exportCapsule', () => exportChatCapsule()),
        vscode.commands.registerCommand('aichat.exportCapsule', () =>
            vscode.commands.executeCommand('aiChat.exportCapsule')),
        vscode.commands.registerCommand('aiChat.importCapsule', () => importChatCapsule()),
        vscode.commands.registerCommand('aichat.importCapsule', () =>
            vscode.commands.executeCommand('aiChat.importCapsule')),
        vscode.commands.registerCommand('aiChat.importCapsuleFromEditor', async () => {
            openPanel(extensionContext);
            return importChatCapsuleFromEditor();
        }),
        vscode.commands.registerCommand('aichat.importCapsuleFromEditor', () =>
            vscode.commands.executeCommand('aiChat.importCapsuleFromEditor')),
        vscode.commands.registerCommand('aiChat.diagnostics', () => showDiagnostics()),
        vscode.commands.registerCommand('aichat.diagnostics', () =>
            vscode.commands.executeCommand('aiChat.diagnostics')),
        vscode.commands.registerCommand('aichat.continueCode', () => vscode.commands.executeCommand('aiChat.continueCode')),
        vscode.commands.registerCommand('aichat.askSelection', () => vscode.commands.executeCommand('aiChat.askSelection')),
        vscode.commands.registerCommand('aichat.explainSelection', () => vscode.commands.executeCommand('aiChat.explainSelection')),
        vscode.commands.registerCommand('aichat.continueCodeSelection', () => vscode.commands.executeCommand('aiChat.continueCodeSelection')),
        vscode.commands.registerCommand('aiChat.reloadWindow', () =>
            vscode.commands.executeCommand('workbench.action.reloadWindow')),
        vscode.commands.registerCommand('aichat.reloadWindow', () =>
            vscode.commands.executeCommand('workbench.action.reloadWindow'))
    );
    const status = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
    status.text = '$(comment-discussion) AI Chat';
    status.tooltip = 'Open AI Chat Assistant (aiChat.open / aichat.open)';
    status.command = 'aiChat.open';
    status.show();
    const reloadStatus = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 99);
    reloadStatus.text = '$(sync) Reload Chat';
    reloadStatus.tooltip = 'Reload the VS Code window (aiChat.reloadWindow)';
    reloadStatus.command = 'aiChat.reloadWindow';
    reloadStatus.show();
    context.subscriptions.push(status, reloadStatus);
    // VS Code calls activate on onStartupFinished, so this refreshes local
    // state after a reboot/tools restart without reloading the window itself.
    void reloadLocalState(context);
}

function deactivate() {
    cancelModelRequest(false);
    currentPanel = null;
    webviewReady = false;
    pendingWebviewMessages = [];
    continuation = null;
    continueCount = 0;
    // A later activation reloads history and readability from globalState.
    history = null;
    easyRead = null;
    lastModelStatus = null;
    lastModelError = null;
}

module.exports = {
    activate,
    deactivate,
    loadSnapshot,
    answerMessage,
    continueAnswer,
    cancelContinue,
    cancelModelRequest,
    warmModelRequest,
    insertIntoEditor,
    refreshModelStatus,
    diagnosticsSnapshot,
    showDiagnostics,
    setModelEnabled,
    setAdapterModel,
    MODEL_OPTIONS,
    getHints,
    autoConfigure,
    featureFlags,
    quotePrefix,
    openPanel,
    reloadLocalState,
    sampleState,
    topicMessage,
    explainMessage,
    codeContinueMessage,
    historySnapshot: historyView,
    normalizeHistory,
    normalizeChat,
    normalizeMessage,
    emptyHistory,
    newChat,
    selectChat,
    loadChat: selectChat,
    deleteChat,
    renameChat,
    exportChat,
    exportChatCapsule,
    importChatCapsule,
    importChatCapsuleFromEditor,
    importCapsuleFromText,
    buildChatCapsule,
    parseChatCapsule,
    clearChat,
    setLocked,
    toggleLocked,
    activeIsLocked,
    setSlide,
    toggleSlide,
    makeSlide,
    closeSlideDecks,
    setEasyRead,
    easyReadView: ensureEasyRead,
    HISTORY_KEY,
    HISTORY_SCHEMA,
    EASY_READ_KEY,
    HISTORY_LIMITS,
    PANEL_TYPE,
    __reset: () => {
        currentPanel = null;
        cachedState = null;
        continuation = null;
        continueCount = 0;
        extensionContext = null;
        history = null;
        easyRead = null;
        lastModelStatus = null;
        lastModelError = null;
    }
};
