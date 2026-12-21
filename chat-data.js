'use strict';

// Static, bundled reference data for the AI Chat Assistant.
//
// This module is documentation and deterministic offline guidance. It does NOT
// call a model, read Pulumi state, run commands, read the Salt bridge token, or
// contact any service. Every answer is labelled as offline sample output.

const SCHEMA = 'ai-chat-snapshot/v1';
const REPLY_SCHEMA = 'ai-chat-reply/v1';
const OFFLINE_LABEL = 'OFFLINE SAMPLE — not a live model';
const HINTS_LABEL = 'HINTS — how to ask clearly (local guide, not model output)';
const TOPIC_LABEL = 'OFFLINE TOPIC REFERENCE — bundled sample, not model output';
const DEVELOPER_LABEL = 'OFFLINE DEVELOPER EXPLANATION — labelled sample, not model output';
const CHAT_EXPORT_LABEL = 'LOCAL CHAT EXPORT — offline copy, not model output';

// Each chip carries a deterministic, correct answer so clicking a topic gives
// real reference material immediately instead of only a "topic set" message.
// This remains bundled sample data; clicking a chip never calls a model.
const TOPICS = [
    {
        id: 'kubernetes', label: 'Kubernetes / k3s state',
        sample: 'For this host: edit ~/k8s-pulumi/index.ts, run npm run build, pulumi preview, pulumi up on organization/k8s-pulumi/dev, then kubectl rollout restart deployment/demo-web -n pulumi-demo and verify with curl.',
        sampleHints: ['Triage: nodes → pods → describe/events → logs --previous', 'ImagePullBackOff: image/tag, pull secret, registry, rate limit', 'CrashLoopBackOff: read --previous logs and exit code (1, 137, 143)', 'subPath mounts never refresh; rollout restart after config edits', 'Run kubectl as marootiyiy with HOME=/home/marootiyiy']
    },
    {
        id: 'typescript', label: 'TypeScript / Pulumi',
        sample: 'package.json sets main to index.js, so Pulumi runs compiled JavaScript. Edit index.ts, run npm run build before preview, and keep stack configuration in Pulumi.dev.yaml.',
        sampleHints: ['main is index.js, so npm run build before preview', 'pulumi preview on every change; select the stack explicitly', 'Manage config with pulumi config set, not hand-edited YAML', 'Use --secret for sensitive values; keep a lockfile', 'Pulumi Output is not a Promise: use .apply()']
    },
    {
        id: 'python', label: 'Python',
        sample: 'For local adapters, bind only to 127.0.0.1, set short timeouts, cap response bodies, parse JSON inside try/except, and never include a token in the request.',
        sampleHints: ['Bind HTTPServer(("127.0.0.1", port), Handler)', 'urlopen(timeout=10); read max+1 bytes, never trust Content-Length', 'Catch HTTPError before URLError; validate the schema', 'Disable proxies with ProxyHandler({}) for loopback tests', 'Log nothing sensitive']
    },
    {
        id: 'shell', label: 'Shell / systemd',
        sample: 'Quote variable expansions, use runuser -u marootiyiy -- env HOME=/home/marootiyiy for cluster commands, and let Salt own firewall rules: do not run systemctl reload nftables.',
        sampleHints: ['Quote expansions: "${var}"', 'Start with set -euo pipefail', 'Use argument arrays, not su -c strings, for runuser', 'systemd needs Environment=, WorkingDirectory=, User=', 'No GRUB password and no manual clamd restart']
    },
    {
        id: 'yaml', label: 'YAML / SLS / Salt',
        sample: 'SLS files are YAML with Salt state IDs. Keep changes in /srv/salt and let Salt apply them. Do not edit Salt-managed fragments directly on the host.',
        sampleHints: ['Dry-run with state.apply test=True first', 'Keep state IDs stable; use - name, not ID as the name', 'Secrets in pillar, never grains; gate cmd.run with unless', 'Let Salt own firewall rules; no manual nftables reload', 'Re-baseline AIDE after intentional /etc changes']
    },
    {
        id: 'algorithms', label: 'Algorithms',
        sample: 'Binary search is O(log n) on sorted input. Sliding window is O(n) for contiguous ranges. BFS finds shortest paths in unweighted graphs; DFS is for exhaustive traversal. For dynamic programming, define the state before the recurrence.',
        sampleHints: ['Use lo + (hi - lo)/2 to avoid midpoint overflow', 'BFS: mark visited on enqueue, snapshot level size', 'Sliding window: shrink with while, not if', 'DP: name the state, then recurrence and base cases', 'Test empty, one element and duplicates']
    },
    {
        id: 'frameworks', label: 'Frameworks',
        sample: 'Frameworks are tools, not safety controls. Keep secrets out of frontends and ConfigMaps, use ingress for external access, and keep infrastructure changes in Pulumi so the next pulumi up does not overwrite manual edits.',
        sampleHints: ['Kubernetes: Deployment + Service + Ingress', 'Pulumi: state under ~/.pulumi/state; pin versions and lockfile', 'Traefik: nip.io host needs no /etc/hosts edit', 'ClusterIP is internal; expose only what is needed', 'Keep secrets out of frontends and ConfigMaps']
    }
];

function createSampleSnapshot() {
    return {
        schema: SCHEMA,
        sample: true,
        label: OFFLINE_LABEL,
        note: 'Illustrative local facts and language notes. No API call, no model and no cluster read.',
        generatedAt: '2026-11-25T12:20:00Z',
        kubernetes: {
            cluster: 'local k3s, Kubernetes v1.37.2+k3s1, node 192.168.122.102',
            namespace: 'pulumi-demo',
            deployment: 'demo-web, 2 replicas, nginx:1.27-alpine',
            service: 'ClusterIP on port 80',
            ingress: 'traefik, demo.192.168.122.102.nip.io',
            stack: 'organization/k8s-pulumi/dev',
            project: '~/k8s-pulumi',
            gotcha: 'subPath mounts do not refresh after a ConfigMap update; restart the deployment.'
        },
        languages: [
            { name: 'TypeScript / Pulumi', note: 'Pulumi runs index.js; always npm run build before preview.' },
            { name: 'Python', note: 'Keep network calls bounded with timeout and max response size.' },
            { name: 'Shell', note: 'Quote variables, prefer explicit HOME when using kubectl from root shells.' },
            { name: 'YAML / SLS', note: 'Salt owns firewall rules; do not reload nftables directly.' }
        ],
        frameworks: [
            { name: 'Kubernetes', note: 'Declarative resources: Deployment, Service, Ingress, ConfigMap.' },
            { name: 'Pulumi', note: 'Infrastructure as code in TypeScript; state is local under ~/.pulumi/state.' },
            { name: 'Traefik', note: 'Ingress controller; nip.io gives a hostname without editing /etc/hosts.' },
            { name: 'FastAPI / Express', note: 'Application frameworks; keep secrets out of ConfigMaps and git.' }
        ],
        algorithms: [
            { name: 'Binary search', note: 'O(log n) on sorted input; watch the mid-point and loop bounds.' },
            { name: 'Sliding window', note: 'O(n) for contiguous subarray problems with a moving invariant.' },
            { name: 'BFS / DFS', note: 'BFS for shortest path in unweighted graphs; DFS for exhaustive search.' },
            { name: 'Dynamic programming', note: 'State definition first, then recurrence and base cases.' }
        ],
        safety: [
            'Offline by default. No token, passphrase or credential is read or sent.',
            'Optional bridge must be loopback-only and unprivileged.',
            'No model download, no runtime dependency install, no public exposure.',
            'Keep saltAiPillar.useAI false; this extension never changes it.'
        ]
    };
}

// Deterministic offline answers. Matching is plain substring search; there is
// no model, no regex execution and no dynamic evaluation.
const KNOWLEDGE = [
    {
        id: 'k8s-deploy',
        topics: ['kubernetes'],
        keywords: ['deploy', 'kubernetes', 'k3s', 'pulumi', 'website', 'ingress', 'service', 'configmap'],
        answer: 'For this host: edit ~/k8s-pulumi/index.ts, run npm run build, pulumi preview, pulumi up on organization/k8s-pulumi/dev, then kubectl rollout restart deployment/demo-web -n pulumi-demo. The restart is required because subPath mounts do not refresh. Verify with curl http://demo.192.168.122.102.nip.io/.',
        hints: ['Pulumi runs index.js, not index.ts', 'Rollout status with --timeout after restart', 'Run kubectl as marootiyiy, not root', 'Never put secrets in a ConfigMap']
    },
    {
        id: 'k8s-debug',
        topics: ['kubernetes'],
        keywords: ['refused', 'crash', 'imagepull', '502', 'not showing', 'troubleshoot', 'error'],
        answer: 'localhost:8080 refused means kubectl ran as root and read /root/.kube. Old HTML after pulumi up means the subPath mount did not refresh: restart the deployment. ImagePullBackOff on k3s means import the image tar with k3s ctr -n k8s.io images import.',
        hints: ['Triage nodes → pods → events → logs --previous', 'Exit codes: 1 app error, 137 OOM, 143 SIGTERM', 'Pass HOME=/home/marootiyiy for runuser', 'Rollout restart after ConfigMap changes', 'Use IfNotPresent for local image tags']
    },
    {
        id: 'pulumi-ts',
        topics: ['typescript'],
        keywords: ['typescript', 'pulumi', 'index.js', 'build', 'config', 'stack'],
        answer: 'package.json sets main to index.js, so Pulumi executes compiled JavaScript. Edit index.ts, run npm run build, then preview. Config values live in Pulumi.dev.yaml; set them with pulumi config set k8s-pulumi:<key> <value> --stack organization/k8s-pulumi/dev.',
        hints: ['main is index.js, so npm run build before preview', 'pulumi preview on every change', 'Use pulumi stack select explicitly', 'Use pulumi config set and --secret for sensitive values', 'Pulumi Output is not a Promise: use .apply()']
    },
    {
        id: 'python-bounds',
        topics: ['python'],
        keywords: ['python', 'timeout', 'request', 'json', 'loop', 'adapter'],
        answer: 'For any local adapter in Python, set a short socket timeout, cap the response body, parse JSON inside try/except, and bind only to 127.0.0.1. Never include a token in the request.',
        hints: ['Bind HTTPServer(("127.0.0.1", port), Handler)', 'urlopen(timeout=10); read max+1 bytes, never trust Content-Length', 'Catch HTTPError before URLError', 'Disable proxies for loopback tests', 'Log nothing sensitive']
    },
    {
        id: 'shell-quoting',
        topics: ['shell'],
        keywords: ['bash', 'shell', 'quote', 'home', 'sudo', 'runuser', 'systemctl'],
        answer: 'Quote variable expansions, use runuser -u marootiyiy -- env HOME=/home/marootiyiy for cluster commands, and let Salt own firewall rules: do not run systemctl reload nftables.',
        hints: ['Quote expansions: "${var}"', 'Start with set -euo pipefail', 'Use argument arrays, not su -c strings, for runuser', 'systemd needs Environment= and WorkingDirectory=', 'No GRUB password and no clamd restart']
    },
    {
        id: 'salt-yaml',
        topics: ['yaml'],
        keywords: ['salt', 'sls', 'yaml', 'pillar', 'firewall', 'nftables'],
        answer: 'SLS files are YAML with Salt state IDs. Keep changes in /srv/salt and let Salt apply them. Do not edit Salt-managed fragments directly on the host, and do not reload nftables outside Salt.',
        hints: ['Dry-run with state.apply test=True first', 'Keep stable state IDs; use - name', 'Secrets in pillar, never grains; gate cmd.run with unless', 'Keep useAI false and let Salt own nftables', 'Re-baseline AIDE after intentional /etc changes']
    },
    {
        id: 'algorithm-binary',
        topics: ['algorithms'],
        keywords: ['binary search', 'binary', 'midpoint', 'sorted array'],
        answer: 'Binary search is O(log n) and requires sorted input. Keep low/high bounds, compute the midpoint without overflow, and narrow the range each iteration. It does not work on unsorted data.',
        hints: ['Verify the input is sorted', 'Check empty and single-element arrays', 'Watch the loop bound and off-by-one errors']
    },
    {
        id: 'algorithm-window',
        topics: ['algorithms'],
        keywords: ['sliding window', 'window', 'subarray', 'contiguous'],
        answer: 'Sliding window is O(n) for contiguous subarray or substring problems. Expand the right edge, update the invariant, then shrink the left edge while the condition holds. Use it when a nested loop would be O(n^2).',
        hints: ['Maintain one clear invariant', 'Shrink only while the condition is valid', 'Handle empty input and the full-window case']
    },
    {
        id: 'algorithm-bfs',
        topics: ['algorithms'],
        keywords: ['bfs', 'breadth', 'shortest path', 'queue', 'unweighted'],
        answer: 'BFS explores level by level with a queue and gives the shortest path in an unweighted graph. Mark nodes when enqueued to avoid revisiting them. Use DFS instead when you need exhaustive traversal.',
        hints: ['Use a queue, not a stack', 'Mark visited on enqueue', 'BFS is O(V + E) for adjacency lists']
    },
    {
        id: 'algorithm-dfs',
        topics: ['algorithms'],
        keywords: ['dfs', 'depth', 'backtrack', 'recursion', 'exhaustive'],
        answer: 'DFS goes deep before widening, using recursion or a stack. It suits exhaustive search, topological ordering and backtracking. Track visited state carefully on graphs with cycles.',
        hints: ['Use a stack or recursion', 'Unmark state when backtracking', 'Watch recursion depth on large inputs']
    },
    {
        id: 'algorithm-dp',
        topics: ['algorithms'],
        keywords: ['dynamic programming', 'dp', 'memo', 'recurrence', 'state definition'],
        answer: 'For dynamic programming, define the state first, then write the recurrence and base cases before coding. Use memoization or a bottom-up table to avoid recomputing subproblems.',
        hints: ['Name the state precisely', 'List base cases before the recurrence', 'Check whether a greedy or window approach is simpler']
    },
    {
        id: 'algorithm-big-o',
        topics: ['algorithms'],
        keywords: ['algorithm', 'complexity', 'big o', 'sorting', 'time complexity'],
        answer: 'State the input size and the operation you are measuring. Comparison sorts are O(n log n) in general; a single pass with a maintained invariant is O(n). Prefer the simplest correct approach before optimising.',
        hints: ['State the invariant first', 'Check empty and single-element inputs', 'Prefer O(n) over O(n^2) when a window works']
    },
    {
        id: 'framework-choice',
        topics: ['frameworks'],
        keywords: ['framework', 'react', 'express', 'fastapi', 'flask', 'traefik', 'pulumi'],
        answer: 'Frameworks are tools, not safety controls. Keep secrets out of frontends and ConfigMaps, use ingress for external access, and keep infrastructure changes in Pulumi so the next pulumi up does not overwrite manual edits.',
        hints: ['Kubernetes: Deployment + Service + Ingress', 'Pulumi: state under ~/.pulumi/state; pin versions', 'Traefik: nip.io host needs no /etc/hosts edit', 'ClusterIP is internal; expose only what is needed', 'Keep secrets out of frontends and ConfigMaps']
    }
];

function offlineReply(message, topic) {
    const text = String(message || '').toLowerCase().trim();
    const wantedTopic = String(topic || '').toLowerCase();

    let best = null;
    let bestScore = 0;
    for (const entry of KNOWLEDGE) {
        let score = 0;
        for (const keyword of entry.keywords) {
            if (text.includes(keyword)) { score += 2; }
        }
        if (wantedTopic && entry.topics.includes(wantedTopic)) { score += 1; }
        if (score > bestScore) {
            bestScore = score;
            best = entry;
        }
    }

    if (!best || bestScore === 0) {
        return {
            schema: REPLY_SCHEMA,
            source: 'offline',
            label: OFFLINE_LABEL,
            topic: wantedTopic || 'general',
            answer: 'I am running offline with bundled reference data, not a live model. Add a short hint before your question: Goal, Environment, Preference, Constraints. Press Get Hints for a local template you can edit or turn off.',
            hints: ['Try one of the topic chips above', 'Kubernetes: edit, build, preview, up, restart, verify', 'No token or credential is ever sent by this extension']
        };
    }

    return {
        schema: REPLY_SCHEMA,
        source: 'offline',
        label: OFFLINE_LABEL,
        topic: wantedTopic || best.topics[0],
        answer: best.answer,
        hints: best.hints.slice()
    };
}

// Deterministic, labelled developer-style explanation for pasted code or an
// error. This is bundled text, not a model call. The webview renders **bold**
// and `code` markers from the answer; nothing here is live cluster evidence.
function developerExplain(input) {
    const raw = String(input || '').trim();
    if (!raw) { return null; }
    const lower = raw.toLowerCase();
    const isError = [
        'error', 'exception', 'traceback', 'failed', 'cannot', 'undefined',
        'not defined', 'refused', 'denied', 'panic', 'fatal', 'exit code'
    ].some((marker) => lower.includes(marker));
    const isCode = [
        'function', 'def ', 'class ', 'const ', 'let ', 'var ', 'import ',
        'kubectl', 'npm ', 'pulumi', '=>', '{', '}'
    ].some((marker) => lower.includes(marker));
    const shown = raw.length > 220 ? raw.slice(0, 219) + '…' : raw;
    const lines = [
        '**Identify the code**',
        isError
            ? 'This reads like an error report. Start at the first exception or failing line; later lines are often repeated symptoms.'
            : (isCode
                ? 'This reads like a code fragment or command. Name its inputs, output and side effects before changing it.'
                : 'This reads like prose, so treat it as a description. Paste the exact code or error to get a sharper explanation.'),
        '',
        '```text',
        shown,
        '```',
        '',
        '**What it does**',
        isError
            ? 'It reports that an expected operation did not complete. The message names the failed layer; it does not by itself prove the root cause.'
            : 'It declares or runs a small unit of behaviour. Trace values from input to output and note any external call.',
        '',
        '**Likely cause**',
        isError
            ? 'The most common causes are a wrong name or path, a missing dependency or permission, stale state, or a value that is null/undefined at runtime.'
            : 'The usual bugs are an unchecked boundary, a wrong type, an unquoted shell expansion, or relying on state that was never initialised.',
        '',
        '**How a developer checks it**',
        '- Reproduce with the smallest input that still fails.',
        '- Read the first failing line and the value that was actually passed in.',
        '- Check empty input, one element, duplicates and the upper bound.',
        '- Compare the observed value with the value the code assumed.',
        '',
        '**Safe next step**',
        'Make one small change, re-run the same check, and keep secrets, tokens and kubeconfig out of the paste.'
    ];
    return {
        schema: REPLY_SCHEMA,
        source: 'offline-developer',
        label: DEVELOPER_LABEL,
        topic: 'developer',
        answer: lines.join('\n'),
        hints: isError
            ? ['Read the first exception, not the repeated tail', 'Check the line above the failure for the real cause', 'Reproduce with the smallest input', 'Never paste tokens or kubeconfig into the chat']
            : ['Name the inputs and outputs first', 'Check the boundary conditions', 'Run the smallest possible test', 'Keep secrets out of source and logs']
    };
}

// Local hint guide. Static and offline: no fetch, no model call, no cluster
// read, no credentials. Users can edit/copy this text and turn the feature off.
const HINT_SOURCES = [];

const HINTS = {
    howToAsk: [
        'Goal: say what you need. Example: "I get many errors in my code. How do I search errors in the chat?"',
        'Environment: say where you run it. Example: "I am on Fedora Linux and use the terminal."',
        'Preference: say the shape of the answer you want. Example: "Add bash commands and show the error position, then explain it."',
        'Constraints: say what must not happen. Example: "Do not make changes automatically; show commands first."'
    ],
    whereToPut: [
        'Task-specific hint: put Goal/Environment/Preference/Constraints in the current message.',
        'Persistent instruction: keep stable rules in the system prompt or extension behavior.',
        'User preference: save it in settings or memory only with consent, and make it easy to edit or turn off.',
        'For this extension, feature visibility is controlled by aiChat.features.* / aiChat.autoConfig.* in VS Code settings.'
    ],
    goodHabits: [
        'Keep hints short and specific; remove details that do not affect the answer.',
        'Include the exact error text, file path, or command when relevant.',
        'Say what you already tried so the answer does not repeat it.',
        'Ask for one step at a time when the task is risky.',
        'Turn hints off or edit them when they are no longer useful.'
    ]
};

const HINT_SECTIONS = [
    { key: 'howToAsk', title: 'How to add hints to a request' },
    { key: 'whereToPut', title: 'Where to put hints' },
    { key: 'goodHabits', title: 'Good habits' }
];

// Opens as an untitled document; the extension never writes it to disk.
function hintsDocumentText() {
    const lines = [
        '# ' + HINTS_LABEL,
        '',
        'This is a local, static guide. It is not model output and not live system evidence.',
        'Copy or edit it for your task. You can hide Get Hints with aiChat.features.hints=false.',
        '',
        '## How to add hints to a request',
        '',
        'Add short, relevant context before the request:',
        '',
        '- **Goal:** "I get many errors in my code. How do I search errors in the chat?"',
        '- **Environment:** "I am on Fedora Linux and use the terminal."',
        '- **Preference:** "Add bash commands and show the error position, then explain it."',
        '- **Constraints:** "Do not make changes automatically; show commands first."',
        '',
        '## Where to put hints',
        ''
    ];
    for (const item of HINTS.whereToPut) {
        lines.push('- ' + item);
    }
    lines.push('', '## Good habits', '');
    for (const item of HINTS.goodHabits) {
        lines.push('- ' + item);
    }
    lines.push('', '## Template (copy/edit)', '',
        'Goal:',
        'Environment:',
        'Preference:',
        'Constraints:',
        '',
        'Request:',
        '');
    return lines.join('\n');
}

// Build a labelled Markdown copy of one locally stored chat. This is a pure
// data function: no file write, no model call, no token or credential read.
function chatDocumentText(history, chatId, label) {
    const state = history && Array.isArray(history.chats) ? history : { chats: [] };
    let chat = null;
    if (chatId) {
        chat = state.chats.find((item) => item.id === chatId) || null;
    }
    if (!chat) {
        chat = state.chats.find((item) => item.id === state.activeId) || state.chats[0] || null;
    }
    const lines = [
        '# ' + (label || CHAT_EXPORT_LABEL),
        '',
        'Copied from local VS Code chat history. The extension did not save this document to disk.',
        'It is stored chat text, not model output and not evidence of live cluster state.',
        ''
    ];
    if (!chat) {
        lines.push('No chat is available to export.', '');
        return lines.join('\n');
    }
    lines.push('## ' + String(chat.title || 'New chat'), '');
    lines.push('- Created: ' + String(chat.createdAt || 'unknown'));
    lines.push('- Updated: ' + String(chat.updatedAt || 'unknown'));
    lines.push('- Messages: ' + (Array.isArray(chat.messages) ? chat.messages.length : 0));
    if (chat.is_slide === true) { lines.push('- Slide mode: on'); }
    lines.push('');
    const messages = Array.isArray(chat.messages) ? chat.messages : [];
    messages.forEach((message, index) => {
        lines.push('### ' + (index + 1) + '. ' + (message.role === 'user' ? 'You' : 'Assistant'), '');
        if (message.label) { lines.push('*' + String(message.label) + '*', ''); }
        lines.push(String(message.text || ''), '');
        if (Array.isArray(message.hints) && message.hints.length) {
            lines.push('Hints:');
            message.hints.forEach((hint) => lines.push('- ' + String(hint)));
            lines.push('');
        }
    });
    lines.push('---', '', CHAT_EXPORT_LABEL, '');
    return lines.join('\n');
}

module.exports = {
    SCHEMA,
    REPLY_SCHEMA,
    OFFLINE_LABEL,
    HINTS_LABEL,
    CHAT_EXPORT_LABEL,
    TOPIC_LABEL,
    DEVELOPER_LABEL,
    TOPICS,
    HINTS,
    HINT_SECTIONS,
    HINT_SOURCES,
    KNOWLEDGE,
    createSampleSnapshot,
    offlineReply,
    developerExplain,
    hintsDocumentText,
    chatDocumentText
};
