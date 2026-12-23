'use strict';

// Pure, local helper for the "Continue the code" button. It detects the comment
// style and language hint from free-form user text, supports every programming
// language (unknown languages simply stay free-form), and provides a labelled
// offline scaffold. No files, network, credentials or command execution.

const CODE_EXAMPLES = Object.freeze([
    '// php code: echo hello world, with a short reverse engineering explanation',
    '# php code: function connect to database (example only, no real credentials)',
    '# python code: read a local file and count lines',
    '-- sql code: select active users from a local table',
    '<!-- html code: a simple accessible form -->'
]);

const LANGUAGE_PATTERNS = Object.freeze([
    ['php', /\bphp\b|\.php\b/i],
    ['python', /\bpython\b|\bpy\b|\.py\b/i],
    ['bash / shell', /\bbash\b|\bshell\b|\bsh\b|\.sh\b/i],
    ['javascript', /\bjavascript\b|\bjs\b|\.js\b|\bnode\b/i],
    ['typescript', /\btypescript\b|\bts\b|\.ts\b/i],
    ['java', /\bjava\b|\.java\b/i],
    ['c++', /\bc\+\+|\.cpp\b|\.cc\b/i],
    ['c#', /\bc#|\.cs\b/i],
    ['c', /\bc code\b|\.c\b/i],
    ['go', /\bgolang\b|\bgo code\b|\.go\b/i],
    ['rust', /\brust\b|\.rs\b/i],
    ['ruby', /\bruby\b|\.rb\b/i],
    ['perl', /\bperl\b|\.pl\b/i],
    ['sql', /\bsql\b|\.sql\b/i],
    ['html', /\bhtml\b|\.html\b/i],
    ['css', /\bcss\b|\.css\b/i],
    ['xml', /\bxml\b|\.xml\b/i],
    ['json', /\bjson\b|\.json\b/i],
    ['yaml', /\byaml\b|\byml\b|\.ya?ml\b/i],
    ['powershell', /\bpowershell\b|\bps1\b/i],
    ['lua', /\blua\b|\.lua\b/i],
    ['haskell', /\bhaskell\b|\.hs\b/i],
    ['kotlin', /\bkotlin\b|\.kt\b/i],
    ['swift', /\bswift\b|\.swift\b/i],
    ['scala', /\bscala\b|\.scala\b/i],
    ['r', /\br code\b|\.r\b/i],
    ['matlab', /\bmatlab\b|\.m\b/i],
    ['latex', /\blatex\b|\btex\b/i],
    ['visual basic', /\bvisual basic\b|\bvba\b|\.vb\b/i],
    ['assembly', /\bassembly\b|\basm\b|\.asm\b/i],
    ['lisp', /\blisp\b|\bscheme\b|\.lisp\b/i],
    ['dockerfile', /\bdockerfile\b/i],
    ['terraform / hcl', /\bterraform\b|\bhcl\b|\.tf\b/i],
    ['markdown', /\bmarkdown\b|\.md\b/i]
]);

function detectCommentStyle(text) {
    const lines = String(text || '').split(/\r?\n/);
    for (let i = 0; i < lines.length; i += 1) {
        const line = lines[i].trim();
        if (!line) { continue; }
        if (line.charAt(0) === '#') { return '#'; }
        if (line.slice(0, 2) === '//') { return '//'; }
        if (line.slice(0, 2) === '--') { return '--'; }
        if (line.slice(0, 2) === '/*') { return '/* */'; }
        if (line.slice(0, 4) === '<!--') { return '<!-- -->'; }
        if (line.charAt(0) === '%') { return '%'; }
        if (line.charAt(0) === ';') { return ';'; }
        if (line.charAt(0) === "'") { return "'"; }
        if (/^rem\b/i.test(line)) { return 'REM'; }
        if (line.slice(0, 3) === '"""' || line.slice(0, 3) === "'''") { return '"""'; }
    }
    return 'none';
}

function detectLanguageHint(text) {
    const value = String(text || '');
    for (let i = 0; i < LANGUAGE_PATTERNS.length; i += 1) {
        if (LANGUAGE_PATTERNS[i][1].test(value)) { return LANGUAGE_PATTERNS[i][0]; }
    }
    return 'free-form (any programming language)';
}

function detectCodeInput(text) {
    const value = String(text == null ? '' : text).trim();
    return {
        input: value,
        commentStyle: detectCommentStyle(value),
        languageHint: detectLanguageHint(value)
    };
}

// Deterministic offline scaffold for "Continue the code" when the installed
// model is disabled or unavailable. Clearly labelled; never claims model output.
function offlineCodeContinue(text, hints) {
    const detected = detectCodeInput(text);
    if (!detected.input) { return null; }
    const marker = detected.commentStyle === 'none' ? '//' : detected.commentStyle;
    const opening = marker.indexOf(' ') !== -1 ? marker.split(' ')[0] : marker;
    const closing = marker === '/* */' ? ' */' : (marker === '<!-- -->' ? ' -->' : '');
    const note = opening === '#' ? '#' : (opening === '--' ? '--' : '//');
    const lines = [
        note + ' Offline code scaffold (no model was asked).',
        note + ' Detected language hint: ' + detected.languageHint,
        note + ' Detected comment style: ' + detected.commentStyle,
        '',
        opening + ' Your request: ' + detected.input.slice(0, 300).replace(/\r?\n/g, ' ') + closing,
        '',
        note + ' Enable the installed loopback model (Use installed model) to have it',
        note + ' continue or generate code from your comment in any programming language.',
        note + ' Keep examples free of real credentials and verify generated code before use.'
    ];
    const custom = Array.isArray(hints) && hints.length ? hints : [];
    return {
        schema: 'ai-chat-reply/v1',
        source: 'offline-code-scaffold',
        label: 'OFFLINE CODE SCAFFOLD — labelled sample, not model output',
        answer: lines.join('\n'),
        hints: custom,
        continueAvailable: false,
        languageHint: detected.languageHint,
        commentStyle: detected.commentStyle,
        codeInputChars: detected.input.length
    };
}

module.exports = {
    CODE_EXAMPLES,
    LANGUAGE_PATTERNS,
    detectCommentStyle,
    detectLanguageHint,
    detectCodeInput,
    offlineCodeContinue
};
