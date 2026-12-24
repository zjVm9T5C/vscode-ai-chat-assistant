'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const guard = require('../secret-guard.js');

test('detects common credential shapes with category labels only', () => {
    assert.deepEqual(guard.scanForSecrets('ghp_abcdefghijklmnopqrstuvwxyz123456').labels,
        ['GitHub token']);
    assert.deepEqual(guard.scanForSecrets('-----BEGIN OPENSSH PRIVATE KEY-----').labels,
        ['private key header']);
    assert.deepEqual(guard.scanForSecrets('AKIAIOSFODNN7EXAMPLE').labels, ['AWS access key']);
    assert.deepEqual(guard.scanForSecrets('xoxb-123456789012-abcdefghij').labels, ['Slack token']);
    assert.ok(guard.scanForSecrets('password: SuperSecret1234').labels.includes('credential assignment'));
    assert.ok(guard.scanForSecrets('Bearer abcdefghijklmnopqrstuv').labels.includes('Bearer token'));
    assert.ok(guard.scanForSecrets(
        'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abc123def456'
    ).labels.includes('JWT token'));
});

test('does not flag placeholder-based examples or normal questions', () => {
    const safe = [
        '# php code: connect with DB_HOST/DB_USER/DB_PASS placeholders',
        'DB_PASS=DB_PASS_PLACEHOLDER',
        'normal question about bash loops',
        '',
        null
    ];
    for (const text of safe) {
        assert.equal(guard.scanForSecrets(text).flagged, false, JSON.stringify(text));
    }
});

test('notice never echoes the matched secret value', () => {
    const token = 'ghp_abcdefghijklmnopqrstuvwxyz123456';
    const notice = guard.secretGuardNotice(guard.scanForSecrets(token));
    assert.match(notice, /SECRET GUARD/);
    assert.match(notice, /GitHub token/);
    assert.match(notice, /Nothing was sent/);
    assert.equal(notice.includes(token), false);
    assert.equal(guard.secretGuardNotice(guard.scanForSecrets('hello')), '');
});
