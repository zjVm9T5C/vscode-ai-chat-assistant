'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const data = require('../chat-data.js');
const autoConfig = require('../auto-config.js');

test('offline replies are labelled sample data, never live model output', () => {
    const known = data.offlineReply('how do I run pulumi preview?', 'typescript');
    assert.equal(known.source, 'offline');
    assert.equal(known.label, data.OFFLINE_LABEL);
    assert.ok(known.answer.length > 20);
    assert.ok(Array.isArray(known.hints));

    const unknown = data.offlineReply('something unrelated to the bundled topics', 'general');
    assert.equal(unknown.source, 'offline');
    assert.equal(unknown.label, data.OFFLINE_LABEL);
    assert.match(unknown.answer, /offline/);
});

test('developer explanation is deterministic and labelled', () => {
    assert.equal(data.developerExplain('   '), null);
    const result = data.developerExplain('function add(a, b) { return a + b; }');
    assert.equal(result.label, data.DEVELOPER_LABEL);
    assert.match(result.answer, /Identify the code/);
});

test('sample snapshot and exports remain offline-only', () => {
    const snapshot = data.createSampleSnapshot();
    assert.equal(snapshot.schema, data.SCHEMA);
    assert.equal(snapshot.sample, true);
    assert.equal(snapshot.label, data.OFFLINE_LABEL);
    const md = data.chatDocumentText({
        activeId: 'c1',
        chats: [{ id: 'c1', title: 'Test', messages: [{ role: 'user', text: 'hi' }] }]
    }, 'c1', 'Test');
    assert.match(md, /## Test/);
    assert.match(md, /hi/);
    assert.match(data.chatDocumentText(null, null), /No chat is available/);
});

test('feature flag normalization enforces booleans only', () => {
    const flags = autoConfig.normalizeFeatureFlags({ quote: 'false', slides: false, history: 'true' });
    assert.equal(flags.quote, false);
    assert.equal(flags.slides, false);
    assert.equal(flags.history, true);
    for (const id of Object.keys(flags)) {
        assert.equal(typeof flags[id], 'boolean');
    }
});
