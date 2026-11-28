'use strict';

// Static, bundled reference data for the AI Chat Assistant.
//
// This module is documentation and deterministic offline guidance. It does NOT
// call a model, read Pulumi state, run commands, read the Salt bridge token, or
// contact any service. Every answer is labelled as offline sample output.

const SCHEMA = 'ai-chat-snapshot/v1';
const REPLY_SCHEMA = 'ai-chat-reply/v1';
const OFFLINE_LABEL = 'OFFLINE SAMPLE — not a live model';
const HINTS_LABEL = 'SAMPLE HINTS — offline reference, not model output';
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
            answer: 'I am running offline with bundled reference data, not a live model. Ask about Kubernetes state, Pulumi/TypeScript, Python, shell, Salt YAML, algorithms or frameworks — or press Get Hints for a labelled reference sheet.',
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

// Bundled reference hints, distilled from public documentation and Q&A sites
// (see HINT_SOURCES). This sheet is static and offline: the extension never
// fetches these pages at runtime. It is labelled sample reference, not model
// output and not live cluster evidence.
const HINT_SOURCES = [
    'Stack Overflow — kubectl status triage, runuser quoting, bounded HTTP reads, Python timeouts.',
    'Stack Overflow 71317261 — binary search off-by-one: every branch must shrink the interval.',
    'Stack Overflow 4534342 / 25571359 — why lo + (hi - lo) / 2 avoids midpoint overflow.',
    'Stack Overflow 48561338 / 37317003 — subPath ConfigMaps do not refresh; rollout restart.',
    'Stack Overflow 34084689 / 44673957 — CrashLoopBackOff: --previous logs, exit codes, describe.',
    'Stack Overflow 9548869 / 50799922 — a socket timeout is between bytes, not a total deadline.',
    'Kubernetes documentation — Debug Pods (kubernetes.io/docs/tasks/debug).',
    'SaltStack documentation — Best Practices, Formulas and State System (docs.saltproject.io).',
    'Pulumi documentation — TypeScript, Stacks, Configuration and Secrets Handling (pulumi.com/docs).',
    'Python documentation — urllib HOWTO and http.client (docs.python.org).',
    'Public interview reference notes — binary search, sliding window, BFS and DP pitfalls.'
];

const HINTS = {
    algorithm: [
        'Binary search — O(log n), requires sorted input under the same comparison used to search.',
        'Use an overflow-safe midpoint: lo + (hi - lo) / 2, never (lo + hi) / 2.',
        'Boundary search — while (lo < hi): hi = mid keeps mid as a candidate; lo = mid + 1 discards it. Never mix the two.',
        'Pick one bound scheme (closed [lo, hi] or half-open [lo, hi)) and stick with it to avoid off-by-one loops.',
        'Two pointers — O(n) for sorted-array pair problems; move whichever end the comparison justifies.',
        'Sliding window — O(n) for contiguous ranges; grow right, shrink left with while (not if), and record the answer at each valid step.',
        'Window length is right - left + 1; a fixed-size window adds right and removes left in one O(1) step.',
        'BFS — queue, mark visited on enqueue (not dequeue), snapshot the queue size for levels; shortest unweighted path in O(V + E).',
        'DFS — stack or recursion; unmark on backtracking and guard cycles before recursing.',
        'Dynamic programming — write the state as a sentence, then recurrence, base cases and fill order; brute force → memoize → bottom-up.',
        'Correctness in four lines: define state, initialize, preserve on each step, terminate at the answer.',
        'Compare with an ordered comparator, not a - b, which can overflow on large values.',
        'Compute mid inside the loop; a midpoint calculated once before it goes stale as the bounds move.',
        'The overflow is real: with 32-bit indexes, lo=2000000000 and hi=4000000000 wrap when added; lo + (hi - lo) / 2 stays in range.',
        'If a branch sets a bound to mid, integer rounding can leave mid unchanged and loop forever; exclude the element just checked.',
        'Test empty input, one element, duplicates, target below minimum and above maximum.'
    ],
    kubernetes: [
        'Triage order: nodes → non-running pods → describe/events → logs, then fix the cause.',
        'ImagePullBackOff / ErrImagePull: wrong image name or tag, private registry without a pull secret, registry unreachable or rate-limited.',
        'CrashLoopBackOff: the image pulled but the process exited. Use kubectl logs POD --previous and read the exit code.',
        'Exit codes: 1 application error, 137 SIGKILL (often OOM), 143 SIGTERM (graceful stop).',
        'Pending: the scheduler cannot place the pod — resources, taints or an unbound volume.',
        'CreateContainerConfigError: a referenced ConfigMap or Secret does not exist; nothing to do with the image.',
        'Events expire after about an hour; the pod Last State in describe keeps the exit code longer.',
        'kubectl rollout status deployment/NAME --timeout=120s waits; kubectl rollout undo deployment/NAME reverts.',
        'With a GitOps controller, revert the commit too — a rollback alone gets rolled forward again.',
        'On this k3s host, ImagePullBackOff for a local image means k3s ctr -n k8s.io images import <tar>.',
        'Use IfNotPresent for locally imported tags so the node does not try the registry.',
        'Exit code 0 in CrashLoopBackOff means the main process ended normally and too early; check the command and whether it is meant to stay running.',
        'Scope events to one pod with kubectl get events --field-selector involvedObject.name=POD; describe the node too when OOMKilled appears.',
        'kubectl debug pod/POD starts a copy with a shell so you can run the entrypoint by hand without changing the original.',
        'OOMKilled (137) can come from a too-low container limit even when node memory looks healthy; compare requests with limits.'
    ],
    configDelivery: [
        'ConfigMap delivery has three paths: env/envFrom (start-time only), directory volume (eventual sync), volume + subPath (never updates).',
        'subPath bind-mounts the inode at container start; later ConfigMap edits cannot reach it. Verify with stat -c %i inside the pod.',
        'A directory mount updates the file, but the app must re-read it — Kubernetes delivers data, not reload behavior.',
        'Checklist: object value → volumeMounts has subPath → cat the file in the container → stat the inode → how the app reads config.',
        'Automate rollout with a checksum/config annotation inside spec.template.metadata.annotations; top-level metadata does nothing.',
        'kubectl rollout restart respects RollingUpdate and readiness probes; with Recreate, all pods stop first.',
        'Environment variables injected from a ConfigMap or Secret are fixed at exec time; changing them requires a restart.',
        'This host: after a ConfigMap edit, run kubectl rollout restart deployment/demo-web -n pulumi-demo, then rollout status, then curl.',
        'Volume-mounted ConfigMaps are eventually consistent: kubelet sync period plus cache delay (watch default, ttl, or direct API). Delivery is not instant.',
        'A subPath mount not receiving updates is documented, expected behaviour, not a cluster bug; recreate the pod or avoid subPath when the file must refresh.',
        'Kustomize name-hash suffixes give a changed ConfigMap a new object name, which triggers a rollout without a manual restart.'
    ],
    pulumi: [
        'package.json main decides the entrypoint; this project sets main to index.js, so npm run build must run before preview/up.',
        'Pulumi compiles TypeScript natively; if you own the build, point main at compiled JS and keep tsconfig strict.',
        'Run pulumi preview on every change so the plan is visible before pulumi up.',
        'Select the stack explicitly: pulumi stack select organization/k8s-pulumi/dev; settings live in Pulumi.dev.yaml.',
        'Manage config with pulumi config set, not by hand-editing the YAML; use --secret for sensitive values.',
        'A Pulumi Output is not a Promise: use .apply() and pulumi.all() instead of awaiting it.',
        'Treat package-lock.json as infrastructure code and pin provider majors so pulumi up stays reproducible.',
        'Describe desired state; do not call cloud SDKs imperatively inside the Pulumi program.',
        'Stack outputs are exported from index.ts and read with pulumi stack output; secrets stay hidden unless --show-secrets.',
        'Manual kubectl edits can be overwritten by the next pulumi up; change index.ts instead.'
    ],
    python: [
        'urlopen(url, timeout=10) bounds connection work; socket.setdefaulttimeout(10) helps when a library hides the timeout.',
        'A socket timeout is per operation, not for the whole request; also bound total work.',
        'Read at most max_bytes + 1 and reject if longer — never trust Content-Length alone; it can be absent or wrong.',
        'With stream=True, iterate iter_content(chunk_size) and raise once accumulated decoded bytes exceed the cap.',
        'Catch HTTPError before URLError, because HTTPError is a subclass of URLError.',
        'For loopback tests, disable proxies with ProxyHandler({}) so an environment proxy cannot redirect 127.0.0.1.',
        'HTTPConnection(..., max_response_headers=N) limits headers as a denial-of-service guard.',
        'Parse JSON inside try/except and validate the reply schema before using any field.',
        'A socket timeout is between received bytes, not a total deadline: urlopen(timeout=10) can take far longer if a server trickles data.',
        'urlopen returns after the headers; read() is a second blocking stage. A timeout on the call does not bound the body read.',
        'Timeouts may surface as URLError with reason socket.timeout, or directly as socket.timeout / TimeoutError; catch both shapes.',
        'For a strict deadline, stream fixed-size chunks and check elapsed wall-clock time; partial bytes can still be useful.',
        'Bind HTTPServer(("127.0.0.1", port), Handler) — never 0.0.0.0 for a local bridge.',
        'Never put a token in a request body, header or log line.'
    ],
    shellSystemd: [
        'Use "${variable}": quotes preserve spaces and braces help with "${var}.yml" and "${var:-default}".',
        'Start scripts with set -euo pipefail so a failed stage does not continue silently.',
        'Prefer arrays over strings for commands with arguments: declare -a cmd=(runuser -u "$user" -- "$bin"); "${cmd[@]}".',
        'The su -c string form is re-parsed by the target shell; runuser/sudo with separate arguments avoids that trap.',
        'sudo -u deploy -H -- sets HOME; runuser keeps most of the caller environment, so pass env HOME=/home/deploy explicitly for kubectl.',
        'systemd starts units with a clean environment: set Environment= / EnvironmentFile=, WorkingDirectory=, User= and PrivateTmp=.',
        'Use Type=oneshot for a script that runs once and exits; do not append & to ExecStart.',
        'systemd-run --uid=deploy --pty gives a transient unit with resource limits and journaled output.',
        'If systemd cannot execute a script under /tmp, check SELinux AVC denials; a bin_t label may be needed.',
        'Do not reload nftables outside Salt; Salt owns firewall rules. No GRUB password; do not restart clamd manually.'
    ],
    salt: [
        'SLS describes desired state, not actions; keep state IDs stable and use - name to decouple them from package or file names.',
        'Dry-run first: state.apply test=True (or state.test). Jinja-driven cmd.run changes bypass test=True.',
        'Evaluation order is Jinja → YAML → highstate → low state → execution; each stage is unaware of the others.',
        'Secrets belong in pillar, never grains (a minion can set its own grains) and never in a state visible to every minion.',
        'Use the mapping form salt["pillar.get"]("foo:bar") rather than attribute access to avoid edge cases.',
        'top.sls only includes other SLS files and matches targets; it is not a place to define variables.',
        'Gate cmd.run with unless: or onlyif: or it runs on every highstate and breaks idempotency.',
        'Prefer file.managed, pkg.installed and service.running over cmd.run whenever a real state module exists.',
        'Mirror pillar file names to the state they feed, so apache pillar data lives beside the apache state.',
        'Re-baseline AIDE after intentional /etc or /usr changes, then re-run aide-check.service.'
    ],
    other: [
        'Quote shell variables; never use unquoted expansions in privileged scripts.',
        'Run kubectl as marootiyiy; root reads /root/.kube and fails.',
        'Bound every network call with a timeout and a maximum response size.',
        'Never put tokens, passphrases or keys in ConfigMaps or Pulumi config.',
        'After an intentional /etc or /usr change, re-baseline AIDE, then re-run aide-check.service.',
        'Run host backup first and AI backup strictly afterwards; never set a local BACKUP_REMOTE.',
        'Do not weaken SSH without approval; key-only, with no temporary password window left applied.',
        'Keep adapters loopback-only on unprivileged ports, with no credentials by default.',
        'Sample and model text is a hint, never evidence of live cluster state.'
    ],
    frameworks: [
        'Kubernetes — Deployment, Service, Ingress, ConfigMap; Pulumi owns them.',
        'Pulumi — TypeScript program compiled to index.js; state under ~/.pulumi/state.',
        'Traefik — ingress class; nip.io resolves name.<ip>.nip.io without /etc/hosts edits.',
        'FastAPI / Express — keep secrets out of frontends and static assets.',
        'Salt — owns firewall rules; do not run systemctl reload nftables.',
        'VS Code local extensions — sample by default, loopback only, no credential reads.',
        'Pin framework versions and keep a lockfile so rebuilds are reproducible.',
        'Ingress is for external HTTP(S); ClusterIP is internal only — expose only what is needed.'
    ],
    studyHabits: [
        'Trace two full iterations on paper before trusting a loop: write lo, hi and mid after every branch.',
        'State the loop invariant in one sentence, then check it holds before the loop, is preserved by each step, and is sufficient to stop.',
        'For every algorithm, test empty input, one element, duplicates, and values just outside the expected range.',
        'When a pod or script fails, gather evidence in order: status, describe, events, previous logs, then change one thing at a time.',
        'Keep a short mistake log: write the bug and the single observation that exposed it. That beats rereading notes.',
        'Explain the fix out loud in two sentences. If you cannot, the cause is still unknown.',
        'A distilled study hint is an aid, not proof: verify against local evidence or the actual error before acting.'
    ]
};

const HINT_SECTIONS = [
    { key: 'algorithm', title: 'Algorithm hints' },
    { key: 'kubernetes', title: 'Kubernetes / k3s triage hints' },
    { key: 'configDelivery', title: 'ConfigMap delivery and rollout hints' },
    { key: 'pulumi', title: 'TypeScript / Pulumi hints' },
    { key: 'python', title: 'Python and loopback I/O hints' },
    { key: 'shellSystemd', title: 'Shell and systemd hints' },
    { key: 'salt', title: 'YAML / SLS / Salt hints' },
    { key: 'other', title: 'Other (general programming and host safety) hints' },
    { key: 'frameworks', title: 'Framework hints' },
    { key: 'algorithmPitfalls', title: 'Algorithm pitfalls worth memorising' },
    { key: 'studyHabits', title: 'Study method and evidence habits' },
    { key: 'devopsChecklist', title: 'DevOps practice checklist (100 explained items)' }
];

// A compact pitfall list kept separate so the main algorithm section stays
// readable. Distilled from public interview reference notes.
HINTS.algorithmPitfalls = [
    'Binary search: mixing inclusive and exclusive bounds causes skipped indexes or infinite loops.',
    'Binary search: with duplicates, decide whether you need any match, the leftmost, or the rightmost.',
    'Sliding window: shrink with while, not if — one removal may not restore validity.',
    'Sliding window: never reset left to zero on invalidity; that destroys the O(n) bound.',
    'BFS: marking visited on dequeue lets duplicate nodes flood the queue; mark on enqueue.',
    'BFS: reading queue length inside the level loop mixes levels; snapshot the size first.',
    'Binary search: compute mid inside the loop body, not once before it; a stale mid is a classic infinite-loop cause.',
    'Binary search: setting a bound to mid when rounding floors toward that bound repeats mid forever; use mid - 1 or mid + 1 to exclude it.',
    'DP: an impossible sentinel can look like a real answer or overflow when incremented.',
    'DP: check whether the optimum is max(dp) over all states rather than dp[n-1].',
    'Greedy vs DP: greedy never stores overlapping subanswers; do not confuse the two.'
];

// A 100-item DevOps practice checklist supplied by the owner. Each entry keeps
// the owner's original number and title and adds an original explanation. It is
// bundled static text only: no fetch, no model call, no file write, no token or
// credential read. It cannot change any host configuration by itself.
const DEVOPS_CHECKLIST = [
    { group: "Teamwork and ownership", n: 1,
      title: "Share responsibility for software from planning through production.",
      detail: "Ownership ends at 'it works on my machine' only if the same team also carries the pager. Keep the same people involved from design through incident response so decisions include operational reality." },
    { n: 2,
      title: "Agree on shared outcomes across development and operations.",
      detail: "Write one goal both groups recognise, such as a deployment failure rate or recovery time, instead of separate 'ship features' and 'keep uptime' targets. Shared measures stop each side optimising at the other's expense." },
    { n: 3,
      title: "Include operations input during design, not only after launch.",
      detail: "Ask who will run, patch and debug the service before the design is frozen. A short review of logs, restarts and rollback paths is far cheaper than a production incident at 02:00." },
    { n: 4,
      title: "Give teams clear ownership of the services they build.",
      detail: "Name the team that owns each service in a visible catalogue or README. Ambiguous ownership turns small faults into long incidents because nobody is sure who may act." },
    { n: 5,
      title: "Make service owners easy to identify.",
      detail: "Put an owner, an escalation contact and a runbook link beside each service definition. On this host that can be a short label in the k3s deployment metadata and the project README." },
    { n: 6,
      title: "Discuss process problems without assigning personal blame.",
      detail: "Describe the sequence of events and the missing safeguard, not the person who pressed the key. Blameless reviews get honest details; blame makes people hide the facts you need." },
    { n: 7,
      title: "Hold brief, regular cross-functional planning sessions.",
      detail: "A short weekly checkpoint with development, operations and security surfaces conflicts while they are still cheap to fix. Keep it time-boxed and leave with a few explicit decisions." },
    { n: 8,
      title: "Include security and QA in the delivery process.",
      detail: "Bring them into design and review rather than using them as a final gate. Late security findings force rework; early ones become ordinary design constraints." },
    { n: 9,
      title: "Document who handles each operational responsibility.",
      detail: "List a named owner and a backup for backups, SSH access, certificates, AIDE re-baselining and cluster upgrades. A responsibility without a name is usually a responsibility nobody performs." },
    { n: 10,
      title: "Keep handoffs explicit when teams must hand work over.",
      detail: "Record the current state, open risks and the next action in writing. A verbal 'it is done' handoff loses the context that made the work safe in the first place." },
    { n: 11,
      title: "Ask teammates what slows them down.",
      detail: "Friction is often invisible to the person who designed the process. Ask directly, then remove one concrete obstacle rather than launching a broad programme." },
    { n: 12,
      title: "Share useful lessons across teams.",
      detail: "A fix found in one service is usually relevant to three others. Write it where the next team will find it, not only in a chat thread that scrolls away." },
    { n: 13,
      title: "Avoid making one person the only expert in a service.",
      detail: "If one person holds all the knowledge, every change and every outage depends on their availability. Pair on tasks and keep the runbook current so expertise spreads." },
    { n: 14,
      title: "Pair teammates on unfamiliar operational tasks.",
      detail: "Two people catch assumptions that one person misses and both learn the procedure. Rotate the pair so the skill does not stay with the original owner." },
    { n: 15,
      title: "Make team goals visible to everyone involved.",
      detail: "Put current goals and their measures where any contributor can read them. Hidden goals produce work that looks busy but does not improve reliability." },
    { n: 16,
      title: "Resolve disagreements using evidence and agreed priorities.",
      detail: "Bring metrics, incident records and the agreed priority order to the discussion. Opinion-only debates restart every time the same conflict appears." },
    { n: 17,
      title: "Involve the people who operate a system in major changes.",
      detail: "The operator knows which alerts are noisy and which rollback is realistic. Their objections are data about production, not resistance to change." },
    { n: 18,
      title: "Give teams time to improve their delivery process.",
      detail: "Reserve a small, protected slice of each cycle for tool and pipeline work. Without it, improvement is always postponed behind feature pressure." },
    { n: 19,
      title: "Treat reliability as a shared product requirement.",
      detail: "Write reliability expectations alongside functional requirements, with a measurable target. Reliability that is nobody's explicit requirement loses every trade-off." },
    { n: 20,
      title: "Review whether team boundaries are creating delays.",
      detail: "If every change needs three teams, the boundary costs more than it protects. Adjust ownership or add a small shared path instead of adding more coordination meetings." },

    { group: "Automation and delivery", n: 21,
      title: "Automate repetitive build steps.",
      detail: "Anything run the same way on every commit is a candidate: compile, test, lint, package. Automation makes the result reproducible and frees attention for steps that need judgement." },
    { n: 22,
      title: "Run tests automatically when code changes.",
      detail: "A test that only runs when someone remembers is a test that will miss the next regression. Tie it to the change event so failure is immediate and cheap to fix." },
    { n: 23,
      title: "Make deployments repeatable.",
      detail: "The same input should produce the same result on every run, with no undocumented manual corrections. Repeatability is what makes rollback and disaster recovery believable." },
    { n: 24,
      title: "Store deployment scripts with the application code.",
      detail: "When scripts live beside the code they change with it and are reviewed together. A separate, untracked script directory drifts until it no longer matches the service." },
    { n: 25,
      title: "Automate routine environment setup.",
      detail: "Use configuration management or a template for the frequent, boring setup work. Manual setup creates snowflake environments that behave differently from each other." },
    { n: 26,
      title: "Use configuration management instead of undocumented manual changes.",
      detail: "On this host Salt owns configuration; a hand-edited file will be overwritten or forgotten. Put the change in a state so the desired state is reviewable and repeatable." },
    { n: 27,
      title: "Keep infrastructure changes reviewable.",
      detail: "Represent infrastructure as text in version control so a diff shows exactly what will change. A change you cannot review is a change you cannot safely roll back." },
    { n: 28,
      title: "Automate checks that people frequently forget.",
      detail: "Forgetting is a design problem, not a discipline problem. Turn the forgotten check into a pipeline step so the process enforces it." },
    { n: 29,
      title: "Make failed automation stop safely and report why.",
      detail: "Fail fast with a clear message rather than continuing in a half-configured state. Silent partial success is worse than an obvious failure because it hides the damage." },
    { n: 30,
      title: "Remove obsolete pipeline steps.",
      detail: "Old steps slow builds and can fail for reasons unrelated to the current code. Review the pipeline periodically and delete what no longer protects anything." },
    { n: 31,
      title: "Keep build and deployment instructions in version control.",
      detail: "Instructions in a wiki drift away from the code; instructions in the repository are reviewed with it. The README should describe the same commands the pipeline actually runs." },
    { n: 32,
      title: "Make the release process consistent across teams.",
      detail: "A common release shape makes it easier to help another team during an incident. Keep service-specific details in configuration, not in a different process for every team." },
    { n: 33,
      title: "Test automation itself after changing it.",
      detail: "A changed pipeline is itself a change to production behaviour. Run it against a safe target and confirm it still fails for the reasons you expect." },
    { n: 34,
      title: "Prefer small, automated changes over large manual releases.",
      detail: "Small changes limit the blast radius and make the cause of a failure obvious. Large manual releases compress many risks into one hard-to-debug event." },
    { n: 35,
      title: "Record deployment outcomes automatically.",
      detail: "A log of what was deployed, when and by whom lets you correlate incidents with changes. Without it, post-release debugging starts from guesswork." },
    { n: 36,
      title: "Make routine tasks self-service when safe.",
      detail: "If a task is frequent and low risk, give the people who need it a guarded way to do it themselves. Removing a ticket queue removes a delay and a context switch." },
    { n: 37,
      title: "Avoid automating a process before understanding it.",
      detail: "Automation faithfully reproduces a bad process and makes it harder to change. Run it manually once, write down the decisions, then encode those decisions." },
    { n: 38,
      title: "Replace fragile scripts with maintained, tested tools.",
      detail: "A script that only its author understands becomes a liability when that author is away. Prefer tools with tests, documentation and a clear owner." },
    { n: 39,
      title: "Alert the responsible team when automation fails.",
      detail: "A failed pipeline that nobody sees becomes a silent gap in delivery. Route the alert to the team that can fix it, with enough context to start." },
    { n: 40,
      title: "Review manual steps and decide which are worth automating.",
      detail: "Not every manual step deserves automation; rare, judgement-heavy steps may stay human. The review keeps automation focused on frequent, error-prone work." },

    { group: "Standards and developer experience", n: 41,
      title: "Provide a documented, recommended way to start a service.",
      detail: "A paved-path template with logging, health checks and deployment wired up removes dozens of small decisions. Developers then spend their attention on the service itself." },
    { n: 42,
      title: "Use sensible defaults for new projects.",
      detail: "Defaults encode the choices that are right most of the time: timeouts, loopback binding, no secrets in config. Safe defaults prevent the common mistake before anyone has to review it." },
    { n: 43,
      title: "Make approved tools easy to find and use.",
      detail: "A standard nobody can locate is not a standard. Publish a short, maintained list with one command or link for each approved tool." },
    { n: 44,
      title: "Offer reusable templates for common tasks.",
      detail: "Templates turn repeated setup into a single reviewed starting point. Keep them small and update them when the underlying platform changes." },
    { n: 45,
      title: "Keep setup instructions short and tested.",
      detail: "Long setup guides are skipped or followed incorrectly. Test the instructions on a clean machine and cut every step that is not required." },
    { n: 46,
      title: "Remove unnecessary approval steps.",
      detail: "Each approval adds waiting and a context switch without necessarily adding safety. Keep approvals where risk is real and replace the rest with automated checks." },
    { n: 47,
      title: "Explain why a standard exists, not just what it requires.",
      detail: "People follow a rule they understand and adapt it correctly when circumstances differ. Put the incident or risk that motivated the standard next to the rule." },
    { n: 48,
      title: "Make the secure option the convenient option.",
      detail: "If the secure path is harder, people will route around it under deadline pressure. Build the safe choice into the template so it is also the easiest one." },
    { n: 49,
      title: "Use consistent names for services and environments.",
      detail: "Consistent naming makes dashboards, alerts and runbooks predictable. When names differ between systems, operators waste time translating them during incidents." },
    { n: 50,
      title: "Publish examples of well-maintained internal projects.",
      detail: "A concrete example teaches more than an abstract standard. Point to a real service that shows the expected structure, tests and runbook." },
    { n: 51,
      title: "Provide clear paths for requesting exceptions.",
      detail: "Exceptions will happen; a hidden process pushes them into informal workarounds. Make the request short, explicit and recorded so the risk stays visible." },
    { n: 52,
      title: "Review standards when they repeatedly block useful work.",
      detail: "A standard that constantly slows safe work has outlived its purpose. Use the exceptions you receive as evidence for revising it." },
    { n: 53,
      title: "Keep onboarding materials current.",
      detail: "Stale onboarding guides cause new team members to ask the same questions and make the same mistakes. Assign an owner and check the guide after each platform change." },
    { n: 54,
      title: "Make common commands easy to discover.",
      detail: "Put the handful of commands people need every week in one place, with what each does. Discovery time is pure friction and grows with team size." },
    { n: 55,
      title: "Provide a simple way to ask for platform help.",
      detail: "A known channel with a clear expectation of response time prevents people from guessing or duplicating work. Publish it where the work happens, not in a separate portal." },
    { n: 56,
      title: "Tell teams when shared tools change.",
      detail: "A shared tool is a dependency for many teams; a silent change breaks them all at once. Announce the change, the impact and the rollback path before and after." },
    { n: 57,
      title: "Prefer paved paths over rigid one-size-fits-all rules.",
      detail: "A good default path with a documented alternative handles variety without chaos. Rigid rules force teams to break them silently when their needs differ." },
    { n: 58,
      title: "Let teams choose alternatives when requirements justify them.",
      detail: "Allow a different tool when the team can state the requirement and the risk. The stated requirement then becomes useful evidence for improving the default path." },
    { n: 59,
      title: "Measure developer friction, not just tool adoption.",
      detail: "High adoption can mean people were required to use a tool, not that it helped. Track time to first working service or steps per release to see the real effect." },
    { n: 60,
      title: "Fix confusing workflows before adding more documentation.",
      detail: "Extra documentation around a confusing workflow describes the confusion rather than removing it. Simplify the flow first, then document the shorter version." },

    { group: "Feedback and reliability", n: 61,
      title: "Monitor services in ways that reflect user experience.",
      detail: "A process can be up while requests fail or time out. Measure what a user sees, such as success rate and latency, alongside host-level health." },
    { n: 62,
      title: "Make important service health visible to the team.",
      detail: "A dashboard nobody looks at does not improve reliability. Put the few signals that drive decisions somewhere the team sees them during normal work." },
    { n: 63,
      title: "Route alerts to people able to act on them.",
      detail: "An alert sent to a generic channel waits for someone to notice and find the owner. Send it to the team that can change the service, with a clear first action." },
    { n: 64,
      title: "Remove alerts that are noisy or unactionable.",
      detail: "Repeated alerts without a response teach people to ignore the channel. Each alert should correspond to a decision someone can make today." },
    { n: 65,
      title: "Review incidents to identify system improvements.",
      detail: "The useful output of an incident is a change that makes the same failure less likely or easier to see. End the review with a small number of owned actions." },
    { n: 66,
      title: "Share incident findings with affected teams.",
      detail: "Other services often share the same dependency or pattern. Publishing the finding lets them check their own systems before they fail the same way." },
    { n: 67,
      title: "Track recurring failures until their causes are addressed.",
      detail: "A repeated alert is evidence that the last fix treated a symptom. Keep it on a visible list until the underlying cause is removed or explicitly accepted." },
    { n: 68,
      title: "Test recovery procedures before an emergency.",
      detail: "A restore step that has never been run is a hypothesis, not a plan. Practise it on a safe copy so the real incident is execution, not discovery." },
    { n: 69,
      title: "Make rollback or recovery options clear.",
      detail: "During an incident nobody wants to invent a recovery path. Write the rollback command and its expected effect next to the release procedure." },
    { n: 70,
      title: "Define what “healthy” means for each service.",
      detail: "Without a definition, 'it looks fine' means different things to different people. Pick a few measurable signals and record the threshold that counts as healthy." },
    { n: 71,
      title: "Use customer reports as operational feedback.",
      detail: "Users often notice degradation before thresholds do. Treat their reports as monitoring input and check whether your signals should have caught the same problem." },
    { n: 72,
      title: "Add monitoring when a failure reveals a visibility gap.",
      detail: "If an incident was hard to diagnose, the missing observation is itself a defect. Add the signal as part of the fix so the next diagnosis is faster." },
    { n: 73,
      title: "Check whether alerts arrive quickly enough to be useful.",
      detail: "An alert that fires after users have already complained did not protect them. Compare alert time with user impact and adjust the threshold or the detection path." },
    { n: 74,
      title: "Keep operational dashboards focused on decisions.",
      detail: "A dashboard with every metric hides the ones that matter. Keep the display to signals that would cause someone to act, and link to detail for investigation." },
    { n: 75,
      title: "Include reliability checks in release planning.",
      detail: "Add rollback, monitoring and recovery to the definition of done for a release. A feature that cannot be safely reverted is not ready." },
    { n: 76,
      title: "Make it easy to report a production issue.",
      detail: "A hard reporting path means problems are discovered late and with less context. Publish one clear channel and ask for the minimal useful details." },
    { n: 77,
      title: "Record significant changes so teams can correlate them with incidents.",
      detail: "Deployments, config edits and schema changes are the usual suspects after a regression. A change log turns 'what changed?' from a guessing game into a lookup." },
    { n: 78,
      title: "Review service performance after major releases.",
      detail: "A release can pass tests and still make the service slower or noisier. Check the key signals after the rollout, not only before it." },
    { n: 79,
      title: "Keep runbooks concise and usable under pressure.",
      detail: "A long runbook is hard to follow during an incident. Put the first diagnostic steps and the safe recovery action at the top, with detail below." },
    { n: 80,
      title: "Improve systems based on real incident evidence.",
      detail: "Prioritise the failure that actually happened over hypothetical risks. Evidence makes the improvement easier to justify and more likely to address the real problem." },

    { group: "Learning and improvement", n: 81,
      title: "Run small experiments before committing to a large process change.",
      detail: "A small trial shows the local friction and unintended effects before you roll the change out everywhere. Keep it short and define what you will observe." },
    { n: 82,
      title: "Write down what an experiment is intended to teach.",
      detail: "Without a written question, any outcome can be claimed as success. State the hypothesis and the measure before you start so the result is honest." },
    { n: 83,
      title: "Review whether changes improved delivery or reliability.",
      detail: "A process change is not an improvement just because it was adopted. Compare the measure you recorded before with the one after, and keep or revert accordingly." },
    { n: 84,
      title: "Share failures as learning, while protecting people from blame.",
      detail: "The facts of a failure are valuable; personal blame drives them underground. Publish the sequence and the safeguard that was missing, not names or punishment." },
    { n: 85,
      title: "Make time to pay down recurring operational friction.",
      detail: "Small annoyances that cost minutes each day add up to a large tax. Reserve regular time to remove the top one or two, and record what you removed." },
    { n: 86,
      title: "Turn repeated troubleshooting into a documented fix.",
      detail: "If you have solved the same problem three times, write the steps once. The note saves the next person time and gives you a candidate for automation." },
    { n: 87,
      title: "Review processes after significant changes in team or system needs.",
      detail: "A process designed for three people may fail at thirty, and a service added last year may change the on-call load. Revisit the assumptions when the context changes." },
    { n: 88,
      title: "Ask users of internal tools what is missing.",
      detail: "Tool owners see features; users see the steps that still require a workaround. Ask what they had to do outside the tool and treat that as the backlog." },
    { n: 89,
      title: "Test new tools with a limited, representative use case.",
      detail: "A pilot with a typical workload reveals integration and learning costs that a demo hides. Choose one real team or service, and agree in advance how you will judge it." },
    { n: 90,
      title: "Retire tools that no longer provide enough value.",
      detail: "Unused tools still need patches, access reviews and explanations. When a tool stops earning its keep, migrate its last users and remove it deliberately." },
    { n: 91,
      title: "Compare expected outcomes with actual outcomes.",
      detail: "Plans often assume a smoother path than reality. Writing the expectation down makes the gap visible and turns it into a useful lesson." },
    { n: 92,
      title: "Keep lessons from incidents accessible to future teams.",
      detail: "A lesson in a chat log disappears when people leave or scroll away. Store it with the service or in a maintained index so new owners can find it." },
    { n: 93,
      title: "Reward useful improvements, not only visible launches.",
      detail: "If only launches are celebrated, reliability work looks optional. Recognise the person who removed an alert, shortened a release or fixed a recurring fault." },
    { n: 94,
      title: "Revisit assumptions when evidence changes.",
      detail: "A decision can be correct for old data and wrong today. When monitoring or incidents contradict the assumption, re-open the decision rather than defending it." },
    { n: 95,
      title: "Make improvement work part of normal planning.",
      detail: "Improvement that depends on spare time will not happen during a busy quarter. Put a small, explicit allocation in every planning cycle." },
    { n: 96,
      title: "Track whether fixes prevent the same issue from recurring.",
      detail: "A closed ticket is not proof that the problem is gone. Check the same signal after a few weeks and record whether the fix held." },
    { n: 97,
      title: "Share successful practices without requiring every team to copy them.",
      detail: "A practice that worked in one context is a useful option, not a universal rule. Describe the conditions where it helped so others can judge the fit." },
    { n: 98,
      title: "Improve one bottleneck at a time.",
      detail: "Changing several things at once hides which change helped and creates new risks. Find the current constraint, fix it, then measure before moving to the next." },
    { n: 99,
      title: "Check whether a process change made work easier for its users.",
      detail: "The people who designed a process are often the last to feel its friction. Ask the users directly and use their answer as the success measure." },
    { n: 100,
      title: "Treat DevOps as an ongoing way of working, not a finished project.",
      detail: "There is no final state where improvement stops being needed. Systems, people and risks keep changing, so the review loop itself is the durable practice." }
];

HINTS.devopsChecklist = DEVOPS_CHECKLIST;

// Opens as an untitled document; the extension never writes it to disk.
// Every section is bundled text: no fetch, no model call, no cluster read.
function hintsDocumentText() {
    const lines = [
        '# ' + HINTS_LABEL,
        '',
        'This is a static reference sheet produced by the local AI Chat Assistant.',
        'It is not model output, not cluster state, and contains no credentials.',
        'The extension does not contact these sources at runtime. These are original',
        'distilled study notes from public questions and docs, not copied answers.',
        'Verify any host action against local evidence.',
        ''
    ];
    for (const section of HINT_SECTIONS) {
        lines.push('## ' + section.title, '');
        let group = '';
        for (const item of (HINTS[section.key] || [])) {
            if (typeof item === 'string') {
                lines.push('- ' + item);
                continue;
            }
            if (item.group && item.group !== group) {
                group = item.group;
                lines.push('### ' + group, '');
            }
            lines.push('**' + item.n + '. ' + item.title + '**', '', item.detail, '');
        }
        lines.push('');
    }
    lines.push('## Kubernetes state reminder', '');
    lines.push('- Namespace: pulumi-demo; deployment: demo-web (2 replicas).');
    lines.push('- Stack: organization/k8s-pulumi/dev; project: ~/k8s-pulumi.');
    lines.push('- Edit index.ts → npm run build → pulumi preview → pulumi up → rollout restart → verify.');
    lines.push('- subPath mounts do not refresh after ConfigMap updates.');
    lines.push('');
    lines.push('## Public references consulted (not fetched by the extension)', '');
    for (const source of HINT_SOURCES) {
        lines.push('- ' + source);
    }
    lines.push('');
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
    DEVOPS_CHECKLIST,
    KNOWLEDGE,
    createSampleSnapshot,
    offlineReply,
    developerExplain,
    hintsDocumentText,
    chatDocumentText
};
