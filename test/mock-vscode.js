'use strict';

const Module = require('node:module');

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
    const virtualFiles = Object.create(null);
    let saveDialogResult = null;
    let openDialogResult = null;
    let warningChoice = undefined;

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
        Uri: {
            file(path) { return { fsPath: path, scheme: 'file', path }; }
        },
        workspace: {
            fs: {
                async writeFile(uri, content) { virtualFiles[uri.fsPath] = Buffer.from(content); },
                async stat(uri) {
                    if (!(uri.fsPath in virtualFiles)) { throw new Error('not found'); }
                    return { size: virtualFiles[uri.fsPath].length };
                },
                async readFile(uri) {
                    if (!(uri.fsPath in virtualFiles)) { throw new Error('not found'); }
                    return virtualFiles[uri.fsPath];
                }
            },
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
            createStatusBarItem() { return { show() {}, dispose() {} }; },
            async showSaveDialog(options) {
                const target = options && options.defaultUri
                    ? options.defaultUri.fsPath : '/tmp/opencode/capsule.json';
                saveDialogResult = { fsPath: target, scheme: 'file', path: target };
                return saveDialogResult;
            },
            async showOpenDialog() {
                return openDialogResult ? [openDialogResult] : undefined;
            },
            async showWarningMessage(_message, _options, ...actions) {
                return warningChoice === undefined ? undefined : (actions.includes(warningChoice) ? warningChoice : undefined);
            }
        }
    };
    return {
        vscode, posted, appliedEdits, settings, globalState, registered,
        getPanel: () => panel,
        setOpenDialog(uri) { openDialogResult = uri; },
        setWarningChoice(choice) { warningChoice = choice; },
        getSaveDialog() { return saveDialogResult; },
        virtualFiles
    };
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


module.exports = { makeMockVscode, loadExtensionWithMock, waitFor };
