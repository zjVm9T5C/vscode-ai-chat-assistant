# AI Chat Assistant (local)

A standalone, local-only VS Code extension for this hardened host. It provides a
labelled offline chat about Kubernetes/k3s state, TypeScript/Pulumi, Python,
shell, YAML/Salt, algorithms and frameworks, plus a **Get Hints** button that
opens an untitled Markdown guide for adding short Goal/Environment/Preference/
Constraints hints to a request.

## What it does

- **Auto config from VS Code JSON** (`aiChat.autoConfig`, with lowercase alias
  `aichat.autoConfig`, or the **Auto config** button in the composer): when
  `aiChat.autoConfig.enabled` is `true`, the extension reads
  `aiChat.autoConfig.profile` and `aiChat.autoConfig.features` from
  `settings.json`, computes a validated feature plan, and writes only
  `aiChat.features.*` to the global VS Code settings target. Profiles are
  `safe`, `ops`, `study` and `minimal`; unknown feature keys are ignored. The
  loopback adapter is never enabled by auto config. The extension also applies
  the plan on startup when `aiChat.autoConfig.applyOnStartup` is `true`.
- **Feature flags by JSON**: `aiChat.features.hints`, `.quote`, `.explain`,
  `.slides`, `.history`, `.localModel`, `.easyRead` and `.context` show or hide
  the matching UI. No file, process, token, credential or network access is
  added.
- **Quote responses**: AI answers to user messages begin with a short Markdown
  quote of that message (capped and labelled by the `>` blockquote formatting),
  and every chat message has a **Quote** button that inserts the message into
  the composer as a Markdown quote. Controlled by `aiChat.features.quote`
  (default on).
- **Open AI Chat Assistant** (`aiChat.open`, with lowercase alias `aichat.open`)
  opens a webview with a **Chat History** sidebar, topic chips, a chat composer, labelled sample context
  (`ai-chat-snapshot/v1`) and the **Send**, **Get Hints**, **Explain**,
  **Make slide**, **Clear** and **+ New chat** buttons.
- **Chat history** is stored locally in VS Code's `globalState` under
  `aiChat.history.v1` (`ai-chat-history/v1`), not in a file and not on a server.
  Each conversation has a title derived from its first question. Click a prior
  chat to reload it; click the **trash icon** on a chat to delete it. **New chat**
  starts an empty conversation, and **Clear** empties the current one. History
  is capped at 30 chats, 100 messages per chat and 4,000 characters per message;
  malformed or oversized stored data is normalized on load.
- **Search local chats:** the box above the history list filters by chat title or
  by any stored message text, case-insensitively. A count shows matches (for
  example `3 of 12 chats`), the matched part of a title is highlighted, and `Esc`
  while the box is focused clears it. Filtering uses only the local snapshot the
  webview already holds; it creates no second store and contacts no service.
- **Rename a chat:** click the pencil button beside a chat to edit its title in
  place. `Enter` saves after trimming (up to 80 characters), `Esc` cancels, and
  clicking away saves too. Only the `title` field changes; messages, the slide
  flag and all caps stay as they are, and an empty name is rejected.
- **Open chat as Markdown:** click the **MD** button beside a chat to open it as
  an untitled Markdown document beside the chat panel. It is labelled
  `LOCAL CHAT EXPORT — offline copy, not model output` and contains the title,
  timestamps, every stored turn with its label and hints, and the slide flag.
  **Nothing is written to disk**; no model, token, credential or web call is used.
- **Lock / unlock a conversation:** each chat has a lock button in the history
  list, and the active chat has a **Lock chat** button in the composer. A locked
  chat is read-only: the composer, **Send**, **Explain**, **Clear**, **Continue**
  and the topic chips are disabled, and a visible locked bar offers **Unlock
  conversation**. Search, rename, export, slides and hints still work. The
  extension enforces the same rule, so even a stale panel cannot add a turn or
  clear a locked chat. The strict boolean `locked` lives in the same local
  history record, is off by default, and is normalized on load; no setting or
  host file changes.
- **Readability:** the chat uses your VS Code foreground colour for labels,
  names and code, with larger text (at least 14px), wider line spacing and
  borders/bold text instead of colour alone to show state. The hard-to-read
  neon cyan/green/amber/red accents were removed. The composer input is now
  16px text in a taller box, history titles are 14px and wrap instead of being
  clipped in a narrow sidebar, and the active chat title is repeated large above
  the messages. If plain text is still tiring, click **Easy read** in the header
  for black on white, 16px body text, an 18px composer, 16px titles and 2px
  borders. The preference is stored only in VS Code `globalState` under
  `aiChat.easyRead.v1` and is off by default; it does not change any VS Code
  setting or adapter behaviour.
- **Slide mode:** click **Make slide** and a slide deck slides out from the
  **left edge** of the installed extension, while the chat stays in place on
  the right. Each message is one slide. A numbered **overview strip** above the
  slide shows a short snippet of each message; click a number to jump straight
  to it, and the current one is highlighted. A thin high-contrast **progress bar**
  under the overview mirrors the `Slide n / total` counter. Slide text is large
  (18px) with generous spacing and a strong left border marking the speaker, so
  it reads as a presentation rather than a cramped panel. **Previous / Next** step one slide
  at a time. Keys work too when the deck is open: `←` / `→` move, `Home` / `End`
  jump to the first or last slide, and `Esc` closes the deck. Arrow keys still
  move the caret while you are typing in the composer. The short shortcut hint
  line at the top of the deck disappears as soon as you navigate a slide (with
  the keys, **Previous / Next**, or a number), and returns when you open the
  deck again; the keys keep working while it is hidden. **Close** slides the deck
  away. This sets the chat's `is_slide` flag to `true`
  in local history; no message is removed or rewritten. While `is_slide` is
  `true`, the history sidebar shows a **slide on** toggle for that chat;
  clicking it turns slide mode off. The **Make slide** button becomes
  **Slides open** and also closes the deck. Closing the AI Chat Assistant
  closes the slide deck with it and clears the flag, so no deck reopens by
  itself next time. A non-boolean or missing stored value is normalized to
  `false` on load.
- When an installed-model answer is cut short at the token limit, a labelled
  **Continue this paragraph / Cancel** bar appears. **Continue this paragraph**
  asks the same installed model to carry on from that answer using the explicit
  `continue this paragraph please :` prompt; **Cancel** discards the
  continuation. The bar
  is also cleared automatically on a new question, chat switch, chat deletion,
  New chat, Clear, model toggle or panel close. No context is retained across
  questions or chats.
  Repeated lines and marker-only numbered loops are discarded, and Continue
  retires after 5 steps in one answer with a labelled notice. A new question
  resets the limit.
- **Get Hints** (`aiChat.getHints`) opens a new untitled Markdown document from
  `hintsDocumentText()`. It starts with
  `HINTS — how to ask clearly (local guide, not model output)`. **Nothing is
  written to disk.** The old long reference sheet (algorithm/Kubernetes/Salt/
  DevOps checklist) has been removed from this version. The guide now explains
  how to add task-specific context before a request:
  - **Goal:** say what you need.
  - **Environment:** say where you run it.
  - **Preference:** say the answer shape you want.
  - **Constraints:** say what must not happen.
  It also explains where to put each kind of hint: system prompt for persistent
  instructions, saved settings/memory with consent for user preferences, and the
  current message for task-specific hints. The guide is easy to copy, edit, and
  turn off with `aiChat.features.hints=false`.
- Clicking a topic chip (for example **Algorithms**) now shows a complete,
  deterministic reference answer for that topic immediately, labelled
  `OFFLINE TOPIC REFERENCE — bundled sample, not model output`. Algorithm
  questions also get specific answers (binary search, sliding window, BFS, DFS,
  dynamic programming) instead of one generic paragraph.
- **Text style policy:** chat answers use a small, safe formatter. `**bold**`
  renders as bold text (for example `**Identify the code**`), single backticks
  render as inline code, and triple-backtick blocks render as preformatted code.
  All text is HTML-escaped first, so pasted code or errors cannot inject markup.
- **Explain button:** paste code or an error into the composer and click
  **Explain**, or click **Explain** on an answer that contains code/error text.
  The extension returns a labelled `OFFLINE DEVELOPER EXPLANATION — labelled
  sample, not model output` with sections for what the code does, likely cause,
  how a developer checks it and a safe next step. It never calls a model, reads
  a token, or presents the result as live evidence.
- Answers are deterministic and labelled `OFFLINE SAMPLE — not a live model`
  unless you explicitly opt in to the installed local model.
- The chat header has a **Use installed model** / **Use offline answers** button.
  Clicking it explicitly sets `aiChat.adapter.enabled`; nothing is enabled by
  default or on install. When active, the badge shows the installed model name
  and bounded chat prompts go to the **already-installed** Ollama model on
  loopback — the same endpoint used by `~/ai-notes/ask-ollama-pillars.py`.
  Replies are labelled `LOCAL MODEL — <model name>`. The **Model** picker in
  the header lists both installed loopback models:
  `Qwen2.5 0.5B — fast (default)` (`hf.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF:Q4_K_M`,
  0.49 GB, ~66 s standalone cold load) and
  `Qwen2.5 3B — detailed, slower`
  (`hf.co/Qwen/Qwen2.5-3B-Instruct-GGUF:Q4_K_M`, 2.1 GB, ~607 s cold load with
  minimal parameters on this host). Both must already exist in Ollama's
  `/api/tags`; no model is downloaded. A transient progress bar is shown while
  the model is being asked and again when background warm-up runs. If the
  model cannot be reached, the answer is labelled
  `LOCAL MODEL FALLBACK — offline answer (adapter unavailable: …)`, never as a
  successful model reply.
- The **Explain** button sends the pasted code, command or error to the
  selected installed model when the model is enabled, asking for a long,
  step-by-step explanation labelled
  `LOCAL MODEL — detailed explanation (<model>)`. Its length is automatic per
  model (160 tokens for fast 0.5B, 48 tokens for slower 3B; override with
  `aiChat.adapter.explainTokens`, 32–384, or `0` for automatic). A truncated
  explanation can be extended with **Continue this paragraph**. With the model
  off, or if it fails, Explain stays on deterministic labelled offline notes.
- The **Continue code** button takes the text in the composer as a code
  comment/request in **any programming language** and continues it. Examples:
  `// php code echo hello word with reverse engnier` or
  `# php code function connect to database` (use placeholders, never real
  credentials). With the model enabled it returns
  `LOCAL MODEL — code continuation (<model>)`; with the model off/unavailable
  it returns a labelled offline code scaffold.
- **Selection actions:** right-click selected code/text in an editor for
  **Ask in Chat AI Assistant** (pre-fills composer), **Explain selection in Chat
  AI Assistant** (runs Explain on the selection), and **Continue code selection
  in Chat AI Assistant** (runs Continue code on the selection).
- **Cancel request:** while the installed model is being asked, the progress bar
  shows elapsed seconds and a **Cancel request** button. Cancelling destroys the
  loopback HTTP request and adds no fallback or partial reply
  (`LOCAL MODEL — cancelled`). Composer/model buttons are disabled while a
  request is in flight; switching, clearing or deleting a chat, changing the
  selected model, or disabling the model also aborts the active request.
- **Copy code & code labels:** fenced code blocks show a language label, and
  shell snippets get a `SHELL — review / dry-run first (never auto-run)` badge
  plus a static, read-only risk inspector (severity chips and a dry-run checklist
  for `sudo`, `rm -rf`, host-rule violations, `/etc` writes, piped remote code,
  etc.). It never executes or modifies anything.
  Messages with a fenced block get a **Copy code** button that copies the first
  code block to the clipboard (no file edits); assistant messages also have a
  display-only **Wrap as code block** / **Show formatted reply** toggle.
- **Model status & Warm model:** the header shows the selected model's loopback
  readiness from `/api/tags` + `/api/ps` (`resident`, `installed, not loaded`,
  or `unreachable`, with check time) plus the last per-model reply latency and
  outcome (`last reply …s (ok|timeout|failed)`). **Warm model** loads the
  already-installed model ahead of a question (cancelable, no download).
  Failures now report a concise reason — e.g. a 900 s generation/cold-load
  timeout vs a 15 s readiness timeout vs an HTTP error — plus the last known
  model status. If a non-default model times out, **Use 0.5B instead** switches
  `aiChat.adapter.model` only (no enable, no download).
- **Prompt presets:** local placeholder-only examples (PHP DB with
  `DB_HOST/DB_USER/DB_PASS`, PHP explain, Python file read, Bash read-only,
  SQL parameterized, JS unit test). Clicking a preset only fills the composer;
  it never sends or enables the model.
- **AI reminder:** a status banner above the composer reminds you before/while
  sending that input goes only to the selected loopback model (when enabled) or
  stays offline, and that secrets/credentials must not be included.
- **Context Capsule:** export one chat as a checksummed `ai-chat-capsule/v1`
  JSON file (`⇩` in the chat list, or `Export AI Chat Capsule (checksummed JSON)`),
  and import it back with **Import JSON** (or `Import AI Chat Capsule
  (checksummed JSON)`) after explicit confirmation. Capsules are size-capped and blocked by the secret
  guard if credential-like text is present; imports always create a new chat
  and never overwrite existing history. Everything stays local.

  Or run `AI Chat: Import AI Chat Capsule from Active Editor` to import
  capsule JSON from the active editor selection (or whole document when nothing
  is selected), with the same checksum/secret-guard/consent checks. The editor
  is never modified.

  You can also paste a capsule JSON directly into the chat composer and click
  **Send**, or click **Import JSON** in the chat history header, then **Import
  into chat** — the imported conversation is shown immediately in the chat
  view. If the conversation is locked, use **Import JSON** (Send is disabled;
  capsule import still creates a new chat). Imported chats display a provenance
  note with the verified checksum prefix ("stored chat text, not live host
  evidence"), and the import box shows a local preview (title, raw counts,
  checksum prefix; no message text) before confirmation, marking
  missing/invalid checksums. A rejected/cancelled import keeps the pasted JSON
  for correction; canceling the file picker or consent modal posts a clear
  cancelled notice.
- **Diagnostics:** the header **Diagnostics** button (or
  `AI Chat: Show AI Chat Diagnostics`) displays loopback readiness, sanitized
  last error, last latency, effective settings/timeouts and local history
  counts. It reads no credentials, files or external hosts.
- **Keybindings:** with text selected in an editor, `Ctrl+Alt+Shift+A` asks in
  chat, `Ctrl+Alt+Shift+E` explains the selection, and `Ctrl+Alt+Shift+C`
  continues code from the selection.
- **Editor insertion (explicit action only):** assistant messages have
  **Insert at cursor** and **Replace selection** buttons; they apply only after
  your click, using VS Code's editor edit API. Nothing is applied automatically.
- **Secret guard:** before sending composer text to the model, a local check
  looks for likely credentials (private keys, GitHub/Slack/AWS/JWT/API/Bearer
  tokens, password assignments). It shows only category labels — never the
  secret value — and sends nothing unless you explicitly click **Send anyway**.
  Use placeholders such as `DB_HOST/DB_USER/DB_PASS` instead.
- The settings (`aiChat.adapter.enabled`, `aiChat.adapter.model`,
  `aiChat.adapter.explainTokens`) can also be changed directly in VS Code
  settings; the header controls are shortcuts for the same explicit opt-in.

## Offline verification

Run `./run-tests.sh` (npm-free `node --test` suite) and, after building a VSIX,
`./verify-vsix.sh` (checksum, manifest version, packaged allow-list and
installed-copy comparison). `SHA256SUMS` records the current release checksum.

## Safety design

- **Offline by default.** No request is made until `aiChat.adapter.enabled` is
  true. When disabled, every answer comes from the bundled reference module.
  The header button writes only this one setting, only after an explicit click.
  Ops Settings Guard will show `WARN` for `aiChat.adapter.enabled` while the
  installed model is active; that warns on the deliberate opt-in, not on a
  remote endpoint.
- **No token reads.** The extension never opens `~/ai-notes/bridge-token`, any
  credential, kubeconfig, passphrase or Pulumi state. It sends no
  authorization header.
- **History stays local.** Chat messages are written only through
  `ExtensionContext.globalState.update()`. There is no `fs`, no workspace file
  edit, no runtime web call and no token or credential read in the history path.
  The webview renders all stored titles and messages as escaped text. Search and
  rename work on that same in-memory snapshot; Markdown export only opens an
  untitled document and writes no file. A locked conversation is checked in the
  extension before any message, topic answer, explanation, continuation or clear
  is accepted.
- **No model download.** The adapter checks `/api/tags` first. If the expected
  model is not already installed, it fails closed instead of letting Ollama
  fetch one.
- **Loopback only.** `127.0.0.1`, `localhost` or `::1` only, plain `http:`,
  unprivileged port, bounded timeout (900 s) and response size (256 KiB).
  Enabling the model warms it in the background, and each request asks Ollama
  to keep it resident for 30 minutes.
- **Labelled output.** Every answer and the hints sheet state whether they are
  offline sample text or local model output. Model output is never presented
  as verified host state.
- **No host changes.** No command runs, no `/etc` or `/usr` file is touched, no
  AIDE rebaseline or backup refresh is needed for the extension itself.
- **CSP-protected webview.** `default-src 'none'`, nonce-only inline script and
  style; all interpolated values are escaped.

## Settings

| Setting | Default | Meaning |
| --- | --- | --- |
| `aiChat.adapter.enabled` | `false` | Opt in to the installed loopback Ollama model. |
| `aiChat.adapter.host` | `127.0.0.1` | Loopback host only; other hosts are rejected. |
| `aiChat.adapter.port` | `11434` | Unprivileged loopback Ollama port. |
| `aiChat.autoConfig.enabled` | `false` | Permit JSON-driven feature configuration. |
| `aiChat.autoConfig.applyOnStartup` | `true` | Re-apply the JSON feature plan when VS Code starts. |
| `aiChat.autoConfig.profile` | `safe` | Preset: `safe`, `ops`, `study` or `minimal`. |
| `aiChat.autoConfig.features` | `{}` | Per-feature overrides. Unknown keys are ignored. |
| `aiChat.features.*` | `true` | Effective flags shown/hidden in the webview. |

Example `settings.json`:

```json
{
  "aiChat.autoConfig.enabled": true,
  "aiChat.autoConfig.applyOnStartup": true,
  "aiChat.autoConfig.profile": "ops",
  "aiChat.autoConfig.features": {
    "quote": true,
    "localModel": false,
    "slides": false
  }
}
```

This applies the `ops` preset, then disables the model toggle and slides while
keeping quote responses. Run **Auto config** to apply immediately, or reload VS
Code to apply on startup. To stop auto config, set
`aiChat.autoConfig.enabled` back to `false`; existing `aiChat.features.*` values
remain in place for manual control.

See [ADAPTER.md](ADAPTER.md) for the adapter contract.

## Keybindings

Added by **Ops Keybindings**:

| Chord | Command |
| --- | --- |
| `Ctrl+Alt+Shift+O c` | `aiChat.open` |
| `Ctrl+Alt+Shift+O Shift+C` | `aiChat.getHints` |

## Commands

| Command (`aiChat.*`, with `aichat.*` lowercase alias) | How to use it |
| --- | --- |
| `open` | Command Palette (`Ctrl+Shift+P`) → **Open AI Chat Assistant**; opens or focuses the chat panel. |
| `getHints` | **Get Hints (How to Ask)** — opens a local guide for adding Goal/Environment/Preference/Constraints hints. |
| `autoConfig` | **Auto Configure Features from VS Code JSON** — applies `aiChat.autoConfig.*` to `aiChat.features.*`. |
| `reloadWindow` | **Reload AI Chat Assistant Window** — manually reloads the VS Code window after a tools restart. |
| `continueCode` | **AI Chat: Continue Code from Comment** — continues code from the current line comment. |
| `askSelection` | **Ask in Chat AI Assistant** — asks about the current editor selection. |
| `explainSelection` | **Explain selection in Chat AI Assistant** — explains the current editor selection. |
| `continueCodeSelection` | **Continue code selection in Chat AI Assistant** — continues code from the current editor selection. |
| `diagnostics` | **Show AI Chat Diagnostics** — loopback readiness, sanitized last error/latency, effective settings and history counts. |
| `exportCapsule` | **Export AI Chat Capsule (checksummed JSON)** — saves the active chat as a capsule to a local file. |
| `importCapsule` | **Import AI Chat Capsule (checksummed JSON)** — chooses a capsule file and imports it as a new chat. |
| `importCapsuleFromEditor` | **AI Chat: Import AI Chat Capsule from Active Editor** — imports capsule JSON from the editor selection (or whole document). |

On startup (`onStartupFinished`) the extension re-reads only local `globalState`
history, the easy-read flag and the labelled sample snapshot. This is a
lightweight state reload; it does **not** reload the VS Code window. For a full
reload, run `aiChat.reloadWindow`, click the **$(sync) Reload Chat** status-bar
item at the bottom-right, or click **Reload VS Code** in the chat footer.

Two status-bar items appear at the bottom-right after a window reload:
**$(comment-discussion) AI Chat** runs `aiChat.open`, and **$(sync) Reload Chat**
runs `aiChat.reloadWindow`. The chat footer has matching **Open AI Chat** and
**Reload VS Code** buttons. All are local UI shortcuts; no network, file, token
or credential access is involved.

## Install

The VSIX is built locally with `./build-vsix.sh` and installed into
`~/.vscode-server/extensions/` with the atomic installer. No Marketplace
publishing is performed. Reload the VS Code window after install.

## Scope

This is a reference assistant, not a control plane. It never runs `kubectl`,
`pulumi`, `podman`, `k3s` or `ask-ollama-pillars.py`. For real changes, follow
the static guidance and verify with your own commands as `marootiyiy`.
