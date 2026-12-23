'use strict';

// Pure, local secret guard. Detects likely credentials in user input before it
// is sent to the installed loopback model. Never logs, stores, or echoes the
// matched value: only short category labels are returned. This is a safety
// warning with an explicit user override, not a silent redaction or a blocker.

const SECRET_PATTERNS = Object.freeze([
    Object.freeze({
        label: 'private key header',
        source: '-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----'
    }),
    Object.freeze({
        label: 'GitHub token',
        source: 'gh[pousr]_[A-Za-z0-9_]{20,}'
    }),
    Object.freeze({
        label: 'Slack token',
        source: 'xox[baprs]-[A-Za-z0-9-]{10,}'
    }),
    Object.freeze({
        label: 'AWS access key',
        source: 'AKIA[0-9A-Z]{16}'
    }),
    Object.freeze({
        label: 'Bearer token',
        source: 'Bearer\\s+[A-Za-z0-9_.+/=-]{16,}'
    }),
    Object.freeze({
        label: 'JWT token',
        source: 'eyJ[A-Za-z0-9_-]{10,}\\.[A-Za-z0-9_-]{10,}\\.[A-Za-z0-9_-]{10,}'
    }),
    Object.freeze({
        label: 'OpenAI-style API key',
        source: 'sk-[A-Za-z0-9_-]{20,}'
    }),
    Object.freeze({
        label: 'credential assignment',
        source: '\\b(?:api[_-]?key|access[_-]?token|secret[_-]?key|client[_-]?secret|password|passwd|bearer)\\s*[:=]\\s*["\']?[A-Za-z0-9_.+/=-]{8,}'
    })
]);

const COMPILED = SECRET_PATTERNS.map((pattern) => ({
    label: pattern.label,
    regex: new RegExp(pattern.source, 'gi')
}));

function scanForSecrets(text) {
    const value = String(text == null ? '' : text).slice(0, 20000);
    const labels = [];
    for (let i = 0; i < COMPILED.length; i += 1) {
        COMPILED[i].regex.lastIndex = 0;
        if (COMPILED[i].regex.test(value) && labels.indexOf(COMPILED[i].label) === -1) {
            labels.push(COMPILED[i].label);
        }
    }
    return { flagged: labels.length > 0, labels, count: labels.length };
}

function secretGuardNotice(result) {
    const scanned = result || scanForSecrets('');
    if (!scanned.flagged) { return ''; }
    return 'SECRET GUARD — possible credential detected (' + scanned.labels.join(', ')
        + '). Nothing was sent to the model. Use placeholders (e.g. DB_HOST/DB_USER/DB_PASS);'
        + ' click "Send anyway" only if this is example text.';
}

module.exports = { SECRET_PATTERNS, scanForSecrets, secretGuardNotice };
