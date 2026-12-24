'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { PROMPT_PRESETS, presetById } = require('../presets.js');
const { scanForSecrets } = require('../secret-guard.js');

test('presets are local placeholder-only templates', () => {
    assert.ok(PROMPT_PRESETS.length >= 4);
    const ids = new Set();
    for (const preset of PROMPT_PRESETS) {
        assert.equal(typeof preset.id, 'string');
        assert.equal(typeof preset.label, 'string');
        assert.equal(typeof preset.text, 'string');
        assert.ok(preset.text.length > 20);
        assert.equal(ids.has(preset.id), false);
        ids.add(preset.id);
        assert.equal(scanForSecrets(preset.text).flagged, false, preset.id);
    }
});

test('presetById resolves known ids and ignores unknown ids', () => {
    assert.equal(presetById('php-db').id, 'php-db');
    assert.equal(presetById('does-not-exist'), null);
    assert.equal(presetById(null), null);
});
