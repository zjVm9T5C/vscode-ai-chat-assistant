# Changelog

## 0.1.29

- Documentation-only release: README command table now lists all 12 canonical
  `aiChat.*` commands with exact titles (plus `aichat.*` aliases), and the
  Context Capsule section reflects 0.1.26–0.1.28 behaviour (locked-chat import,
  provenance note, local preview with invalid-checksum warning,
  rejected/cancelled import recovery, active-editor import). No extension code
  changed.

## 0.1.28

- Added `AI Chat: Import AI Chat Capsule from Active Editor` (plus lowercase
  alias): imports checksummed `ai-chat-capsule/v1` JSON from the current editor
  selection, or the whole document if nothing is selected. Uses the same
  checksum, size cap, secret guard, explicit consent and new-chat import flow;
  never writes to the editor or downloads anything.

## 0.1.27

- **Capsule import polish:** canceling the VS Code import confirmation or file
  picker now posts a clear cancelled notice (prevents a stale webview pending
  state); **Choose file…** keeps the import box/pasted JSON recoverable on
  cancel/failure; preview marks missing/invalid checksums and notes raw-count
  capping; README clarifies the locked-chat paste shortcut.

## 0.1.26

- **Capsule import UX fixes:** local pre-import preview (title, message/role
  counts, checksum prefix — no message text shown; credential-like titles
  masked); imported chats remember their verified checksum and show a
  provenance note ("stored chat text, not live host evidence"); rejected
  imports keep the pasted JSON in the import box so it can be corrected;
  locked-chat bar now explains that capsule import still creates a new chat
  via **Import JSON**; capsule save dialog uses an absolute default path.

## 0.1.25

- **Import capsule JSON directly in chat:** pasting `ai-chat-capsule/v1` JSON
  into the composer and clicking **Send** (or clicking **Import JSON** in the
  chat history header) opens a local import box pre-filled with the JSON —
  nothing is sent to the model. **Import into chat** verifies the SHA-256
  checksum and secret guard, asks for explicit confirmation, then adds the
  imported chat as a new conversation and displays its messages in the chat
  view. **Choose file…** still imports a saved capsule file. No existing chat
  is overwritten.

## 0.1.24

- **Context Capsule (checksummed single-chat export/import):** each chat in the
  history list now has a `⇩` button to export a `ai-chat-capsule/v1` JSON file
  via VS Code's Save dialog; the header **Import** button imports a capsule via
  the Open dialog with an explicit modal confirmation. Capsules carry a SHA-256
  checksum over their canonical payload plus the chat's Markdown text, are
  capped at 512 KiB, and are blocked by the existing secret guard on both export
  and import (label-only warnings; no redaction helper added to
  `secret-guard.js`). Imports always create a new chat; existing history is
  never overwritten. No network, file discovery, model calls or credential
  reads.

## 0.1.23

- **Shell Block Risk Inspector (no new buttons):** shell code fences now include
  a static, read-only risk analysis with severity chips (`HIGH`/`MEDIUM`) and a
  short read-only checklist. Detects destructive deletes, manual `nftables`
  reload / `clamd` restart / GRUB password / SSH-fragment edits (host rules),
  remote code piped to shell, `/etc` writes, disk operations, `sudo`, cluster
  mutations and global git identity changes. Display-only; never runs commands
  or changes history. No "Explain more" button was added.

## 0.1.22

- **AI reminder on send:** the composer now displays a visible `AI reminder`
  status banner that updates when Send, Explain, or Continue code is clicked —
  stating whether the request goes to the selected local loopback model or uses
  the labelled offline answer, and reminding not to include secrets/credentials.
  The banner also refreshes when the model toggle changes and is covered by
  webview tests.

## 0.1.21

- **Fix:** `Enable installed model` no longer throws a `config is not defined`
  ReferenceError when posting the enable confirmation notice (regression test
  added). Verified end-to-end against a loopback Express-style mock Ollama API
  (tags/ps/generate, warm, chat, explain, code continue, cancel, secret guard,
  diagnostics, editor insert) with no real model load/download.

## 0.1.20

- **Code message UX:** fenced code blocks now render a language label
  (`php`, `bash`, `text`, …) and a `SHELL — review / dry-run first (never
  auto-run)` badge for shell snippets (tagged or heuristic `$ `/`sudo `/host
  command prefixes). Assistant messages get a display-only **Wrap as code
  block** / **Show formatted reply** toggle (does not change history or model
  input).
- **Config / diagnostics:** added a **Diagnostics** button and
  `AI Chat: Show AI Chat Diagnostics` command (`aiChat.diagnostics` /
  `aichat.diagnostics`) showing loopback readiness, sanitized last error, last
  latency, effective settings/timeouts, feature flags and local history counts
  — never credentials. `describeFailure()` no longer echoes arbitrary raw
  error text, so failure reasons cannot leak host paths or secrets. Added
  keybindings for the three editor selection commands (`Ctrl+Alt+Shift+A/E/C`)
  and expanded Settings help for `explainTokens` and `adapter.model`.

## 0.1.19

- **Last latency & faster-model hint:** records the last request duration and
  outcome (`ok`, `timeout`, `failed`) per model in memory and shows it in the
  header status line (e.g. `last reply 66.0s (ok)`). When a non-default model
  times out, a labelled notice offers a **Use 0.5B instead** button that writes
  only `aiChat.adapter.model` (never enables the adapter or downloads).
- **Local prompt presets:** added `presets.js` with 6 placeholder-only examples
  (PHP DB with `DB_HOST/DB_USER/DB_PASS`, PHP explain, Python file read,
  Bash read-only, SQL parameterized, JS `node:test` unit test). Clicking a
  preset only fills the composer; it never sends a request or enables the model.
- **Committed offline test suite & VSIX verification:** added `node --test`
  tests under `test/` for `adapter.js`, `code-detect.js`, `secret-guard.js`,
  `presets.js`, offline chat data/auto-config, generated webview CSP/script
  escaping, and extension behaviour (history normalization, secret guard +
  override, cancel, readiness/latency, timeout hint, explicit editor actions).
  Added `./run-tests.sh`, `./verify-vsix.sh` (checksum, manifest version,
  allow-list and installed-copy comparison) and `SHA256SUMS`.

## 0.1.18

- **Model readiness & clearer failures:** added `/api/tags` + `/api/ps` status
  line in the chat header (`resident`, `installed, not loaded`, `unreachable`,
  with UTC check time), a **Warm model** button (cancelable, loopback-only, no
  download), and concise failure reasons distinguishing 900 s answer
  generation/load timeouts, 15 s readiness-check timeouts and HTTP errors.
  Status refreshes on panel open, model toggle/selection, warm-up, and after
  model requests; cached status is included as a hint on fallback answers.
- **Editor insertion actions (explicit click only):** assistant messages now
  have **Insert at cursor** and **Replace selection** buttons (bounded text,
  VS Code edit API only; never automatic, never direct file I/O).
- **Secret input guard:** added `secret-guard.js` with local regex checks for
  private keys, GitHub/Slack/AWS/JWT/API/Bearer tokens and credential
  assignments. On detection, nothing is sent; the webview shows a
  `Send anyway` / `Cancel` choice, and the extension enforces the same check
  independently. Only category labels are shown — never the matched value.

## 0.1.17

- Added two more editor right-click selection actions: **Explain selection in
  Chat AI Assistant** and **Continue code selection in Chat AI Assistant**
  (alongside **Ask in Chat AI Assistant**). They pre-fill the composer and run
  the matching mode on the selected text.
- Added **Cancel request** to the in-flight model progress bar. It destroys the
  active loopback HTTP request immediately, shows elapsed time, disables other
  model buttons while busy, and posts a labelled `LOCAL MODEL — cancelled`
  notice without adding a fallback or partial reply. Switching/deleting/clearing
  chats or disabling the model also aborts an active request.
- Added a **Copy code** button on assistant messages containing a fenced code
  block; copies the first code block to the clipboard only (no file edits).

## 0.1.16

- Added editor context-menu command **Ask in Chat AI Assistant** (right-click
  selected code/text in a file). It opens AI Chat Assistant and pre-fills the
  composer with the selected text so you can Send / Explain / Continue code.

## 0.1.15

- Updated **Continue this paragraph**: when a model reply is truncated, Continue
  now quotes the previous AI reply and posts a new assistant response (instead of
  silently appending), so the continued answer is clearly tied to the prior reply.

## 0.1.14

- Made code continuation lighter (smaller prompt, `num_ctx` 512) to reduce local
  model timeout risk on this CPU-only host.

## 0.1.13

- Added **Continue code** button/command. Type a comment in any programming
  language (for example `// php code echo hello word with reverse engnier` or
  `# php code function connect to database`) and press **Continue code**.
- When the installed loopback model is enabled, the comment is sent as bounded
  model input (`/api/tags` pre-flight, no download, loopback-only) and the
  answer is labelled `LOCAL MODEL — code continuation (<model>)`.
- When the model is disabled or unavailable, the extension returns a labelled
  offline code scaffold (no model claim). Prompts instruct the model not to
  invent real credentials and to use placeholders for DB examples.
- Supports every programming language/comment style by free-form input; common
  styles (`#`, `//`, `--`, `/* */`, `<!-- -->`, etc.) are detected.

## 0.1.12

- Made the detailed Explain token budget automatic per model after a live 3B
  `sendExplain` test took 727 s for 48 tokens on this CPU-only host:
  160 tokens for 0.5B, 48 for 3B (fallback 96 for any other installed model).
  `aiChat.adapter.explainTokens` now defaults to `0` (automatic) and can be
  set to 32–384 to override.
- Truncated detailed explanations now enable **Continue this paragraph**, so a
  long 3B explanation can be extended step by step without timing out.

## 0.1.11

- Added a **Model** picker in the chat header with both installed loopback
  models: `Qwen2.5 0.5B — fast (default)` and
  `Qwen2.5 3B — detailed, slower`. Selecting a model writes
  `aiChat.adapter.model` only; it never enables the adapter or downloads.
  Fixed `extension.js` to pass the selected model to warm-up, chat and
  continuation requests.
- Updated the **Explain** button: when the installed model is enabled, the
  pasted code/command/error is sent as model input for a long, detailed answer
  (`num_predict` default 160, configurable via `aiChat.adapter.explainTokens`,
  `num_ctx: 1024`) labelled
  `LOCAL MODEL — detailed explanation (<model>)`. When disabled or on error,
  Explain falls back to labelled offline developer notes.
- A direct `curl` retry of the 3B model succeeded in 607 s with minimal
  parameters under heavy host load, so 3B is now an explicit UI option while
  0.5B remains the fast default.

## 0.1.10

- Fixed local-model timeouts on this CPU-only, memory-constrained host by
  switching the default adapter model to the installed 0.5B
  `hf.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF:Q4_K_M` (0.49 GB). The 3B model
  (2.1 GB) repeatedly failed to finish loading (`llama-server not responding`,
  499/500), while the 0.5B model cold-loaded in ~66 s and answered `OK`.
- Added `aiChat.adapter.model` so an installed model can be selected explicitly.
  `/api/tags` is still checked before every request, so no model is downloaded
  and no non-loopback host is contacted.

## 0.1.9

- Fixed the chat panel getting stuck on `LOCAL MODEL — waiting`. The pending
  model request is now shown as a transient progress bar rather than a chat
  message, and it is cleared on any reply, history update, snapshot or notice
  from the extension. A 20-minute UI watchdog clears it if the extension host
  is lost mid-request, and Continue uses the same status path.
- No change to the loopback-only adapter safety rules: the model is still
  opt-in, checked against `/api/tags` first, and never downloaded by the
  extension.

## 0.1.8

- Replaced the old long bundled **Get Hints** reference sheet (algorithm,
  Kubernetes, Salt, 100-item DevOps checklist, public-reference credits) with a
  short local guide that teaches users to add **Goal**, **Environment**,
  **Preference** and **Constraints** context before a request.
- The new guide explains where to put hints (system prompt for persistent
  instructions, saved settings/memory with consent for user preferences, current
  message for task-specific hints), includes a copy/edit template, and remains
  offline with nothing written to disk.
- Renamed the command title to **Get Hints (How to Ask)**. The hint UI can still
  be hidden with `aiChat.features.hints=false`.

## 0.1.7

- Added JSON-driven feature auto-configuration. With
  `aiChat.autoConfig.enabled: true`, the extension reads the `safe`, `ops`,
  `study` or `minimal` profile plus `aiChat.autoConfig.features` overrides from
  VS Code `settings.json` and writes only `aiChat.features.*` back to the global
  VS Code settings target. `aiChat.autoConfig.applyOnStartup` re-applies the
  plan on startup. No system file, process, token, credential or network access
  is used, and the loopback adapter is never enabled by auto config.
- Added the `aiChat.autoConfig` / `aichat.autoConfig` commands and an **Auto
  config** button in the chat composer.
- Added quote responses: AI answers to user messages now begin with a short
  Markdown quote of that message, and every chat message has a **Quote** button
  that inserts the message into the composer as a Markdown quote. Controlled by
  `aiChat.features.quote` (default on) and the `quote` auto-config flag.
- Feature flags can show or hide hints, quote, explain, slides, history, the
  installed-model toggle, Easy read and the sample context from settings.json.

## 0.1.6

- Switched the loopback adapter to
  `hf.co/Qwen/Qwen2.5-3B-Instruct-GGUF:Q4_K_M` for better answer quality.
- Raised the request timeout to 900 seconds. Measured on this host: about 321
  seconds to cold-load the 3B model and about 4.8 seconds per generated token
  when warm, so the previous 420-second bound could fail on the first request.
- The host Ollama container is capped at 3 GiB through Salt; the model remains
  opt-in, loopback-only and never downloaded by the extension.

## 0.1.5

- Renamed the continuation action to **Continue this paragraph**. The model is
  now prompted with `continue this paragraph please :` followed by the tail of
  the truncated answer instead of the bare `Continue:` nudge, so it stays in
  paragraph-continuation mode.
- Kept the 5-step cap, repetition guard, loopback-only adapter and offline
  boundary unchanged. No file, token, credential, remote web call or command is
  introduced.

## 0.1.4

- Fixed the numbered-list loop that could appear after several **Continue**
  steps. The old guard only compared the start of the new text with the start
  of the previous answer, so items like `3. Use a CDN` and `4. Use a CDN` passed
  because only the marker changed. `detectRepetition()` now also strips list
  markers, compares every meaningful line with the prior answer, and rejects
  repeated lines inside one continuation.
- Added a hard cap of **5 Continue steps per answer**. The bar is retired with a
  `LOCAL MODEL — continuation limit` notice when the cap is reached; no text is
  added. A new question resets the counter. No context is retained across
  questions or chats.
- Kept the offline boundary unchanged: no file, token, credential, remote web
  call or command is introduced, and the loopback adapter remains opt-in.

## 0.1.3

- Fixed the real cause of repeated paragraphs on **Continue**. The bare
  `Continue.` nudge made the small deterministic local model regenerate the
  whole answer again. `continueChat()` now replays Ollama's context **and** seeds
  the prompt with the last 120 characters of the answer, so generation resumes
  where it actually stopped instead of starting over.
- Added a repetition guard: if the model still returns the previous answer, the
  reply is marked `repeated`, nothing is appended, Continue is retired, and a
  clearly labelled notice explains that no text was added.
- The previous answer text is now carried in continuation state across multiple
  Continue presses, so each step extends the same growing paragraph.

## 0.1.2

- Fixed **Continue** so it extends the existing truncated assistant message
  instead of appending a second assistant message. The previous behaviour made
  the paragraph look repeated and broke continuity between the original answer
  and its continuation.
- The continuation text is merged into the last assistant message in local
  history, capped at the same 4000-character message limit, and the history is
  re-rendered once. The reply shape remains
  `{ type: 'reply', persisted: true, reply }`, so the webview does not add a
  duplicate bubble.

## 0.1.1

- Fixed the **Continue** button for truncated loopback-model replies. The
  extension posted reply fields at the top level of the webview message, but
  the webview read `message.reply`, so `continueAvailable` was always lost and
  the Continue bar never appeared. Replies now use the documented
  `{ type: 'reply', persisted: true, reply }` shape.
- Continue remains opt-in by nature: it only appears after a truncated
  `LOCAL MODEL` reply with Ollama context. Offline sample answers and disabled
  adapters still have no Continue action, by design.

## 0.1.0 (local rebuild — same version, not republished)

- Fixed `aichat.open` being reported as a missing command. The registered ID was
  `aiChat.open` (case-sensitive); lowercase aliases `aichat.open` and
  `aichat.getHints` are now contributed and registered, with `onStartupFinished`
  so the new bottom-right status-bar buttons appear without first running a
  command. An **Open AI Chat** footer button was also added inside the chat
  panel. Added lightweight local-state reload on startup (`onStartupFinished`)
  plus a manual **Reload VS Code** command (`aiChat.reloadWindow` /
  `aichat.reloadWindow`), a `$(sync) Reload Chat` status-bar item and a footer
  button. No network, file, token, credential or storage-behaviour change.
- Fixed invalid ARIA on the slide progress bar for an empty deck: it reported
  `aria-valuemin=1`, `aria-valuemax=1`, `aria-valuenow=0`, a value below the
  minimum. Both the initial markup and `updateSlideProgress()` now use a valid
  `[0, 0]` range with value `0` when there are no slides, and a 1-based
  `[1, total]` range when slides exist. Harness assertions check that the value
  stays inside the range in both cases. Accessibility only; no behaviour,
  storage, file, network, token or credential access changed.
- Restored the **minimum 14px text** rule across the whole webview. The slide
  beauty pass had introduced 12px overview tiles, a 13px hint and a 13px label,
  and older badges, topic chips, message labels, icon buttons, history stamps
  and slide toggles were 11–12px. All fixed font sizes are now 14px or larger;
  Easy read raises notes, badges, labels and buttons to 16px. A harness guard
  scans every fixed `font-size` declaration so this cannot regress silently.
  Presentation only: no behaviour, setting, storage, file, network, token or
  credential access changed.
- Beauty pass on the slide deck, with no behaviour or storage change: slide text
  is now 18px with 1.75 line height, 16px speaker line, 13px separated label,
  wider line spacing between hint items, a strong left border for the speaker,
  and a bounded line length. Added a thin high-contrast progress bar with
  `role="progressbar"` and live `aria-valuenow/min/max` values derived from the
  local slide index. Overview number tiles are taller with larger text. Easy
  read keeps its black-on-white styling, the left border and the progress fill.
  No setting, command, stored flag, file, network, token or credential access
  changed, and no external font, image or colour-only cue was added.
- The slide shortcut hint (`Click a number to jump. Keys: ← / → move, Home /
  End jump, Esc closes.`) now hides as soon as the reader navigates a slide by
  `←` / `→`, `Home` / `End`, **Previous / Next**, or an overview number. It
  returns the next time the deck opens. All slide keys and buttons keep working
  while the hint is hidden. This is webview-only presentation: no setting,
  stored flag, command, file, network, token or credential access changed.
- Fixed cramped text: the composer textarea is now 16px with a 110px minimum
  height and larger padding, history chat titles are 14px and wrap instead of
  being clipped in a widened 270px sidebar, and the active chat title is shown
  large above the messages. Easy read explicitly enlarges the composer to 18px,
  history titles to 16px and the current title to 22px. No behaviour, setting or
  storage change; no new network, file, token or credential access.
- Fixed **rename chat**: the pencil button is nested in a `.chat-actions` span,
  so the inline editor now walks up to the containing `.chat-item` row before
  replacing the title with an editable input. A behavioral harness test covers
  that nested lookup.
- Added **lock / unlock conversation**. A strict boolean `locked` on the chat
  record is persisted in the same local history and normalized on load. When
  locked, the webview disables the composer, Send, Explain, Clear, Continue and
  topic chips and shows a labelled read-only bar with an unlock button. The
  extension independently refuses `send`, `topic`, `explain`, `continue` and
  `clearChat` for a locked active chat and posts a labelled notice. Search,
  rename, export, slides and hints remain available. No command or setting was
  added; no file, network, token or credential access was added.
- Added three local chat-history actions in one rebuild: a **search box** over
  chat titles and message text (match count, safe `<mark>` highlighting and `Esc`
  to clear), an inline **rename** action (trimmed, capped at 80 characters, empty
  rejected, only the `title` field changed) and an **MD** button that opens the
  chat as an untitled Markdown document labelled `LOCAL CHAT EXPORT — offline
  copy, not model output`. No manifest command or setting was added: still two
  commands and three settings. No file, network, token or credential access was
  added, and Easy read covers the new controls.
- Added a **DevOps practice checklist of 100 explained items** to the bundled
  hint sheet. The owner's numbering and titles are kept verbatim; each item has
  an original explanation of what it means and why it helps, and the five
  original groups are rendered as headings. It is static advice only: no command
  is executed, no host setting changes, and nothing is fetched at runtime.
- Added a **slide overview strip** and keyboard controls: numbered buttons with
  message snippets jump straight to a slide and highlight the current one.
  `←` / `→` step one slide, `Home` / `End` jump to the first or last, and `Esc`
  closes the deck. Arrow keys still move the caret while typing in the composer,
  and Easy read covers the new controls. No new network, file, token or
  credential access.
- Enriched the bundled offline hint sheet from public Stack Overflow questions:
  stale-mid infinite loops and midpoint overflow, volume/subPath ConfigMap
  propagation and Kustomize name hashes, CrashLoopBackOff exit-0 and OOMKilled
  evidence plus `kubectl debug`, and the fact that a Python socket timeout is
  between bytes rather than a total deadline. Added a **Study method and
  evidence habits** section and credited the specific questions consulted. The
  sheet is still static text opened as an untitled document: no runtime fetch,
  no copied answers, and nothing written to disk.
- Improved readability for glasses users: all body text, labels, names and code
  now use the VS Code foreground colour instead of low-contrast cyan/green/
  amber/red accents. Text is at least 14px with 1.6 line spacing, and active
  state uses borders plus bold text rather than colour alone. Added an
  **Easy read** header toggle for plain black-on-white, 16px, 1.75 line height
  and 2px borders; the boolean preference is stored only in local `globalState`
  under `aiChat.easyRead.v1`, defaults to false, and changes no VS Code setting
  or adapter behaviour.
- Added **Make slide**: the active chat gets a strict boolean `is_slide: true`
  in local history, and a slide deck slides out from the **left edge** of the
  installed extension while the chat stays in place. Each message is one slide
  with **Previous / Next** and a **Close** button. While the flag is true, the
  history sidebar shows a **slide on** toggle that turns slide mode off; the
  composer button becomes **Slides open** and also closes the deck. Closing the
  AI Chat Assistant now closes the slide deck with it and clears the flag, so
  no deck reopens by itself. Messages are never removed or rewritten, and an
  absent or non-boolean stored flag is
  normalized to `false`. No file, network, command, token or credential access
  was added.
- Added a safe chat text style policy: `**bold**` renders as bold (for example
  `**Identify the code**`), single backticks render as inline code, and triple
  backticks render as preformatted code. All text is escaped before formatting,
  so pasted code or errors cannot inject markup.
- Added an **Explain** button in the composer and on answers containing
  code/error text. It produces a labelled `OFFLINE DEVELOPER EXPLANATION`, with
  what the code does, likely cause, developer checks and a safe next step. It is
  deterministic offline text, persisted to local history, and never uses a
  model, token, credential, command or network call.
- Added OpenAI-style **chat history** with a local sidebar, **+ New chat**,
  click-to-reload prior chats and a **trash icon** to delete a chat. History is
  stored only in VS Code `ExtensionContext.globalState` under
  `aiChat.history.v1` (`ai-chat-history/v1`): no file, no network, no token read.
  User and final assistant turns are persisted; transient notices are not.
  Replies carry `persisted: true` so the webview never duplicates a bubble.
  Limits are 30 chats, 100 messages per chat, 4,000 characters per message and
  8 hints; malformed or oversized stored data is normalized on load. Continuation
  context is discarded on chat switch, deletion, New chat and Clear, so a stale
  model context cannot leak into another conversation.
- Expanded the bundled offline **Get Hints** sheet from 3 sections to 12 with
  more than 80 distilled hints, plus inline hints on every topic chip and chat
  reply. Sources (Stack Overflow, Kubernetes, SaltStack, Pulumi and Python
  docs) are credited inside the sheet; the extension still makes no runtime web
  call and all output remains labelled offline sample reference. Examples:
  kubectl triage order and `--previous` logs, exit codes 1/137/143, the three
  ConfigMap delivery paths and `subPath` inode freeze, checksum/config
  annotations, overflow-safe binary search midpoint, BFS visited-on-enqueue,
  `state.apply test=True`, Pulumi `Output.apply()` and bounded Python reads.
- Truncated installed-model answers now offer **Continue / Cancel**. Ollama's
  `done_reason: length` and returned `context` mark a reply as incomplete; the
  webview shows a labelled bar, and **Continue** replays the context with a
  short `Continue.` nudge so the same installed model finishes the answer.
  **Cancel** discards it, and the context is cleared on a new question, Clear,
  model toggle or panel close. Verified end-to-end: a truncated "The first ten
  prime numbers are" continued to the full list of ten primes.
- Fixed installed-model replies falling back offline on every request: the
  120 s timeout was shorter than this host's ~150 s cold model load. Timeout
  raised to 420 s, `num_predict` reduced to 48 and `num_ctx` to 512, and
  `keep_alive: '30m'` added so follow-up chats stay fast.
- Enabling the installed model now warms it in the background and posts
  `LOCAL MODEL — ready` / `LOCAL MODEL — unavailable` notices; sending posts a
  `LOCAL MODEL — waiting` notice. Failures are labelled
  `LOCAL MODEL FALLBACK`, never as successful model output.
- Topic chips now show a complete deterministic reference answer instead of a
  "topic set" message. Algorithm questions get specific answers for binary
  search, sliding window, BFS, DFS and dynamic programming.

## 0.1.0

- Initial local release.
- Labelled offline chat (`ai-chat-snapshot/v1` context, `ai-chat-reply/v1`
  answers) covering Kubernetes state, TypeScript/Pulumi, Python, shell,
  YAML/Salt, algorithms and frameworks.
- **Get Hints** button opens an untitled Markdown sheet with Algorithm, Other
  and Frameworks sections; no disk write.
- Optional loopback-only adapter to the already-installed Ollama model, off by
  default, with `/api/tags` pre-flight so no model is downloaded.
- No token reads, no credentials, no network by default.
- Chat header toggle to select the installed loopback model or offline answers;
  the badge shows the installed model name when active.
- Two commands: `aiChat.open`, `aiChat.getHints`.
