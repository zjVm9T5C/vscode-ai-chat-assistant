'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
    makeMockVscode, loadExtensionWithMock, waitFor
} = require('./mock-vscode');

// Helper to load with the standard mock plus an optional adapter stub.
function loadCapsuleExt(historyOverride) {
    const mock = makeMockVscode();
    if (historyOverride) { mock.globalState.data['aiChat.history.v1'] = historyOverride; }
    const ext = loadExtensionWithMock(mock);
    const context = { subscriptions: [], globalState: mock.globalState };
    ext.activate(context);
    ext.openPanel(context);
    mock.getPanel().webview.handler({ type: 'ready' });
    return { mock, ext, context };
}

test('capsule round-trip is checksummed and rejects tampering', () => {
    const { ext } = loadCapsuleExt();
    const chat = ext.normalizeChat({
        id: 'orig-1',
        title: 'Capsule test',
        messages: [
            { role: 'user', text: 'Explain local workflow', label: '', hints: ['Use dry-run'], at: '2026-12-25T00:00:00.000Z' },
            { role: 'assistant', text: 'Use pulumi preview first.', label: 'OFFLINE', hints: [], at: '2026-12-25T00:00:01.000Z' }
        ]
    });
    const capsule = ext.buildChatCapsule(chat);
    assert.equal(capsule.schema, 'ai-chat-capsule/v1');
    assert.match(capsule.checksum, /^[a-f0-9]{64}$/);
    const verified = ext.parseChatCapsule(JSON.stringify(capsule));
    assert.equal(verified.chat.title, 'Capsule test');
    assert.equal(verified.chat.messages.length, 2);

    const tampered = Object.assign({}, capsule, {
        chat: Object.assign({}, capsule.chat, { title: 'Tampered title' })
    });
    assert.throws(() => ext.parseChatCapsule(JSON.stringify(tampered)), /checksum does not match/);
    assert.throws(() => ext.parseChatCapsule('not json'), /not valid JSON/);
    assert.throws(() => ext.parseChatCapsule(JSON.stringify({ schema: 'other/v1' })), /unsupported/);
    assert.throws(() => ext.parseChatCapsule('x'.repeat(600 * 1024)), /too large/);
});

test('capsule export is blocked when credential-like text is present', async () => {
    const chatId = 'secret-chat-1';
    const { mock, ext } = loadCapsuleExt({
        schema: 'ai-chat-history/v1',
        activeId: chatId,
        chats: [{
            id: chatId, title: 'Secret chat', createdAt: '2026-12-25T00:00:00.000Z',
            updatedAt: '2026-12-25T00:00:00.000Z', is_slide: false, locked: false,
            messages: [{
                role: 'user', text: 'Bearer abcdefghijklmnopqrstuvwxyz0123456789',
                label: '', hints: [], at: '2026-12-25T00:00:00.000Z'
            }]
        }]
    });
    const result = await ext.exportChatCapsule(chatId);
    assert.equal(result, null);
    assert.equal(Object.keys(mock.virtualFiles).length, 0);
    await waitFor(() => mock.posted.some((m) => m.type === 'notice' && /blocked by secret guard/.test(m.label)));
});

test('capsule export -> import requires explicit consent and never overwrites history', async () => {
    const { mock, ext } = loadCapsuleExt();
    const before = ext.historySnapshot();
    const exported = await ext.exportChatCapsule(before.activeId);
    assert.ok(exported);
    assert.match(exported.checksum, /^[a-f0-9]{64}$/);
    const text = mock.virtualFiles[exported.uri.fsPath].toString('utf8');
    assert.equal(JSON.parse(text).checksum, exported.checksum);

    mock.setOpenDialog(exported.uri);
    // Declined consent: nothing imported.
    mock.setWarningChoice(undefined);
    assert.equal(await ext.importChatCapsule(), null);
    assert.equal(ext.historySnapshot().chats.length, before.chats.length);
    await waitFor(() => mock.posted.some((m) => m.type === 'notice' && m.label === 'CHAT CAPSULE — cancelled'));

    // Explicit consent: imported as a new chat with a fresh id.
    mock.setWarningChoice('Import');
    const imported = await ext.importChatCapsule();
    assert.ok(imported);
    assert.notEqual(imported.id, before.activeId);
    assert.match(imported.title, /\(imported\)$/);
    assert.equal(ext.historySnapshot().chats.length, before.chats.length + 1);
    assert.equal(ext.historySnapshot().activeId, imported.id);
});

test('capsule import rejects tampered JSON and credential-like content', async () => {
    const { mock, ext } = loadCapsuleExt();
    const exported = await ext.exportChatCapsule(ext.historySnapshot().activeId);
    const uri = { fsPath: 'capsule-tampered.json', scheme: 'file', path: 'capsule-tampered.json' };
    mock.virtualFiles[uri.fsPath] = Buffer.from('{"schema":"ai-chat-capsule/v1","checksum":"' + 'a'.repeat(64) + '"}');
    mock.setOpenDialog(uri);
    mock.setWarningChoice('Import');
    assert.equal(await ext.importChatCapsule(), null);

    const secretUri = { fsPath: 'capsule-secret.json', scheme: 'file', path: 'capsule-secret.json' };
    const secretCapsule = ext.buildChatCapsule({
        id: 's1', title: 'Secret chat',
        messages: [{ role: 'user', text: 'ghp_' + 'A'.repeat(30), label: '', hints: [], at: '2026-12-25T00:00:00.000Z' }]
    });
    mock.virtualFiles[secretUri.fsPath] = Buffer.from(JSON.stringify(secretCapsule));
    mock.setOpenDialog(secretUri);
    mock.setWarningChoice('Import');
    assert.equal(await ext.importChatCapsule(), null);
    await waitFor(() => mock.posted.some((m) => m.type === 'notice' && /blocked by secret guard/.test(m.label)));
    assert.ok(exported);
});

test('capsule import from active editor uses selection (or full document) and requires consent', async () => {
    const { mock, ext } = loadCapsuleExt();
    const exported = await ext.exportChatCapsule(ext.historySnapshot().activeId);
    const json = mock.virtualFiles[exported.uri.fsPath].toString('utf8');

    // Selection contains capsule JSON.
    mock.vscode.window.activeTextEditor = {
        document: { getText() { return json; } },
        selection: { isEmpty: false }
    };
    mock.setWarningChoice('Import');
    const imported = await ext.importChatCapsuleFromEditor();
    assert.ok(imported);
    assert.match(imported.title, /\(imported\)$/);
});

test('capsule import from active editor reports missing editor / empty content', async () => {
    const { mock, ext } = loadCapsuleExt();
    mock.vscode.window.activeTextEditor = undefined;
    assert.equal(await ext.importChatCapsuleFromEditor(), null);
    await waitFor(() => mock.posted.some((m) => m.type === 'notice' && /No active editor/.test(m.answer)));

    mock.vscode.window.activeTextEditor = {
        document: { getText() { return '   '; } },
        selection: { isEmpty: true }
    };
    assert.equal(await ext.importChatCapsuleFromEditor(), null);
    await waitFor(() => mock.posted.some((m) => m.type === 'notice' && /empty/.test(m.answer)));
});

test('capsule JSON pasted into chat imports and is shown in chat history', async () => {
    const { mock, ext } = loadCapsuleExt();
    const exported = await ext.exportChatCapsule(ext.historySnapshot().activeId);
    assert.ok(exported);
    const json = mock.virtualFiles[exported.uri.fsPath].toString('utf8');
    mock.setWarningChoice('Import');
    const imported = await ext.importCapsuleFromText(json);
    assert.ok(imported);
    assert.match(imported.title, /\(imported\)$/);
    const historyMsg = mock.posted.filter((m) => m.type === 'history').pop();
    assert.ok(historyMsg, 'webview must receive history so the imported chat is shown');
    assert.equal(historyMsg.history.activeId, imported.id);
    const shown = historyMsg.history.chats.find((c) => c.id === imported.id);
    assert.ok(shown);
    assert.equal(shown.importedChecksum, exported.checksum);
    assert.equal(ext.normalizeHistory(mock.globalState.data['aiChat.history.v1']).chats
        .find((c) => c.id === imported.id).importedChecksum, exported.checksum);
    assert.ok(mock.getSaveDialog().fsPath.startsWith('/'), 'default save path must be absolute');
    assert.deepEqual(shown.messages.map((m) => m.text),
        ext.historySnapshot().chats.find((c) => c.id === imported.id).messages.map((m) => m.text));

    // Tampered JSON is rejected before consent.
    assert.equal(await ext.importCapsuleFromText(json.replace('"schema"', '"schema-x"')), null);
    // Credential-like capsule JSON is blocked by the secret guard.
    const secretCapsule = ext.buildChatCapsule({
        id: 's2', title: 'Secret',
        messages: [{ role: 'user', text: 'ghp_' + 'B'.repeat(30), label: '', hints: [], at: '2026-12-25T00:00:00.000Z' }]
    });
    assert.equal(await ext.importCapsuleFromText(JSON.stringify(secretCapsule)), null);
});
