'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { renderChatHtml } = require('../chat.js');

function extractScript(html) {
    const match = html.match(/<script nonce="[^"]*">([\s\S]*?)<\/script>/);
    assert.ok(match, 'webview script tag with nonce is required');
    return match[1];
}

test('rendered webview has strict CSP with nonces and parseable script', () => {
    const html = renderChatHtml(
        { modelActive: false, modelName: '', modelOptions: [], featureFlags: {} },
        'vscode-webview-resource:',
        { activeId: '', chats: [] },
        false
    );
    assert.match(html, /default-src 'none'/);
    assert.match(html, /<style nonce="[^"]+">/);
    assert.match(html, /<script nonce="[^"]+">/);
    assert.doesNotThrow(() => new Function(extractScript(html)));
});

test('webview includes readiness, presets, guard and explicit action controls', () => {
    const html = renderChatHtml(
        { modelActive: false, modelName: '', modelOptions: [], featureFlags: {} },
        'csp',
        { activeId: 'c1', chats: [{ id: 'c1', title: 'Test', messages: [] }] },
        false
    );
    for (const id of ['modelStatus', 'diagnostics', 'diagnosticsBox', 'warmModel',
        'presets', 'secretGuard', 'modelProgress', 'aiMinding', 'importCapsule',
        'capsuleImportBox', 'capsulePreview', 'capsuleJson', 'capsuleImportText',
        'capsuleImportFile', 'capsuleProvenance']) {
        assert.ok(html.includes('id="' + id + '"'), 'missing ' + id);
    }
    const script = extractScript(html);
    assert.match(script, /function updateCapsulePreview/);
    assert.match(script, /capsuleImportPending/);
    assert.match(script, /missing\/invalid \(import will be blocked\)/);
    assert.match(html, /Capsule import \(Import JSON\) still creates a new chat/);
    assert.match(script, /looksLikeCapsuleJson/);
    assert.match(script, /CHAT CAPSULE — ready to import/);
    assert.match(script, /post\('exportChatCapsule'/);
    assert.match(script, /post\('importCapsuleText'/);
    assert.match(script, /post\('importChatCapsule'/);
    assert.match(script, /showMinding\(/);
    assert.match(script, /AI reminder: review before sending/);
    assert.match(script, /AI reminder: ' \+ action/);
    assert.match(script, /Sending/);
    assert.match(script, /Explaining/);
    assert.match(script, /Continuing code/);
    assert.match(script, /Wrap as code block/);
    assert.match(extractScript(html), /Show formatted reply/);
    assert.match(script, /function shellRiskReport/);
    assert.match(html, /\.shell-risk/);
    assert.equal(script.includes('explain-more'), false);
    assert.equal(script.includes('Explain more'), false);
    assert.match(html, /lastLatencyMs/);
    assert.match(html, /useFastModel/);
    assert.match(html, /Insert at cursor/);
    assert.match(html, /Replace selection/);
    assert.match(html, /PHP DB \(placeholders\)/);
});

test('AI minding reminder reflects target and action at send time', () => {
    const html = renderChatHtml(
        { modelActive: true, modelName: 'test-model', modelOptions: [], featureFlags: {} },
        'csp',
        { activeId: '', chats: [] },
        false
    );
    const script = extractScript(html);
    const start = script.indexOf('  function showMinding(kind)');
    const end = script.indexOf('  function renderModelStatus(', start);
    assert.ok(start > 0 && end > start);
    const snippet = script.slice(start, end);
    const el = { textContent: '' };
    const document = { getElementById: (id) => id === 'aiMinding' ? el : null };
    const fn = new Function('document', 'modelActive', 'modelName', snippet
        + '\nreturn showMinding;')(document, true, 'test-model');
    fn('send');
    assert.match(el.textContent, /AI reminder: Sending/);
    assert.match(el.textContent, /loopback model \(test-model\) only/);
    assert.match(el.textContent, /secrets\/credentials/);
    fn('explain');
    assert.match(el.textContent, /AI reminder: Explaining/);
    fn('code');
    assert.match(el.textContent, /AI reminder: Continuing code/);
    fn();
    assert.match(el.textContent, /review before sending/);

    const offlineFn = new Function('document', 'modelActive', 'modelName', snippet
        + '\nreturn showMinding;')(document, false, 'test-model');
    offlineFn('send');
    assert.match(el.textContent, /local offline answer only \(no model request\)/);
});

test('embedded initial state escapes HTML-sensitive characters', () => {
    const html = renderChatHtml(
        { modelActive: false, modelName: '', modelOptions: [], featureFlags: {} },
        'csp',
        { activeId: 'c1', chats: [{ id: 'c1', title: '</script><img onerror=1>', messages: [
            { role: 'user', text: '<script>alert(1)</script>&', label: '', hints: [] }
        ] }] },
        false
    );
    const script = extractScript(html);
    assert.equal(script.includes('</script>'), false);
    assert.equal(script.includes('<script>'), false);
    assert.ok(script.includes('\\u003c/script\\u003e'));
    assert.doesNotThrow(() => new Function(script));
});
