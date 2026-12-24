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
        'presets', 'secretGuard', 'modelProgress']) {
        assert.ok(html.includes('id="' + id + '"'), 'missing ' + id);
    }
    assert.match(extractScript(html), /Wrap as code block/);
    assert.match(extractScript(html), /Show formatted reply/);
    assert.match(html, /lastLatencyMs/);
    assert.match(html, /useFastModel/);
    assert.match(html, /Insert at cursor/);
    assert.match(html, /Replace selection/);
    assert.match(html, /PHP DB \(placeholders\)/);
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
