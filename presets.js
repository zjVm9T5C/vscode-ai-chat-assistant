'use strict';

// Pure, local prompt presets. Clicking a preset only fills the composer with
// example text; it never sends a request, reads a file, or enables the model.
// All examples use placeholders instead of real credentials.

const PROMPT_PRESETS = Object.freeze([
    Object.freeze({
        id: 'php-db',
        label: 'PHP DB (placeholders)',
        text: '# php code: function connect to a database with PDO using DB_HOST/DB_USER/DB_PASS/DB_NAME placeholders, prepared statement example, no real credentials'
    }),
    Object.freeze({
        id: 'php-explain',
        label: 'PHP explain (safe)',
        text: '// php code: echo hello world, with a short safe reverse-engineering explanation of how the output reaches the browser'
    }),
    Object.freeze({
        id: 'python-file',
        label: 'Python read file',
        text: '# python code: read a local text file and count lines safely with error handling'
    }),
    Object.freeze({
        id: 'bash-readonly',
        label: 'Bash read-only',
        text: '# bash code: read-only check of local disk usage and memory, no changes, print a short summary'
    }),
    Object.freeze({
        id: 'sql-select',
        label: 'SQL parameterized',
        text: '-- sql code: select active users from a local table using a parameterized query, no real data'
    }),
    Object.freeze({
        id: 'js-test',
        label: 'JS unit test',
        text: '// javascript code: write a small unit test for a pure add(a, b) function using node:test, no network'
    })
]);

function presetById(id) {
    return PROMPT_PRESETS.find((item) => item.id === String(id || '')) || null;
}

module.exports = { PROMPT_PRESETS, presetById };
