# Optional local model adapter (loopback Ollama only)

The AI Chat Assistant is offline by default. If you already have the local
Ollama model installed, you can opt in to chatting with it. The extension never
downloads a model, never reads a token, and never contacts a non-loopback host.
It uses the same loopback endpoint and model as
`~/ai-notes/ask-ollama-pillars.py` (`http://127.0.0.1:11434/api/generate`).

## Contract

- Transport: plain `http:` (no TLS, no credentials) to a loopback host.
- Allowed hosts: `127.0.0.1`, `localhost`, `::1`. Any other host is rejected.
- Allowed port: unprivileged integer `1024`–`65535` (default `11434`).
- Model: `aiChat.adapter.model`, default
  `hf.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF:Q4_K_M` (0.49 GB). The chat header
  **Model** picker also offers the installed
  `hf.co/Qwen/Qwen2.5-3B-Instruct-GGUF:Q4_K_M` (2.1 GB), which succeeded in
  607 s with `num_ctx:64, num_predict:2` under heavy host load; it is slower
  and uses much more memory, so 0.5B stays the default. Any configured model
  must still be listed by `/api/tags`; no download is ever attempted.
- Pre-flight: `GET /api/tags` must list the selected model. If it does not,
  the request fails closed with `local model is not installed; no download was
  attempted`.
- Chat: `POST /api/generate` with `stream: false`, `temperature: 0`,
  `num_predict: 48`, `num_ctx: 512`, `keep_alive: '30m'`, and a prompt shorter
  than 8 KiB. The keep-alive keeps the already-installed model resident so
  follow-up replies avoid a cold load.
- Detailed Explain: `sendExplain()` sends the Explain button's input (up to
  4000 characters) with a detailed step-by-step tutor prompt, `num_ctx: 1024`
  and a per-model `num_predict`: 160 for 0.5B, 48 for 3B, 96 fallback;
  `aiChat.adapter.explainTokens` (default `0` = automatic) overrides it within
  32–384. A live 3B Explain of 48 tokens took 727 s on this host under load,
  so the 3B budget stays small to fit the 900 s bound; truncated replies enable
  **Continue this paragraph** to extend the explanation. The reply is labelled
  `LOCAL MODEL — detailed explanation (<model>)`; on failure the extension
  falls back to labelled offline developer notes.
- Code continuation: `sendCodeContinue()` takes the user's free-form comment
  or request (any programming language/comment style), applies `/api/tags`
  pre-flight, and sends a bounded code prompt (`num_ctx: 512`, input up to
  2400 characters, same per-model/override token budget, `temperature: 0`,
  `keep_alive: 30m`). The reply is labelled
  `LOCAL MODEL — code continuation (<model>)`; failures fall back to a labelled
  offline code scaffold. The prompt tells the model not to invent real
  credentials and to use placeholders for connection examples.
- Readiness: `getModelStatus()` performs two short (≤15 s) loopback GETs to
  `/api/tags` and `/api/ps` and reports `reachable`, `installed`, `resident`,
  `expiresAt`, `sizeBytes` and `checkedAt`. It never loads or downloads a model.
  A **Warm model** button calls `warmModel()` with the same cancel token used
  by chat requests.
- Failure descriptions: `describeFailure()` maps timeouts to short actionable
  reasons (900 s `answer generation` cold-load/generation timeout vs 15 s
  readiness-check timeout), HTTP errors to `local Ollama returned HTTP <code>`,
  and cancellation to `cancelled by user`. Unknown low-level error text is never
  echoed (it could contain host paths or credentials); it becomes a generic
  loopback failure reason. The extension appends the last known status hint to
  fallback answers and keeps a sanitized `lastModelError` for diagnostics.
- Diagnostics: `diagnosticsSnapshot()` / `showDiagnostics()` report settings,
  readiness, sanitized last error, last latency, feature flags and local
  history counts — no credentials or host paths. Available from the webview
  **Diagnostics** button or `aiChat.diagnostics` command.
- Code message UX: fenced blocks show a language label and a shell
  `review / dry-run first` badge; assistant replies have a display-only
  **Wrap as code block** toggle.
- Latency & timeout hint: the extension keeps in-memory `modelLatency` per
  model (`ms`, `at`, `outcome`) from the last successful or failed request and
  includes it in the `modelStatus` message. On a non-default model timeout,
  `maybeTimeoutHint()` posts a labelled notice with a `useFastModel` action
  that calls `setAdapterModel(DEFAULT_MODEL)` — writing
  `aiChat.adapter.model` only, never enabling the adapter or downloading.
- Prompt presets: `presets.js` holds 6 local placeholder-only templates. The
  webview renders them as buttons that fill the composer without sending.
- Offline verification: `./run-tests.sh` runs `node --test` against local
  loopback HTTP mocks (no npm, no external host); `./verify-vsix.sh` checks
  checksum (`sha256sum -c`), `extension.vsixmanifest` version, the packaged
  allow-list, and byte-for-byte equality with the installed copy.
- Secret guard: `secret-guard.js` scans user input locally for likely
  credentials before any request (private keys, GitHub/Slack/AWS/JWT/API/Bearer
  tokens, credential assignments). It returns only category labels, never
  matched values. Webview requires an explicit **Send anyway** override, and
  the extension repeats the check before sending.
- Timeout: 900000 ms. Maximum response body: 256 KiB. Answer truncated to
  4000 characters.
- Cancellation: each user-triggered model request gets a cancel token from
  `createCancelToken()`. **Cancel request** in the progress bar destroys the
  active loopback HTTP socket and marks the token aborted, so `/api/tags` or
  `/api/generate` errors resolve as `local model request cancelled` and the
  extension adds no fallback or partial reply (`LOCAL MODEL — cancelled`).
  Only one model request is active at a time; switching, clearing or deleting a
  chat, changing the model, disabling the adapter or closing the panel also
  aborts the active request so stale results cannot land in another chat.
- No authorization header is sent. No file, environment variable, credential,
  Pulumi state or cluster state is read.
- A reply is wrapped as `ai-chat-reply/v1` with `source: local-ollama` and a
  `LOCAL MODEL — <model>` label. Any malformed or non-200 response falls back
  to a labelled offline answer with the error shown in the chat.
- When Ollama reports `done_reason: length` (the answer stopped at
  `num_predict`), the reply carries `truncated: true` and the returned `context`
  token list. The extension then offers **Continue this paragraph**:
  `continueChat()` replays that context with a tail-seeded
  `continue this paragraph please :` prompt so the same installed model carries
  on. `detectRepetition()` rejects whole-answer repeats, numbered loops
  where only the marker changes, and repeated lines inside one continuation; a
  rejected continuation adds no text and retires the bar. The extension caps a
  chain at 5 Continue steps and a new question resets the counter. A completed
  answer has `truncated: false` and no Continue
  control. The continuation is bound to the most recent reply only **and to the
  active chat**, and is discarded on a new question, chat switch, chat delete,
  New chat, Cancel, Clear, model toggle or panel close. A failed continuation
  falls back to a `LOCAL MODEL FALLBACK` label, never a successful model reply.
 - The extension persists the user turn and the final assistant turn to local
   `globalState`, then posts the reply with `persisted: true` so the webview does
   not add a duplicate bubble. Transient notices (waiting, warm-up, hints) are
   not stored.

## Chat history (local only)

History uses `ExtensionContext.globalState` under `aiChat.history.v1` with schema
`ai-chat-history/v1`. It is not a file, workspace edit, network request or token
read. The stored shape is:

```json
{
  "schema": "ai-chat-history/v1",
  "activeId": "chat-...",
  "chats": [
    {
      "id": "chat-...",
      "title": "binary search",
      "createdAt": "2026-11-25T...Z",
      "updatedAt": "2026-11-25T...Z",
      "is_slide": false,
      "locked": false,
      "messages": [
        { "role": "user", "text": "...", "label": "", "hints": [], "at": "..." },
        { "role": "assistant", "text": "...", "label": "OFFLINE SAMPLE — not a live model", "hints": [], "at": "..." }
      ]
    }
  ]
}
```

Limits: 30 chats, 100 messages per chat, 4,000 characters per message and 8
hints per message. Unknown roles, empty text and stale `activeId` values are
dropped or repaired on load. The sidebar's trash icon posts `deleteChat`; New
chat posts `newChat`; clicking a chat posts `selectChat`. Every action rewrites
local `globalState` and posts a `history` message back to the webview, which
renders titles and text with HTML escaping.

## Search, rename and Markdown export

The webview keeps the most recent `history` snapshot in `currentHistory` and the
query in `historySearch`. `matchesSearch()` checks the title, message text and
message label with case-insensitive `includes`; `renderHistory()` filters that
in-memory array and reports `shown.length + ' of ' + chats.length + ' chats'`.
`highlightTitle()` escapes each slice before wrapping the match in `<mark>`, so a
stored title containing HTML cannot inject markup. `Esc` while the search input
is focused empties it and re-renders from the same snapshot.

The pencil button posts `renameChat` with the chat id and the edited title. The
extension's `renameChat()` finds the chat, trims `asText(title, 80)`, rejects an
empty value or unknown id, changes only `title`, then calls `saveHistory()` and
`postHistory()`. No message, timestamp cap or slide flag is touched.

The **MD** button posts `exportChat` with the chat id. `exportChat()` calls
`chatDocumentText()` in `chat-data.js`, a pure function that renders a labelled
Markdown copy from the local snapshot: heading, disclaimer, title, timestamps,
message count, optional slide note, numbered turns with labels and hints, and a
closing label. It then calls `vscode.workspace.openTextDocument()` with
`language: 'markdown'` and `showTextDocument(..., ViewColumn.Beside)`. An unknown
id falls back to the active chat. There is no workspace edit, save or `fs` call,
and the posted notice carries the same `CHAT_EXPORT_LABEL`. No manifest command
or setting was added.

## Conversation lock (`locked`)

`locked` is a strict boolean on each chat record, stored in the same
`globalState` history and normalized to `false` on load, exactly like
`is_slide`. New chats start unlocked. The per-chat lock button and the composer
**Lock chat** button both post `toggleLock` with a chat id; `setLock` accepts an
explicit boolean. Both call `setLocked()`, which changes only `locked`, calls
`cancelContinue()` when locking, then `saveHistory()` and `postHistory()`.

In the webview, `applyLockState()` reads the active chat and disables `#prompt`,
`#send`, `#explain`, `#clear`, `#continue`, `#cancelContinue` and all topic chips,
shows `#lockedBar` with an **Unlock conversation** button, and flips the composer
button label. The send, explain and topic click handlers also check
`activeLocked` before posting, so a disabled control cannot be fired
programmatically from inside the webview.

The extension enforces the same contract: `answerMessage()`, `topicMessage()`,
`explainMessage()`, `continueAnswer()` and `clearChat()` return without changing
history when the active chat is locked, and `postLockedNotice()` posts a notice
labelled `CONVERSATION LOCKED — read only`. Search, rename, Markdown export,
slide mode and Get Hints stay available on a locked chat. No setting, file,
network, token or credential access is involved.

## Slide flag (`is_slide`)

`is_slide` is a strict boolean on each chat record; missing or non-boolean values
are normalized to `false` on load and on every write. It is not a second history
and never changes the stored messages. **Make slide** posts `makeSlide` for the
active chat; the history toggle visible only while `is_slide === true` posts
`toggleSlide` with that chat id, and `setSlide` accepts an explicit boolean
value. All three paths call `saveHistory()` and `postHistory()`, so the slide
state survives reload and the webview re-renders from the same local snapshot.
The webview then adds `body.slides-open`, which slides a left-hand deck in from
the edge (`#slideDeck`, off-canvas via `translateX(-105%)`). The chat stays in
place on the right; each message is one slide. `#slideOverview` renders a
numbered button per slide (with a short snippet) from the same local
`slideMessages` array; `renderOverview()` builds it and `updateOverview()` marks
the current button; the tiles have a 56px minimum height and 12px text. Clicking
a button calls `hideSlideHint()` then `showSlide(index)`. The presentation CSS
uses 18px slide text with 1.75 line height, a 16px speaker line, a 13px label
with a divider, 8px spacing between hint items, a 6px foreground left border and
an 78ch line-length bound; none of it depends on colour alone. `#slideProgress`
is a `role="progressbar"` strip whose fill and `aria-valuenow/min/max` are
recomputed from `slideIndex` and `slideMessages.length` by
`updateSlideProgress()`, called from both paths of `showSlide()`. A populated
deck uses a 1-based `[1, total]` range; an empty deck uses the valid `[0, 0]`
range with value `0`, so `aria-valuenow` is never below `aria-valuemin`. Easy read
overrides keep black-on-white text, a black left border and a black fill. A
`keydown` listener on the document maps `ArrowRight` /
`ArrowLeft` to next / previous, `Home` / `End` to first / last, and `Escape` to
`toggleSlide` with the active chat id; it ignores events from `TEXTAREA` and
`INPUT` so arrow keys still move the composer caret. Each navigation key calls
`hideSlideHint()` before `showSlide()`, so `#slideHint` gains the `hidden` class
(`display:none`) once the reader uses the controls. **Previous / Next** and the
overview buttons do the same. `renderSlideState()` calls `resetSlideHint()` on
the closed-to-open transition, so the line returns the next time a deck is
opened. This is CSS-only in the webview: the keys, `showSlide()`, `is_slide`
history and the extension routes are unchanged. **Close** also posts
`toggleSlide` to slide the deck away.
`panel.onDidDispose`
calls `closeSlideDecks()`, which clears every `is_slide` flag and saves local
history, so closing the AI Chat Assistant closes the slides with it and no deck
reappears on reopen. No file, network, command, token or credential access is
involved.

## Readability / Easy read

Webview text uses `var(--vscode-foreground, #e6edf7)` for all body text, labels,
code and badges, with a minimum 14px font, 1.6 line height, and borders, bold
or italics instead of colour alone to show state. Every fixed `font-size`
declaration in the webview stylesheet is now at least 14px — including badges,
topic chips, message labels, icon buttons, history stamps, slide hint and
overview tiles — and the harness guards that rule so a future polish pass cannot
silently reintroduce 10–13px text. The former cyan/green/amber/red
accents are gone. The composer textarea is explicitly 16px with `min-height:
110px`, history titles are 14px with `white-space:normal` so long names wrap in
the 270px sidebar, and `#currentTitle` repeats the active chat title above the
messages at 19px. **Easy read** adds `body.easy-read`: black on white, 16px body
text (including notes, badges and message labels), 16px buttons, an 18px
composer, 16px history titles, a 22px current title, 1.75 line
height and 2px borders. The header button posts `easyRead` with an
explicit boolean; the extension stores it under `aiChat.easyRead.v1` in the same
local `globalState` and applies it on the next panel render. It is off by
default, never writes a VS Code setting, and does not touch the model adapter.

## Text style and Explain

The webview supports a deliberately small subset of Markdown: `**bold**`,
`` `inline code` `` and triple-backtick code blocks. It HTML-escapes every value
before converting those markers, so pasted code or errors cannot inject tags.
The **Explain** button posts `explain` with the pasted text (or with an existing
assistant message containing code/error markers). The extension answers from
`developerExplain()` in `chat-data.js`: a deterministic, labelled
`OFFLINE DEVELOPER EXPLANATION — labelled sample, not model output`. It is always
offline, even when the optional model toggle is active, and is persisted to the
same local chat history. No token, credential, command or network access is
involved.

## Bundled hint sheet

`hintsDocumentText()` in `chat-data.js` produces static Markdown;
`aiChat.getHints` opens it as an untitled document with no workspace edit, save
or `fs` call. It is labelled `SAMPLE HINTS — offline reference, not model output`
and is not cluster evidence. The sections cover algorithms, Kubernetes/k3s
triage, ConfigMap delivery, Pulumi, Python loopback I/O, shell/systemd, Salt,
frameworks, algorithm pitfalls, study method, and a 100-item DevOps practice
checklist. The checklist keeps the owner's numbering and titles verbatim;
`DEVOPS_CHECKLIST` stores each item as `{ group, n, title, detail }`, and
`hintsDocumentText()` renders the five group headings plus a bold title and a
full explanation for every number. It is advice only: no item executes a
command or changes the host. Notes are original study summaries distilled from
public docs and Q&A; `HINT_SOURCES` credits the specific Stack Overflow
questions consulted. Nothing is fetched at runtime: no web view, network call,
token read or credential read is involved.

## Enabling

Two equivalent, explicit opt-ins:

1. Click **Use installed model** in the chat header. This updates only
   `aiChat.adapter.enabled` at the VS Code global target, posts a labelled
   notice in the chat, and starts a background warm-up call. A `LOCAL MODEL —
   ready` notice appears when the model is loaded. Click **Use offline
   answers** to reverse it.
2. Set the JSON below in VS Code settings.

```json
{
  "aiChat.adapter.enabled": true,
  "aiChat.adapter.host": "127.0.0.1",
  "aiChat.adapter.port": 11434
}
```

Keep Ollama bound to loopback only. Do not expose port 11434 to the LAN or the
internet. Do not put tokens in prompts; the webview renders model text directly
and the chat is not a secret store.

`aiChat.autoConfig.features.localModel` only shows or hides the **Use installed
model** toggle. Auto config never sets `aiChat.adapter.enabled`; enabling the
adapter still requires one of the two explicit opt-ins above.

## Important limitations

- The default 0.5B model cold-loaded in ~66 s on this host. Enabling the model
  warms it in the background and each request sets `keep_alive: '30m'`. The
  webview shows a transient `LOCAL MODEL — loading` progress bar (with a
  20-minute watchdog) rather than a chat bubble while it waits. If the request
  fails, the extension falls back to an answer labelled
  `LOCAL MODEL FALLBACK — offline answer (adapter unavailable: …)`; nothing is
  installed or changed. Selecting the 3B model via the header picker
  (`aiChat.adapter.model`) is possible; it succeeded in 607 s cold on this
  host with minimal parameters, but long detailed answers can take many
  minutes under load.
- Model text is unverified. Treat it as a hint, not as evidence of live
  Kubernetes state. The context panel is always the bundled labelled sample.
- The installed model call is local inference. No telemetry is added by this
  extension.
