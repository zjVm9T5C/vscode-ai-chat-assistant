'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const codeDetect = require('../code-detect.js');

test('detects comment styles across languages', () => {
    assert.equal(codeDetect.detectCommentStyle('// php code: echo hello'), '//');
    assert.equal(codeDetect.detectCommentStyle('# python code: read a file'), '#');
    assert.equal(codeDetect.detectCommentStyle('-- sql code: select 1'), '--');
    assert.equal(codeDetect.detectCommentStyle('<!-- html code: a form -->'), '<!-- -->');
    assert.equal(codeDetect.detectCommentStyle('/* c code: main */'), '/* */');
    assert.equal(codeDetect.detectCommentStyle('% latex code: document'), '%');
    assert.equal(codeDetect.detectCommentStyle('; lisp code: defun'), ';');
    assert.equal(codeDetect.detectCommentStyle('REM batch code: echo hi'), 'REM');
    assert.equal(codeDetect.detectCommentStyle('plain question'), 'none');
});

test('detects language hints and falls back to free-form', () => {
    assert.equal(codeDetect.detectLanguageHint('# php code: echo hello'), 'php');
    assert.equal(codeDetect.detectLanguageHint('# python code: count lines'), 'python');
    assert.equal(codeDetect.detectLanguageHint('-- sql code: select active users'), 'sql');
    assert.equal(codeDetect.detectLanguageHint('write a rust function'), 'rust');
    assert.equal(codeDetect.detectLanguageHint('explain a sorting algorithm'),
        'free-form (any programming language)');
});

test('offline code scaffold is clearly labelled and bounded', () => {
    assert.equal(codeDetect.offlineCodeContinue('   '), null);
    const result = codeDetect.offlineCodeContinue('# python code: read a file', ['local hint']);
    assert.equal(result.source, 'offline-code-scaffold');
    assert.equal(result.continueAvailable, false);
    assert.equal(result.languageHint, 'python');
    assert.equal(result.commentStyle, '#');
    assert.match(result.label, /OFFLINE CODE SCAFFOLD/);
    assert.match(result.answer, /no model was asked/i);
    assert.deepEqual(result.hints, ['local hint']);
    const long = codeDetect.offlineCodeContinue('# python code: ' + 'x'.repeat(5000));
    assert.ok(long.answer.length < 1000);
});
