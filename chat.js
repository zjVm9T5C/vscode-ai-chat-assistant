'use strict';

const crypto = require('crypto');
const { OFFLINE_LABEL, TOPICS } = require('./chat-data');
const { SECRET_PATTERNS } = require('./secret-guard');
const { PROMPT_PRESETS } = require('./presets');

const STYLE = `
:root { color-scheme: light dark; }
body { margin:0; padding:14px; font-family: var(--vscode-font-family, sans-serif);
  font-size: max(14px, var(--vscode-font-size, 14px)); line-height:1.6;
  color: var(--vscode-foreground, #e6edf7);
  background: var(--vscode-editor-background, #11182b); }
h1 { font-size:22px; margin:0; }
h2 { font-size:15px; letter-spacing:.05em; margin:0 0 8px;
  color: var(--vscode-foreground, #e6edf7); }
header { display:flex; align-items:center; gap:10px; flex-wrap:wrap;
  border-bottom:2px solid var(--vscode-panel-border, #5a6685); padding-bottom:10px; margin-bottom:12px; }
.badge { font-family: var(--vscode-editor-font-family, monospace); font-size:14px;
  border:1px solid var(--vscode-panel-border, #5a6685);
  color: var(--vscode-foreground, #e6edf7); padding:4px 7px; border-radius:3px;
  background: var(--vscode-editorWidget-background, #18213a); }
.note { color: var(--vscode-foreground, #e6edf7); font-size:14px; margin-bottom:10px; }
.topics { display:flex; gap:6px; flex-wrap:wrap; margin-bottom:10px; }
button { font-family: var(--vscode-font-family, sans-serif); font-size:14px; cursor:pointer;
  color: var(--vscode-button-foreground, #ffffff); background: var(--vscode-button-background, #2f6feb);
  border:1px solid var(--vscode-contrastBorder, var(--vscode-panel-border, #5a6685));
  border-radius:3px; padding:6px 10px; }
button.secondary { color: var(--vscode-foreground, #e6edf7);
  background: var(--vscode-button-secondaryBackground, #2a3a6b); }
button.topic { font-size:14px; padding:6px 10px; }
button.topic.active { border:2px solid var(--vscode-foreground, #e6edf7); font-weight:700; }
.model-picker { display:flex; align-items:center; gap:6px; font-size:14px;
  color: var(--vscode-foreground, #e6edf7); }
.model-picker select { font-family: var(--vscode-font-family, sans-serif); font-size:14px;
  color: var(--vscode-foreground, #e6edf7);
  background: var(--vscode-dropdown-background, #18213a);
  border:1px solid var(--vscode-panel-border, #5a6685); border-radius:3px; padding:5px 7px; }
#messages { border:1px solid var(--vscode-panel-border, #5a6685); border-radius:6px;
  min-height:200px; max-height:380px; overflow:auto; padding:10px; margin-bottom:10px;
  background: var(--vscode-editorWidget-background, #18213a); }
.msg { margin-bottom:12px; font-size:14px; line-height:1.6; }
.msg .who { font-weight:700; color: var(--vscode-foreground, #e6edf7); }
.msg.assistant .who { font-style:italic; }
.msg .label { display:inline-block; font-size:14px; margin-left:6px; padding:2px 6px;
  color: var(--vscode-foreground, #e6edf7); background: var(--vscode-editorWidget-background, #18213a);
  border:1px solid var(--vscode-panel-border, #5a6685); border-radius:3px; }
.msg ul { margin:5px 0 0 20px; padding:0; }
.msg strong { font-weight:700; color: var(--vscode-foreground, #e6edf7); }
.msg pre { margin:7px 0; padding:8px; overflow:auto; border-radius:3px;
  border:1px solid var(--vscode-panel-border, #5a6685);
  background: var(--vscode-textCodeBlock-background, #0a0f22); }
.msg code { padding:1px 3px; border-bottom:1px solid var(--vscode-panel-border, #5a6685); }
button.explain, button.copy-code { margin-top:7px; font-size:14px; padding:6px 10px;
  border-color: var(--vscode-panel-border, #5a6685); color: var(--vscode-foreground, #e6edf7);
  background: transparent; }
.model-progress button { font-size:14px; padding:5px 9px; }
.presets { display:flex; gap:6px; flex-wrap:wrap; margin-bottom:10px; }
button.preset { font-size:14px; padding:5px 8px;
  color: var(--vscode-foreground, #e6edf7);
  background: var(--vscode-button-secondaryBackground, #2a3a6b);
  border:1px solid var(--vscode-panel-border, #5a6685); }
button.insert, button.replace, button.msg-action, button.model-action,
button.wrap-code { margin-top:7px; font-size:14px; padding:6px 10px;
  border-color: var(--vscode-panel-border, #5a6685); color: var(--vscode-foreground, #e6edf7);
  background: transparent; }
.shell-risk { padding:6px 8px; font-size:13px;
  border-top:1px solid var(--vscode-panel-border, #5a6685);
  background: var(--vscode-editorWidget-background, #18213a); }
.risk-chip { display:inline-block; margin:2px 5px 2px 0; padding:1px 6px; border-radius:3px; font-size:12px;
  border:1px solid var(--vscode-editorWarning-foreground, #d29922);
  color: var(--vscode-editorWarning-foreground, #d29922); }
.risk-high { border-color: var(--vscode-errorForeground, #f48771);
  color: var(--vscode-errorForeground, #f48771); }
.shell-risk ul { margin:4px 0 0 18px; padding:0; }
.code-block { margin:7px 0; border:1px solid var(--vscode-panel-border, #5a6685);
  border-radius:3px; overflow:hidden; }
.code-meta { display:flex; gap:8px; flex-wrap:wrap; align-items:center;
  padding:4px 8px; font-size:13px;
  background: var(--vscode-editorWidget-background, #18213a);
  border-bottom:1px solid var(--vscode-panel-border, #5a6685); }
.code-lang { font-family: var(--vscode-editor-font-family, monospace);
  font-weight:700; color: var(--vscode-foreground, #e6edf7); }
.code-badge { font-size:12px; padding:1px 6px; border-radius:3px;
  color: var(--vscode-editorWarning-foreground, #d29922);
  border:1px solid var(--vscode-editorWarning-foreground, #d29922); }
.code-block pre { margin:0; border:0; border-radius:0; }
.msg-body .wrap-as-code { margin:7px 0; }
.diagnostics { display:none; white-space:pre-wrap; word-break:break-word;
  font-family: var(--vscode-editor-font-family, monospace); font-size:13px; }
.diagnostics.visible { display:block; }
.secret-guard { display:none; border:2px solid var(--vscode-editorWarning-foreground, #d29922);
  border-radius:4px; padding:8px 10px; margin-bottom:10px;
  background: var(--vscode-editorWidget-background, #18213a); }
.secret-guard.visible { display:block; }
.secret-guard .note { margin:0 0 8px; }
#aiMinding { padding:6px 8px; border-left:3px solid var(--vscode-editorWarning-foreground, #d29922);
  background: var(--vscode-editorWidget-background, #18213a); border-radius:2px; }
.secret-guard button { margin-right:8px; }
#capsuleImportBox { display:none; border:2px solid var(--vscode-panel-border, #5a6685);
  border-radius:4px; padding:8px 10px; margin-bottom:10px;
  background: var(--vscode-editorWidget-background, #18213a); }
#capsuleImportBox.visible { display:block; }
#capsuleImportBox textarea { width:100%; min-height:90px; box-sizing:border-box; }
#capsuleImportBox button { margin-right:8px; }
.composer { display:flex; gap:8px; flex-wrap:wrap; align-items:flex-start; }
.footer-bar { display:flex; gap:8px; flex-wrap:wrap; align-items:center;
  border-top:2px solid var(--vscode-panel-border, #5a6685); padding-top:10px; margin-top:12px; }
.footer-bar .note { margin-bottom:0; }
textarea { flex:1 1 360px; min-height:110px; resize:vertical; font-family: var(--vscode-font-family, sans-serif);
  font-size:16px; line-height:1.7; color: var(--vscode-foreground, #e6edf7);
  background: var(--vscode-input-background, #18213a);
  border:2px solid var(--vscode-panel-border, #5a6685); border-radius:3px; padding:12px; }
section { border:1px solid var(--vscode-panel-border, #5a6685); border-radius:6px;
  padding:10px; margin-top:10px; background: var(--vscode-editorWidget-background, #18213a); }
code { font-family: var(--vscode-editor-font-family, monospace);
  color: var(--vscode-foreground, #e6edf7); background: var(--vscode-textCodeBlock-background, #0a0f22); }
.continue-bar { display:none; align-items:center; gap:8px; flex-wrap:wrap;
  border:1px solid var(--vscode-panel-border, #5a6685); border-radius:4px; padding:8px; margin-bottom:10px;
  background: var(--vscode-editorWidget-background, #18213a); }
.continue-bar.visible { display:flex; }
.continue-bar .note { margin:0; color: var(--vscode-foreground, #e6edf7); flex:1 1 240px; }
.model-progress { display:none; align-items:center; gap:8px; flex-wrap:wrap;
  border:1px solid var(--vscode-panel-border, #5a6685); border-radius:3px;
  padding:7px 9px; margin:0 0 10px; background: var(--vscode-editorWidget-background, #18213a); }
.model-progress.visible { display:flex; }
.model-progress .label { font-family: var(--vscode-editor-font-family, monospace);
  color: var(--vscode-foreground, #e6edf7); }
.model-progress .note { margin:0; flex:1 1 240px; }
.model-progress::before { content:''; width:9px; height:9px; border-radius:50%;
  background: var(--vscode-button-background, #2f6feb); }
.current-title { font-size:19px; line-height:1.4; margin:0 0 10px; font-weight:700;
  word-break:break-word; color: var(--vscode-foreground, #e6edf7); }
.workspace { display:grid; grid-template-columns:270px 1fr; gap:12px; align-items:start; }
@media (max-width: 720px) { .workspace { grid-template-columns:1fr; } }
.history-panel { border:1px solid var(--vscode-panel-border, #5a6685); border-radius:6px;
  padding:9px; background: var(--vscode-editorWidget-background, #18213a); }
.history-head { display:flex; align-items:center; justify-content:space-between; gap:6px; margin-bottom:8px; }
.history-head h2 { margin:0; }
#historyList { display:flex; flex-direction:column; gap:6px; max-height:440px; overflow:auto; }
.chat-item { display:flex; align-items:center; gap:5px; flex-wrap:wrap; border:1px solid transparent;
  border-radius:4px; padding:6px; }
.chat-item.active { border:2px solid var(--vscode-foreground, #e6edf7);
  background: var(--vscode-list-activeSelectionBackground, #23355f); }
.chat-item.active .chat-select { font-weight:700; }
.chat-select { flex:1 1 100%; min-width:0; text-align:left; overflow:visible;
  text-overflow:clip; white-space:normal; word-break:break-word;
  font-size:14px; line-height:1.45; padding:2px 0; }
.chat-item .stamp { font-size:14px; color: var(--vscode-foreground, #e6edf7); }
button.icon { padding:6px 9px; font-size:14px; border-color: var(--vscode-panel-border, #5a6685);
  background:transparent; color: var(--vscode-foreground, #e6edf7); }
.history-note { font-size:14px; color: var(--vscode-foreground, #e6edf7); margin-top:8px; }
.history-search { width:100%; box-sizing:border-box; margin-bottom:6px; padding:8px 10px;
  font-family: var(--vscode-font-family, sans-serif); font-size:14px; line-height:1.5;
  color: var(--vscode-foreground, #e6edf7); background: var(--vscode-input-background, #18213a);
  border:1px solid var(--vscode-panel-border, #5a6685); border-radius:3px; }
#historyCount { margin:0 0 6px; }
.chat-actions { display:flex; gap:3px; flex:0 0 auto; margin-left:auto; }
.chat-item mark { color: var(--vscode-foreground, #e6edf7);
  background: var(--vscode-editorWidget-background, #2a3a6b);
  border-bottom:2px solid var(--vscode-foreground, #e6edf7); font-weight:700; }
.rename-input { flex:1 1 100%; min-width:0; font-size:15px; padding:8px 10px;
  font-family: var(--vscode-font-family, sans-serif); color: var(--vscode-foreground, #e6edf7);
  background: var(--vscode-input-background, #18213a);
  border:2px solid var(--vscode-foreground, #e6edf7); border-radius:3px; }
.locked-bar { display:none; align-items:center; gap:8px; flex-wrap:wrap;
  border:2px solid var(--vscode-foreground, #e6edf7); border-radius:4px;
  padding:8px; margin-bottom:10px; font-size:14px;
  color: var(--vscode-foreground, #e6edf7); background: var(--vscode-editorWidget-background, #18213a); }
.locked-bar.visible { display:flex; }
.locked-bar .note { margin:0; flex:1 1 240px; }
button.icon[data-lock] { font-weight:700; }
button:disabled { opacity:.5; cursor:not-allowed; }
.chat-main { min-width:0; }
.chat-item.slide-on { border:1px dashed var(--vscode-foreground, #e6edf7); }
.chat-item.active.slide-on { border:2px dashed var(--vscode-foreground, #e6edf7); }
button.slide-toggle { padding:5px 8px; font-size:14px;
  border-color: var(--vscode-panel-border, #5a6685);
  color: var(--vscode-foreground, #e6edf7); background:transparent; }
button#makeSlide { border-color: var(--vscode-panel-border, #5a6685);
  color: var(--vscode-foreground, #e6edf7); background:transparent; }
button#makeSlide.on { border:2px solid var(--vscode-foreground, #e6edf7); font-weight:700; }
/* Left slide-out deck: the chat stays in place while slides come in from the
   left edge of the installed extension panel. */
#slideDeck { position:fixed; top:0; left:0; bottom:0; width:min(360px, 88vw);
  z-index:20; display:flex; flex-direction:column; padding:12px; overflow:auto;
  transform:translateX(-105%); transition:transform .22s ease;
  background: var(--vscode-editorWidget-background, #18213a);
  border-right:2px solid var(--vscode-foreground, #e6edf7);
  box-shadow:4px 0 18px rgba(0,0,0,.45); }
body.slides-open #slideDeck { transform:translateX(0); }
.slide-deck-head { display:flex; align-items:center; justify-content:space-between; gap:8px;
  border-bottom:2px solid var(--vscode-panel-border, #5a6685); padding-bottom:8px; margin-bottom:10px; }
.slide-deck-head h2 { margin:0; }
.slide-overview { display:flex; gap:5px; overflow-x:auto; padding:2px 0 8px; margin-bottom:8px;
  border-bottom:1px solid var(--vscode-panel-border, #5a6685); }
.slide-overview button { flex:0 0 auto; display:flex; flex-direction:column; align-items:flex-start;
  gap:4px; max-width:140px; min-height:64px; padding:8px 10px; font-size:14px; line-height:1.4;
  background:transparent; color: var(--vscode-foreground, #e6edf7);
  border:1px solid var(--vscode-panel-border, #5a6685); }
.slide-overview button.current { border:2px solid var(--vscode-foreground, #e6edf7); font-weight:700; }
.slide-overview .num { font-size:14px; font-weight:700; }
.slide-overview .snippet { max-width:118px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.slide-hint { font-size:14px; margin-bottom:8px; color: var(--vscode-foreground, #e6edf7); }
.slide-hint.hidden { display:none; }
.slide-progress { height:8px; margin:0 0 14px; border:2px solid var(--vscode-foreground, #e6edf7);
  background: var(--vscode-editor-background, #11182b); }
.slide-progress > span { display:block; height:100%; width:0;
  background: var(--vscode-foreground, #e6edf7); }
.slide-content { flex:1 1 auto; font-size:18px; line-height:1.75; padding:18px 16px;
  overflow:auto; max-width:78ch; border:2px solid var(--vscode-panel-border, #5a6685);
  border-left:6px solid var(--vscode-foreground, #e6edf7); border-radius:4px;
  background: var(--vscode-editor-background, #11182b); }
.slide-content .who { display:block; font-size:16px; font-weight:700; margin-bottom:8px; }
.slide-content .label { display:block; font-size:14px; margin:0 0 16px; padding-bottom:10px;
  border-bottom:1px solid var(--vscode-panel-border, #5a6685); }
.slide-content ul { margin:14px 0 0 24px; }
.slide-content li { margin-bottom:8px; }
.slide-controls { display:flex; align-items:center; gap:8px; flex-wrap:wrap;
  border-top:2px solid var(--vscode-panel-border, #5a6685); padding-top:12px; margin-top:14px; }
.slide-controls .note { margin:0; flex:1 1 auto; font-size:14px; font-weight:700; }
body.slides-open .workspace { margin-left:min(360px, 88vw); }
@media (max-width: 900px) { body.slides-open .workspace { margin-left:0; } }

/* Plain black-on-white mode for readers who find coloured text tiring. */
button#easyRead { border-color: var(--vscode-panel-border, #5a6685);
  color: var(--vscode-foreground, #e6edf7); background:transparent; }
button#easyRead[aria-pressed="true"] { border:2px solid var(--vscode-foreground, #e6edf7); font-weight:700; }
body.easy-read { background:#ffffff; color:#000000; font-size:16px; line-height:1.75; }
body.easy-read h1 { font-size:26px; }
body.easy-read .current-title { font-size:22px; color:#000000; }
body.easy-read textarea { font-size:18px; min-height:130px; }
body.easy-read .chat-select { font-size:16px; }
body.easy-read .history-search, body.easy-read .rename-input { font-size:16px; }
body.easy-read .note, body.easy-read .history-note, body.easy-read .stamp,
body.easy-read .badge, body.easy-read .msg .label { font-size:16px; }
body.easy-read h1, body.easy-read h2, body.easy-read .note,
body.easy-read .badge, body.easy-read .msg, body.easy-read .msg .who,
body.easy-read .msg.assistant .who, body.easy-read .msg .label,
body.easy-read .msg strong, body.easy-read code, body.easy-read .stamp,
body.easy-read .history-note, body.easy-read .continue-bar .note,
body.easy-read .slide-hint, body.easy-read .slide-overview .num,
body.easy-read .slide-overview .snippet, body.easy-read .slide-content .who,
body.easy-read .slide-content .label, body.easy-read .slide-controls .note,
body.easy-read .chat-select, body.easy-read textarea, body.easy-read .history-search,
body.easy-read .rename-input, body.easy-read mark, body.easy-read .locked-bar,
body.easy-read .locked-bar .note, body.easy-read .model-progress,
body.easy-read .model-progress .label, body.easy-read .model-progress .note { color:#000000; background:#ffffff; }
body.easy-read .badge, body.easy-read #messages, body.easy-read .history-panel,
body.easy-read section, body.easy-read #slideDeck, body.easy-read .slide-overview,
body.easy-read .slide-content, body.easy-read .slide-controls, body.easy-read .continue-bar,
body.easy-read .model-progress, body.easy-read .chat-item, body.easy-read .chat-item.active,
body.easy-read .chat-item.slide-on, body.easy-read .chat-item.active.slide-on,
body.easy-read textarea, body.easy-read .history-search, body.easy-read .rename-input,
body.easy-read mark, body.easy-read .locked-bar, body.easy-read .footer-bar { border:2px solid #000000; background:#ffffff; }
body.easy-read button, body.easy-read button.secondary, body.easy-read button.topic,
body.easy-read button.explain, body.easy-read button.copy-code,
body.easy-read button.insert, body.easy-read button.replace, body.easy-read button.msg-action,
body.easy-read button.wrap-code,
body.easy-read button.preset, body.easy-read button.model-action, body.easy-read button.slide-toggle,
body.easy-read button#makeSlide, body.easy-read button#makeSlide.on,
body.easy-read button.icon, body.easy-read button#easyRead,
body.easy-read button#slideClose, body.easy-read button#lockChat,
body.easy-read button#unlockHere, body.easy-read button#footerOpen,
body.easy-read button#footerReload, body.easy-read .slide-overview button,
body.easy-read .slide-overview button.current,
body.easy-read button#easyRead[aria-pressed="true"],
body.easy-read .model-picker, body.easy-read .model-picker select {
  color:#000000; background:#ffffff; border:2px solid #000000; font-size:16px; font-weight:700;
}
body.easy-read .slide-content { border-left:6px solid #000000; }
body.easy-read .slide-progress { border:2px solid #000000; background:#ffffff; }
body.easy-read .slide-progress > span { background:#000000; }
body.easy-read .msg pre, body.easy-read .code-block, body.easy-read .code-meta,
body.easy-read .diagnostics, body.easy-read #aiMinding,
body.easy-read #capsuleImportBox { color:#000000; background:#f2f2f2; border:2px solid #000000; }
body.easy-read .code-lang, body.easy-read .code-badge,
body.easy-read .shell-risk, body.easy-read .risk-chip, body.easy-read .risk-high { color:#000000; border:1px solid #000000; }
body.easy-read button#diagnostics { color:#000000; background:#ffffff; border:2px solid #000000; }
body.easy-read .msg code { color:#000000; border-bottom:1px solid #000000; }
body.easy-read .msg.assistant .who { font-style:normal; }

/* JSON-driven feature flags from aiChat.features.* (auto-config planner). */
.msg blockquote { margin:6px 0; padding:4px 10px; border-left:3px solid var(--vscode-panel-border, #5a6685);
  color:var(--vscode-descriptionForeground, #a9b7c9); }
body.no-hints #hints,
body.no-quote button.quote,
body.no-explain #explain,
body.no-slides #makeSlide,
body.no-localModel #modelToggle,
body.no-easyRead #easyRead { display:none !important; }
body.no-history .history-panel { display:none !important; }
body.no-localModel #modelNote,
body.no-localModel .continue-bar { display:none !important; }
body.no-context #contextSection { display:none !important; }
`;

const SCRIPT = `
(function () {
  var initial = __INITIAL_JSON__;
  var topics = __TOPICS_JSON__;
  var initialHistory = __HISTORY_JSON__;
  var easyRead = __EASY_READ_JSON__;
  var secretPatternSources = __SECRET_PATTERNS_JSON__;
  var promptPresets = __PRESETS_JSON__;
  var secretRegexes = secretPatternSources.map(function (pattern) {
    return { label: pattern.label, regex: new RegExp(pattern.source, 'gi') };
  });
  var pendingAction = null;
  var capsuleImportPending = false;
  var vscode = (typeof acquireVsCodeApi === 'function') ? acquireVsCodeApi() : null;
  var topic = 'kubernetes';
  var modelActive = !!initial.modelActive;
  var modelName = initial.modelName || '';
  var modelOptions = Array.isArray(initial.modelOptions) ? initial.modelOptions : [];
  var tick = String.fromCharCode(96);
  var explainSources = [];
  // Display-only per-message toggle: render a reply as a single fenced Markdown
  // code block without changing stored chat history or model input.
  var wrappedSources = Object.create(null);
  var activeChatId = initialHistory && initialHistory.activeId ? initialHistory.activeId : '';
  // A pending local-model request is a status, never a chat message. It is
  // cleared on any new state from the extension and by a watchdog, so an
  // interrupted cold load cannot leave a permanent "waiting" bubble.
  var progressTimer = null;
  var progressTick = null;
  var progressStart = 0;
  var slideActive = false;
  var slideIndex = 0;
  var slideMessages = [];
  // Local history snapshot cached for search re-renders; search text itself is
  // kept only in this webview and never persisted or sent anywhere except the
  // actions it enables.
  var currentHistory = initialHistory || { chats: [] };
  var historySearch = '';
  var activeLocked = false;
  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/\\\"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function strongParts(value) {
    var pieces = String(value).split('**');
    var html = '';
    for (var i = 0; i < pieces.length; i += 1) {
      html += (i % 2 ? '<strong>' : '') + pieces[i] + (i % 2 ? '</strong>' : '');
    }
    return html;
  }
  function formatInline(value) {
    var pieces = String(value).split(tick);
    var html = '';
    for (var i = 0; i < pieces.length; i += 1) {
      var piece = strongParts(pieces[i]).split('\\n').join('<br>');
      html += (i % 2 ? '<code>' : '') + piece + (i % 2 ? '</code>' : '');
    }
    return html;
  }
  var SHELL_LANGS = ['bash', 'sh', 'shell', 'zsh', 'ksh', 'fish', 'console',
    'terminal', 'powershell', 'ps1', 'cmd', 'bat'];
  var SHELL_PREFIXES = ['$ ', 'sudo ', 'systemctl ', 'journalctl ', 'curl ',
    'kubectl ', 'pulumi ', 'salt-call ', 'dnf ', 'rpm ', 'rm ', 'chmod ', 'ssh ',
    'chown ', 'mv ', 'cp '];
  function codeLanguage(info) {
    var raw = String(info || '').trim().split(/\\s+/)[0].toLowerCase();
    if (!raw || raw.length > 24 || !/^[a-z0-9_+#.-]+$/.test(raw)) { return 'text'; }
    return raw;
  }
  function shellSnippet(lang, code) {
    if (SHELL_LANGS.indexOf(lang) !== -1) { return true; }
    if (lang !== 'text') { return false; }
    var lines = String(code || '').split('\\n');
    for (var i = 0; i < lines.length; i += 1) {
      var line = lines[i].trim();
      if (!line || line.charAt(0) === '#' || line.charAt(0) === '/') { continue; }
      for (var j = 0; j < SHELL_PREFIXES.length; j += 1) {
        if (line.indexOf(SHELL_PREFIXES[j]) === 0) { return true; }
      }
      return false;
    }
    return false;
  }
  // Static, read-only shell risk inspector. Never executes or modifies anything;
  // it only highlights risky-looking lines and suggests safe read-only checks.
  var SHELL_RULES = [
    { label: 'destructive delete (rm -rf)', severity: 'high',
      re: /\\brm\\s+-[a-z]*[rf][a-z]*\\s+.*(?:(\\/|\\~|\\*|\\$HOME|\\.))/i,
      tip: 'Verify the exact target path first; avoid broad recursive deletes.' },
    { label: 'nftables reload (Salt owns firewall)', severity: 'high',
      re: /systemctl\\s+(?:reload|restart)\\s+nftables/i,
      tip: 'Do not manually reload nftables; let Salt manage firewall rules.' },
    { label: 'manual clamd restart (host rule)', severity: 'high',
      re: /systemctl\\s+restart\\s+clamd/i,
      tip: 'Host rule: do not restart clamd manually.' },
    { label: 'GRUB password change (host rule)', severity: 'high',
      re: /grub[^\\n]*password|set\\s+superusers/i,
      tip: 'Host rule: no GRUB password.' },
    { label: 'SSH config edit (Salt owns hardening)', severity: 'high',
      re: /sshd_config|zz-temp-password/i,
      tip: 'SSH hardening is Salt-managed; do not edit fragments directly.' },
    { label: 'remote code piped to shell', severity: 'high',
      re: /(?:curl|wget)[^\\n|]*\\|\\s*(?:sudo\\s+)?(?:ba|z|k)?sh\\b/i,
      tip: 'Inspect the downloaded script before deciding; never auto-run it.' },
    { label: 'system path write / permission widening', severity: 'high',
      re: /(?:>|>>|\\btee\\b)[^\\n]*\\/etc\\/|\\bchmod\\s+777\\b|\\bchown\\s+root\\b/i,
      tip: 'Writes to /etc or world-writable modes need explicit review.' },
    { label: 'disk / raw device operation', severity: 'high',
      re: /\\b(?:dd\\s+if=|mkfs|wipefs|fdisk|parted)\\b/i,
      tip: 'Destructive disk operations must be checked against host evidence.' },
    { label: 'privilege escalation (sudo)', severity: 'medium',
      re: /\\bsudo\\b/i,
      tip: 'Confirm the command and target; run only after review.' },
    { label: 'cluster / infrastructure mutation', severity: 'medium',
      re: /\\b(?:kubectl\\s+(?:apply|delete|edit|patch|rollout)|pulumi\\s+up)\\b/i,
      tip: 'Prefer read-only checks and preview/dry-run first.' },
    { label: 'global git identity change', severity: 'medium',
      re: /git\\s+config\\s+--global/i,
      tip: 'Avoid global git identity; use per-commit -c user.name/-c user.email.' }
  ];
  function shellRiskReport(code) {
    var text = String(code || '').slice(0, 4000);
    var items = [];
    var seen = Object.create(null);
    for (var i = 0; i < SHELL_RULES.length; i += 1) {
      var rule = SHELL_RULES[i];
      if (rule.re.test(text) && !seen[rule.label]) {
        seen[rule.label] = true;
        items.push({ label: rule.label, severity: rule.severity, tip: rule.tip });
      }
      if (items.length >= 6) { break; }
    }
    var checklist = ['Display-only analysis; never auto-run.'];
    if (items.some(function (item) { return item.severity === 'high'; })) {
      checklist.push('High-risk pattern detected — verify against host evidence before acting.');
    }
    if (/\b(?:pulumi|kubectl|salt-call|dnf|systemctl)\b/i.test(text)) {
      checklist.push('Prefer dry-run / preview: pulumi preview, kubectl --dry-run=client, salt-call test=True.');
    }
    items.forEach(function (item) { checklist.push(item.tip); });
    checklist = checklist.slice(0, 5);
    return { flagged: items.length > 0, items: items, checklist: checklist };
  }
  function formatCodeFence(info, code) {
    var lang = codeLanguage(info);
    var isShell = shellSnippet(lang, code);
    var badge = isShell
      ? '<span class="code-badge">SHELL — review / dry-run first (never auto-run)</span>'
      : '';
    var riskHtml = '';
    if (isShell) {
      var report = shellRiskReport(code);
      if (report.flagged) {
        var chips = report.items.map(function (item) {
          return '<span class="risk-chip' + (item.severity === 'high' ? ' risk-high' : '')
            + '">' + esc(item.severity.toUpperCase() + ': ' + item.label) + '</span>';
        }).join('');
        var list = report.checklist.map(function (line) {
          return '<li>' + esc(line) + '</li>';
        }).join('');
        riskHtml = '<div class="shell-risk"><div>' + chips + '</div><ul>' + list + '</ul></div>';
      }
    }
    return '<div class="code-block"><div class="code-meta"><span class="code-lang">' +
      esc(lang) + '</span>' + badge + '</div><pre><code>' + code.trim() + '</code></pre>' +
      riskHtml + '</div>';
  }
  function formatText(value, wrapAsCode) {
    var raw = String(value == null ? '' : value);
    if (wrapAsCode === true) {
      return '<pre class="wrap-as-code"><code>' + esc(raw) + '</code></pre>';
    }
    var escaped = esc(raw);
    // Quote lines are generated by the quote feature. Show them as a block
    // quote instead of literal ">" text.
    escaped = escaped.replace(/(^|\\n)(&gt;[^\\n]*(?:\\n&gt;[^\\n]*)*)/g, function (all, lead, block) {
      return lead + '<blockquote>' + block.replace(/(^|\\n)&gt;\\s?/g, '$1') + '</blockquote>';
    });
    var triple = tick + tick + tick;
    var fenceRe = new RegExp('(^|\\\\n)' + triple + '([^\\\\n]*)\\\\n([\\\\s\\\\S]*?)\\\\n?' + triple, 'g');
    var html = '';
    var last = 0;
    var match;
    while ((match = fenceRe.exec(escaped)) !== null) {
      html += formatInline(escaped.slice(last, match.index + match[1].length));
      html += formatCodeFence(match[2], match[3]);
      last = fenceRe.lastIndex;
    }
    html += formatInline(escaped.slice(last));
    return html;
  }
  function isExplainable(value) {
    var lower = String(value || '').toLowerCase();
    var markers = ['error', 'exception', 'traceback', 'failed', 'cannot',
      'undefined', 'not defined', 'code', 'function', 'def ', 'class ',
      'const ', 'import ', 'kubectl', 'npm ', 'pulumi', '=>', '{', '}'];
    for (var i = 0; i < markers.length; i += 1) {
      if (lower.includes(markers[i])) { return true; }
    }
    return false;
  }
  function post(type, payload) {
    if (vscode) { vscode.postMessage(Object.assign({ type: type }, payload || {})); }
  }
  function looksLikeCapsuleJson(text) {
    var trimmed = String(text == null ? '' : text).trim();
    return trimmed.charAt(0) === '{' && trimmed.indexOf('"schema"') !== -1
      && trimmed.indexOf('"ai-chat-capsule/v1"') !== -1;
  }
  function showCapsuleImport(prefill) {
    var box = document.getElementById('capsuleImportBox');
    var field = document.getElementById('capsuleJson');
    if (!box || !field) { return; }
    field.value = String(prefill || '');
    updateCapsulePreview(field.value);
    box.className = 'visible';
    field.focus();
  }
  function hideCapsuleImport() {
    var box = document.getElementById('capsuleImportBox');
    var field = document.getElementById('capsuleJson');
    if (box) { box.className = ''; }
    if (field) { field.value = ''; }
    capsuleImportPending = false;
    updateCapsulePreview('');
  }
  function updateCapsulePreview(text) {
    var box = document.getElementById('capsulePreview');
    if (!box) { return; }
    var trimmed = String(text == null ? '' : text).trim();
    if (!trimmed) {
      box.textContent = 'Preview: paste ai-chat-capsule/v1 JSON to inspect title and message counts (no message text is shown here).';
      return;
    }
    var parsed;
    try { parsed = JSON.parse(trimmed); } catch (e) { parsed = null; }
    if (!parsed || parsed.schema !== 'ai-chat-capsule/v1' || !parsed.chat || !Array.isArray(parsed.chat.messages)) {
      box.textContent = 'Preview: not an ai-chat-capsule/v1 chat capsule yet.';
      return;
    }
    var title = String(parsed.chat.title || 'New chat').slice(0, 80);
    if (scanSecrets(title).flagged) { title = '[possible credential — hidden]'; }
    var users = 0;
    var assistants = 0;
    parsed.chat.messages.forEach(function (m) {
      if (m && m.role === 'user') { users += 1; }
      else if (m && m.role === 'assistant') { assistants += 1; }
    });
    var sumOk = /^[a-f0-9]{64}$/i.test(String(parsed.checksum || ''));
    var sum = sumOk ? String(parsed.checksum).slice(0, 12) + '…' : 'missing/invalid (import will be blocked)';
    var count = parsed.chat.messages.length;
    var capNote = count > 160 ? ' (import caps to 160)' : '';
    box.textContent = 'Preview (local only): "' + title + '" · ' + count
      + ' messages' + capNote + ' (' + users + ' user, ' + assistants + ' assistant) · checksum ' + sum
      + '. Full checksum and secret guard are verified on import.';
  }
  function showMinding(kind) {
    var el = document.getElementById('aiMinding');
    if (!el) { return; }
    var select = document.getElementById('modelSelect');
    var model = (select && select.value) || modelName || '';
    var active = modelActive === true;
    var target = active
      ? 'sending to local loopback model (' + model + ') only'
      : 'using local offline answer only (no model request)';
    if (!kind) {
      el.textContent = 'AI reminder: review before sending. ' + (active ? 'Your text is sent' : 'If the local model is enabled, your text is sent')
        + ' to the selected loopback model only; never include secrets/credentials.';
      return;
    }
    var action = kind === 'explain' ? 'Explaining'
      : (kind === 'code' ? 'Continuing code' : 'Sending');
    el.textContent = 'AI reminder: ' + action + ' — ' + target + '. Do not include secrets/credentials; verify output before use.';
  }
  function scanSecrets(text) {
    var value = String(text == null ? '' : text).slice(0, 20000);
    var labels = [];
    for (var i = 0; i < secretRegexes.length; i += 1) {
      secretRegexes[i].regex.lastIndex = 0;
      if (secretRegexes[i].regex.test(value) && labels.indexOf(secretRegexes[i].label) === -1) {
        labels.push(secretRegexes[i].label);
      }
    }
    return { flagged: labels.length > 0, labels: labels };
  }
  function hideSecretGuard() {
    pendingAction = null;
    var box = document.getElementById('secretGuard');
    if (box) { box.className = 'secret-guard'; box.textContent = ''; }
  }
  function showSecretGuard(labels) {
    var box = document.getElementById('secretGuard');
    if (!box) { return; }
    box.innerHTML = '<div class="note">⚠ Secret guard: possible credential detected ('
      + esc(labels.join(', ')) + '). Nothing was sent. Use placeholders such as DB_HOST/DB_USER/DB_PASS;'
      + ' click "Send anyway" only if this is example text.</div>'
      + '<button id="secretAllow" class="secondary">Send anyway</button>'
      + '<button id="secretCancel" class="secondary">Cancel</button>';
    box.className = 'secret-guard visible';
    var allow = document.getElementById('secretAllow');
    if (allow) {
      allow.addEventListener('click', function () {
        var action = pendingAction;
        hideSecretGuard();
        if (action) {
          if (action.type === 'send') { showMinding('send'); }
          else if (action.type === 'explain') { showMinding('explain'); }
          else if (action.type === 'continueCode') { showMinding('code'); }
          post(action.type, Object.assign({}, action.payload, { allowSecrets: true }));
        }
      });
    }
    var cancel = document.getElementById('secretCancel');
    if (cancel) { cancel.addEventListener('click', function () { hideSecretGuard(); }); }
  }
  function guardAndPost(type, payload, guardText) {
    var scan = scanSecrets(guardText);
    if (scan.flagged) {
      pendingAction = { type: type, payload: payload };
      showSecretGuard(scan.labels);
      return;
    }
    hideSecretGuard();
    if (type === 'explain' || type === 'continueCode') {
      showMinding(type === 'continueCode' ? 'code' : 'explain');
    }
    post(type, payload);
  }
  function renderModelStatus(status) {
    var box = document.getElementById('modelStatus');
    if (!box) { return; }
    if (!status) {
      box.textContent = 'Model status: unknown (click Warm model to check).';
      box.title = '';
      return;
    }
    var time = String(status.checkedAt || '').slice(11, 19);
    var text;
    if (status.reachable === false) { text = 'Model status: unreachable on loopback'; }
    else if (!status.installed) { text = 'Model status: not installed (no download attempted)'; }
    else if (status.resident) { text = 'Model status: resident in Ollama (ready)'; }
    else { text = 'Model status: installed, not loaded (first reply needs a cold load)'; }
    var latency = '';
    if (Number.isFinite(status.lastLatencyMs) && status.lastLatencyMs > 0) {
      var seconds = (status.lastLatencyMs / 1000).toFixed(1);
      latency = ' · last reply ' + seconds + 's (' + (status.lastLatencyOutcome || 'ok') + ')';
    }
    box.textContent = text + latency + (time ? ' · checked ' + time + ' UTC' : '');
    box.title = status.model + (status.error ? ' · ' + status.error : '')
      + (status.expiresAt ? ' · resident until ' + status.expiresAt : '');
  }
  function applyBodyClasses() {
    document.body.className = (easyRead ? 'easy-read ' : '') + (slideActive ? 'slides-open' : '');
  }
  function renderEasyRead() {
    applyBodyClasses();
    var button = document.getElementById('easyRead');
    if (!button) { return; }
    button.textContent = easyRead ? 'Easy read: on' : 'Easy read';
    button.setAttribute('aria-pressed', easyRead ? 'true' : 'false');
  }
  function setContinue(visible) {
    var bar = document.getElementById('continueBar');
    if (bar) { bar.className = visible ? 'continue-bar visible' : 'continue-bar'; }
  }
  function setBusy(active) {
    var ids = ['send', 'explain', 'continueCode', 'continue', 'modelToggle', 'modelSelect', 'warmModel'];
    for (var i = 0; i < ids.length; i += 1) {
      var control = document.getElementById(ids[i]);
      if (control) { control.disabled = !!active; }
    }
  }
  function setProgress(active, label, text, cancelable) {
    var bar = document.getElementById('modelProgress');
    if (!bar) { return; }
    if (progressTimer) { clearTimeout(progressTimer); progressTimer = null; }
    if (progressTick) { clearInterval(progressTick); progressTick = null; }
    setBusy(!!active);
    if (!active) {
      bar.className = 'model-progress';
      bar.textContent = '';
      return;
    }
    bar.innerHTML = '<span class="label">' + esc(label || 'LOCAL MODEL — loading') +
      '</span><span class="note">' + esc(text || 'Waiting for the installed loopback model.') +
      '</span><span class="note" id="modelElapsed">0s elapsed</span>' +
      (cancelable === false ? '' : '<button id="cancelRequest" class="secondary" title="Abort the in-flight loopback model request">Cancel request</button>');
    bar.className = 'model-progress visible';
    var cancelButton = document.getElementById('cancelRequest');
    if (cancelButton) {
      cancelButton.addEventListener('click', function () {
        cancelButton.disabled = true;
        post('cancelRequest');
      });
    }
    progressStart = Date.now();
    progressTick = setInterval(function () {
      var elapsed = document.getElementById('modelElapsed');
      if (elapsed) { elapsed.textContent = Math.round((Date.now() - progressStart) / 1000) + 's elapsed'; }
    }, 1000);
    // Safety net: if the extension host is lost mid-request, no reply or
    // history update will arrive. Never leave the panel saying "waiting".
    progressTimer = setTimeout(function () {
      if (bar.className.indexOf('visible') === -1) { return; }
      setProgress(false);
      add('assistant', 'The local-model request did not return before the UI watchdog. '
        + 'Reload the window and retry, or switch back to offline answers.',
        'LOCAL MODEL — no response', []);
    }, 20 * 60 * 1000);
  }
  function copyToClipboard(text, button) {
    function done(ok) {
      if (!button) { return; }
      button.textContent = ok ? 'Copied ✓' : 'Copy failed';
      setTimeout(function () { button.textContent = 'Copy code'; }, 1800);
    }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(function () { done(true); },
        function () { done(fallbackCopy(text)); });
      return;
    }
    done(fallbackCopy(text));
  }
  function fallbackCopy(text) {
    try {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(area);
      return ok;
    } catch (e) { return false; }
  }
  function add(role, text, label, hints, action, actionLabel) {
    var box = document.createElement('div');
    box.className = 'msg ' + role;
    var who = role === 'user' ? 'You' : 'Assistant';
    var sourceIndex = explainSources.length;
    var sourceText = String(text == null ? '' : text);
    var wrapped = wrappedSources[sourceIndex] === true;
    explainSources.push(sourceText);
    var html = '<span class="who">' + esc(who) + '</span>';
    if (label) { html += '<span class="label">' + esc(label) + '</span>'; }
    html += '<div class="msg-body">' + formatText(sourceText, wrapped) + '</div>';
    if (hints && hints.length) {
      html += '<ul>';
      hints.forEach(function (hint) { html += '<li>' + esc(hint) + '</li>'; });
      html += '</ul>';
    }
    if (role === 'assistant' && isExplainable(text)) {
      html += '<button class="explain" data-explain="' + sourceIndex +
        '" title="Explain this code or error in detail with the installed model when enabled, otherwise labelled offline notes">Explain</button>';
    }
    html += '<button class="quote" data-quote="' + sourceIndex +
      '" title="Insert this message into the composer as a Markdown quote">Quote</button>';
    if (role === 'assistant' && String(text || '').indexOf(tick + tick + tick) !== -1) {
      html += '<button class="copy-code" data-copy="' + sourceIndex +
        '" title="Copy the first fenced code block to the clipboard (no file changes)">Copy code</button>';
    }
    if (role === 'assistant') {
      html += '<button class="wrap-code" title="Display-only toggle: wrap this reply as one Markdown code block (does not change history or model input)">'
        + (wrapped ? 'Show formatted reply' : 'Wrap as code block') + '</button>';
      html += '<button class="insert" data-insert="cursor" data-source="' + sourceIndex +
        '" title="Explicit action: insert this reply at the active editor cursor">Insert at cursor</button>';
      html += '<button class="replace" data-insert="replace" data-source="' + sourceIndex +
        '" title="Explicit action: replace the current editor selection with this reply">Replace selection</button>';
    }
    if (action === 'useFastModel') {
      html += '<button class="model-action" data-action="useFastModel" title="Switch aiChat.adapter.model to the installed 0.5B model only; does not enable the adapter or download">'
        + esc(actionLabel || 'Use 0.5B instead') + '</button>';
    }
    box.innerHTML = html;
    var modelAction = box.querySelector('button.model-action');
    if (modelAction) {
      modelAction.addEventListener('click', function () {
        post('setFastModel');
      });
    }
    var wrapButton = box.querySelector('button.wrap-code');
    if (wrapButton) {
      wrapButton.addEventListener('click', function () {
        var next = wrappedSources[sourceIndex] !== true;
        wrappedSources[sourceIndex] = next;
        var body = box.querySelector('.msg-body');
        if (body) { body.innerHTML = formatText(sourceText, next); }
        wrapButton.textContent = next ? 'Show formatted reply' : 'Wrap as code block';
      });
    }
    var insertButton = box.querySelector('button.insert');
    if (insertButton) {
      insertButton.addEventListener('click', function () {
        post('insertIntoEditor', { text: explainSources[sourceIndex], mode: 'cursor' });
      });
    }
    var replaceButton = box.querySelector('button.replace');
    if (replaceButton) {
      replaceButton.addEventListener('click', function () {
        post('insertIntoEditor', { text: explainSources[sourceIndex], mode: 'replace' });
      });
    }
    var copyButton = box.querySelector('button.copy-code');
    if (copyButton) {
      copyButton.addEventListener('click', function () {
        var raw = String(explainSources[sourceIndex] || '');
        var parts = raw.split(tick + tick + tick);
        var code = parts.length > 2 ? parts[1].replace(/^[^\\n]*\\n/, '').trim() : '';
        if (!code) { return; }
        copyToClipboard(code, copyButton);
      });
    }
    var explainButton = box.querySelector('button.explain');
    if (explainButton) {
      explainButton.addEventListener('click', function () {
        var source = String(explainSources[sourceIndex] || '');
        guardAndPost('explain', { text: source }, source);
      });
    }
    var quoteButton = box.querySelector('button.quote');
    if (quoteButton) {
      quoteButton.addEventListener('click', function () {
        var prompt = document.getElementById('prompt');
        if (!prompt || activeLocked) { return; }
        var raw = String(explainSources[sourceIndex] || '').trim();
        if (raw.length > 800) { raw = raw.slice(0, 797) + '…'; }
        var quoted = raw.split('\\n').slice(0, 10).map(function (line) {
          return '> ' + line.trim();
        }).join('\\n');
        prompt.value = (prompt.value ? prompt.value.replace(/\\s+$/, '') + '\\n\\n' : '') + quoted;
        prompt.focus();
        if (typeof prompt.setSelectionRange === 'function') {
          prompt.setSelectionRange(prompt.value.length, prompt.value.length);
        }
      });
    }
    document.getElementById('messages').appendChild(box);
    var area = document.getElementById('messages');
    area.scrollTop = area.scrollHeight;
  }
  function activeFromHistory(state) {
    var chats = state && Array.isArray(state.chats) ? state.chats : [];
    for (var i = 0; i < chats.length; i += 1) {
      if (chats[i].id === state.activeId) { return chats[i]; }
    }
    return null;
  }
  function renderSlideState(state) {
    var active = activeFromHistory(state);
    var wasActive = slideActive;
    activeChatId = active ? active.id : '';
    slideActive = !!(active && active.is_slide === true);
    if (slideActive && !wasActive) { resetSlideHint(); }
    applyBodyClasses();
    var button = document.getElementById('makeSlide');
    if (button) {
      button.textContent = slideActive ? 'Slides open' : 'Make slide';
      button.className = slideActive ? 'on' : 'secondary';
      button.title = slideActive
        ? 'Slide deck is open on the left; click to close it'
        : 'Slide this chat out from the left';
    }
    renderSlideDeck(state);
  }
  // The overview strip is a row of numbered buttons built only from the local
  // slide list. Clicking one jumps straight to that slide; the current button
  // is highlighted so the reader always knows where they are.
  function renderOverview() {
    var bar = document.getElementById('slideOverview');
    if (!bar) { return; }
    if (!slideMessages.length) { bar.innerHTML = ''; return; }
    bar.innerHTML = slideMessages.map(function (item, i) {
      var snippet = String(item.text || '').replace(/\s+/g, ' ').trim().slice(0, 28);
      if (!snippet) {
        snippet = item.label || (item.role === 'user' ? 'You' : 'Assistant');
      }
      return '<button type="button" data-slide-index="' + i + '" title="' +
        esc(String(item.text || '').slice(0, 120)) + '">' +
        '<span class="num">' + (i + 1) + '</span>' +
        '<span class="snippet">' + esc(snippet) + '</span>' +
        '</button>';
    }).join('');
    Array.prototype.forEach.call(bar.querySelectorAll('button[data-slide-index]'),
      function (button) {
        button.addEventListener('click', function () {
          hideSlideHint();
          showSlide(parseInt(button.getAttribute('data-slide-index'), 10));
        });
      });
    updateOverview();
  }
  function updateOverview() {
    var bar = document.getElementById('slideOverview');
    if (!bar) { return; }
    var buttons = bar.querySelectorAll('button[data-slide-index]');
    for (var i = 0; i < buttons.length; i += 1) {
      if (i === slideIndex) { buttons[i].classList.add('current'); }
      else { buttons[i].classList.remove('current'); }
    }
  }
  // The shortcut line is teaching text. Once the reader actually navigates a
  // slide it has served its purpose, so it is hidden until the deck is opened
  // again. This never touches the slide keys themselves or any stored state.
  function setSlideHintHidden(hidden) {
    var hint = document.getElementById('slideHint');
    if (!hint || !hint.classList) { return; }
    if (hidden) { hint.classList.add('hidden'); }
    else { hint.classList.remove('hidden'); }
  }
  function hideSlideHint() { setSlideHintHidden(true); }
  function resetSlideHint() { setSlideHintHidden(false); }
  // A thin high-contrast progress bar repeats the counter in a scannable form.
  // It is derived from the current index and the local slide list only.
  function updateSlideProgress() {
    var total = slideMessages.length;
    var fill = document.getElementById('slideProgressFill');
    var bar = document.getElementById('slideProgress');
    if (fill) { fill.style.width = (total ? (((slideIndex + 1) / total) * 100) : 0) + '%'; }
    if (bar) {
      // Keep now inside [min, max] even for an empty deck; a 0/0/0 range is
      // valid, while 1/1/0 would report a value below the minimum.
      bar.setAttribute('aria-valuemin', total ? '1' : '0');
      bar.setAttribute('aria-valuemax', String(total));
      bar.setAttribute('aria-valuenow', String(total ? slideIndex + 1 : 0));
    }
  }
  function showSlide(index) {
    var counter = document.getElementById('slideCounter');
    var box = document.getElementById('slideContent');
    if (!slideMessages.length) {
      if (box) { box.textContent = 'No messages in this chat yet.'; }
      if (counter) { counter.textContent = 'No slides'; }
      updateOverview();
      updateSlideProgress();
      return;
    }
    slideIndex = Math.max(0, Math.min(index, slideMessages.length - 1));
    updateOverview();
    updateSlideProgress();
    var item = slideMessages[slideIndex];
    if (box) {
      var html = '<div class="who">' +
        esc(item.role === 'user' ? 'You' : 'Assistant') + '</div>';
      if (item.label) { html += '<div class="label">' + esc(item.label) + '</div>'; }
      html += '<div>' + formatText(item.text) + '</div>';
      if (item.hints && item.hints.length) {
        html += '<ul>';
        item.hints.forEach(function (hint) { html += '<li>' + esc(hint) + '</li>'; });
        html += '</ul>';
      }
      box.innerHTML = html;
    }
    if (counter) { counter.textContent = 'Slide ' + (slideIndex + 1) + ' / ' + slideMessages.length; }
  }
  function renderSlideDeck(state) {
    var active = activeFromHistory(state);
    var on = !!(active && active.is_slide === true);
    slideMessages = [];
    if (on && active && Array.isArray(active.messages)) {
      active.messages.forEach(function (message) {
        slideMessages.push({
          role: message.role === 'user' ? 'user' : 'assistant',
          text: String(message.text || ''),
          label: String(message.label || ''),
          hints: Array.isArray(message.hints) ? message.hints : []
        });
      });
    }
    renderOverview();
    showSlide(0);
  }
  function renderMessagesFromHistory(state) {
    var box = document.getElementById('messages');
    box.innerHTML = '';
    explainSources = [];
    var active = activeFromHistory(state);
    if (!active || !Array.isArray(active.messages)) { return; }
    active.messages.forEach(function (message) {
      add(message.role === 'user' ? 'user' : 'assistant',
        message.text || '', message.label || '', message.hints || []);
    });
  }
  // Search runs only over the local history snapshot already held in memory.
  // It never reads a file, a network endpoint or a stored credential.
  function matchesSearch(chat, query) {
    if (!query) { return true; }
    var needle = query.toLowerCase();
    if (String(chat.title || '').toLowerCase().includes(needle)) { return true; }
    var messages = Array.isArray(chat.messages) ? chat.messages : [];
    for (var i = 0; i < messages.length; i += 1) {
      if (String(messages[i].text || '').toLowerCase().includes(needle)) { return true; }
      if (String(messages[i].label || '').toLowerCase().includes(needle)) { return true; }
    }
    return false;
  }
  // Highlight is applied to escaped slices, so a chat title containing HTML
  // can never introduce markup while the matched text is marked.
  function highlightTitle(value, query) {
    var text = String(value == null ? '' : value);
    if (!query) { return esc(text); }
    var lower = text.toLowerCase();
    var needle = query.toLowerCase();
    var html = '';
    var cursor = 0;
    var at = lower.indexOf(needle);
    while (at >= 0) {
      html += esc(text.slice(cursor, at));
      html += '<mark>' + esc(text.slice(at, at + needle.length)) + '</mark>';
      cursor = at + needle.length;
      at = lower.indexOf(needle, cursor);
    }
    return html + esc(text.slice(cursor));
  }
  // The action buttons live inside a nested .chat-actions span, so walk up to
  // the containing chat row instead of assuming the button is a direct child.
  function chatItemOf(button) {
    var node = button;
    while (node && node !== document.body) {
      if (node.classList && node.classList.contains('chat-item')) { return node; }
      node = node.parentNode;
    }
    return null;
  }
  function startRename(button) {
    var id = button.getAttribute('data-rename');
    var item = chatItemOf(button);
    var select = item ? item.querySelector('button.chat-select') : null;
    if (!select) { return; }
    var input = document.createElement('input');
    input.className = 'rename-input';
    input.type = 'text';
    input.maxLength = 80;
    input.value = select.getAttribute('data-raw-title') || select.textContent;
    input.setAttribute('aria-label', 'New chat title');
    select.parentNode.replaceChild(input, select);
    input.focus();
    input.select();
    var finished = false;
    function finish(save) {
      if (finished) { return; }
      finished = true;
      var value = input.value.trim();
      if (save && value) { post('renameChat', { id: id, title: value }); }
      else { renderHistory(currentHistory); }
    }
    input.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') { event.preventDefault(); finish(true); }
      else if (event.key === 'Escape') { event.preventDefault(); finish(false); }
    });
    input.addEventListener('blur', function () { finish(true); });
  }
  // Lock is read-only mode for the active conversation. It disables composer
  // input, Send, Explain, Clear, Continue and topic chips, and shows a visible
  // bar. Search, rename, export, slides and hints still work. The extension
  // enforces the same rule so a stale webview cannot add turns either.
  function applyLockState(state) {
    var active = activeFromHistory(state);
    activeLocked = !!(active && active.locked === true);
    var currentTitle = document.getElementById('currentTitle');
    if (currentTitle) {
      currentTitle.textContent = active ? String(active.title || 'New chat') : 'New chat';
    }
    var prompt = document.getElementById('prompt');
    if (prompt) {
      prompt.disabled = activeLocked;
      prompt.placeholder = activeLocked
        ? 'Conversation locked — unlock to type'
        : 'Ask about Kubernetes state, TypeScript, Python, algorithms, frameworks…';
    }
    ['send', 'explain', 'clear', 'continue', 'cancelContinue'].forEach(function (id) {
      var element = document.getElementById(id);
      if (element) { element.disabled = activeLocked; }
    });
    Array.prototype.forEach.call(document.querySelectorAll('button.topic'), function (button) {
      button.disabled = activeLocked;
    });
    var lockButton = document.getElementById('lockChat');
    if (lockButton) {
      lockButton.textContent = activeLocked ? 'Unlock chat' : 'Lock chat';
      lockButton.title = activeLocked ? 'Unlock this conversation' : 'Lock this conversation (read only)';
      lockButton.setAttribute('aria-pressed', activeLocked ? 'true' : 'false');
    }
    var bar = document.getElementById('lockedBar');
    if (bar) { bar.className = activeLocked ? 'locked-bar visible' : 'locked-bar'; }
  }
  function renderHistory(state) {
    var list = document.getElementById('historyList');
    currentHistory = state || { chats: [] };
    renderSlideState(currentHistory);
    applyLockState(currentHistory);
    var prov = document.getElementById('capsuleProvenance');
    if (prov) {
      var active = activeFromHistory(currentHistory);
      var sum = active && /^[a-f0-9]{64}$/i.test(String(active.importedChecksum || ''))
        ? String(active.importedChecksum).slice(0, 12) + '…' : '';
      prov.textContent = sum
        ? 'Imported chat capsule · checksum ' + sum + ' · stored chat text, not live host evidence.'
        : '';
    }
    var chats = Array.isArray(currentHistory.chats) ? currentHistory.chats : [];
    var shown = chats.filter(function (chat) { return matchesSearch(chat, historySearch); });
    var count = document.getElementById('historyCount');
    if (count) {
      count.textContent = historySearch
        ? shown.length + ' of ' + chats.length + ' chats'
        : chats.length + ' chats';
    }
    if (!shown.length) {
      list.innerHTML = '<div class="history-note">' +
        (chats.length ? 'No chats match this search.' : 'No chats yet. Use + New chat.') + '</div>';
      return;
    }
    list.innerHTML = shown.map(function (chat) {
      var active = chat.id === state.activeId;
      var isSlide = chat.is_slide === true;
      var isLocked = chat.locked === true;
      var title = String(chat.title || 'New chat');
      var stamp = String(chat.updatedAt || '').slice(11, 16);
      var toggle = isSlide
        ? '<button class="slide-toggle" data-slide="' + esc(chat.id) +
          '" aria-pressed="true" title="Slide mode on — click to turn off">slide on</button>'
        : '';
      return '<div class="chat-item' + (active ? ' active' : '') +
          (isSlide ? ' slide-on' : '') + '">' +
        '<button class="chat-select secondary" data-chat="' + esc(chat.id) +
          '" data-raw-title="' + esc(title) + '" title="' + esc(title) + '">' +
          highlightTitle(title, historySearch) + '</button>' +
        toggle +
        '<span class="stamp">' + esc(stamp) + '</span>' +
        '<span class="chat-actions">' +
        '<button class="icon" data-rename="' + esc(chat.id) +
          '" aria-label="Rename chat" title="Rename chat">✎</button>' +
        '<button class="icon" data-export="' + esc(chat.id) +
          '" aria-label="Open chat as Markdown" title="Open as untitled Markdown">MD</button>' +
        '<button class="icon" data-export-capsule="' + esc(chat.id) +
          '" aria-label="Export chat capsule" title="Export checksummed chat capsule (JSON)">⇩</button>' +
        '<button class="icon" data-lock="' + esc(chat.id) +
          '" aria-label="' + (isLocked ? 'Unlock conversation' : 'Lock conversation') +
          '" title="' + (isLocked ? 'Unlock conversation' : 'Lock conversation (read only)') +
          '">' + (isLocked ? '🔓' : '🔒') + '</button>' +
        '<button class="icon" data-delete="' + esc(chat.id) +
          '" aria-label="Delete chat" title="Delete chat">🗑</button>' +
        '</span>' +
        '</div>';
    }).join('');
    Array.prototype.forEach.call(list.querySelectorAll('button.chat-select'), function (button) {
      button.addEventListener('click', function () {
        post('selectChat', { id: button.getAttribute('data-chat') });
      });
    });
    Array.prototype.forEach.call(list.querySelectorAll('button[data-delete]'), function (button) {
      button.addEventListener('click', function () {
        post('deleteChat', { id: button.getAttribute('data-delete') });
      });
    });
    Array.prototype.forEach.call(list.querySelectorAll('button[data-slide]'), function (button) {
      button.addEventListener('click', function () {
        post('toggleSlide', { id: button.getAttribute('data-slide') });
      });
    });
    Array.prototype.forEach.call(list.querySelectorAll('button[data-rename]'), function (button) {
      button.addEventListener('click', function () { startRename(button); });
    });
    Array.prototype.forEach.call(list.querySelectorAll('button[data-export]'), function (button) {
      button.addEventListener('click', function () {
        post('exportChat', { id: button.getAttribute('data-export') });
      });
    });
    Array.prototype.forEach.call(list.querySelectorAll('button[data-export-capsule]'), function (button) {
      button.addEventListener('click', function () {
        post('exportChatCapsule', { id: button.getAttribute('data-export-capsule') });
      });
    });
    Array.prototype.forEach.call(list.querySelectorAll('button[data-lock]'), function (button) {
      button.addEventListener('click', function () {
        post('toggleLock', { id: button.getAttribute('data-lock') });
      });
    });
  }
  function renderModel() {
    var short = String(modelName || '').split('/').pop();
    document.getElementById('badge').textContent = modelActive
      ? 'LOCAL MODEL — ' + short
      : 'OFFLINE SAMPLE — not a live model';
    document.getElementById('modelToggle').textContent = modelActive
      ? 'Use offline answers'
      : 'Use installed model';
    document.getElementById('modelNote').textContent = modelActive
      ? 'Installed model selected. ' + short + ' via loopback only; /api/tags is checked before each chat. Explain sends your input to this model for a long answer; a cold reply may take several minutes.'
      : 'Offline answers selected. Choose a model above, then click Use installed model to let Explain send your input to it for a long answer.';
    var select = document.getElementById('modelSelect');
    if (select) {
      var options = modelOptions.length ? modelOptions : [{ id: modelName, label: short }];
      select.innerHTML = options.map(function (item) {
        return '<option value="' + esc(item.id) + '"' + (item.id === modelName ? ' selected' : '') + '>' + esc(item.label) + '</option>';
      }).join('');
    }
    var explainButton = document.getElementById('explain');
    if (explainButton) {
      explainButton.title = modelActive
        ? 'Send this input to the selected installed model for a long, detailed explanation'
        : 'Explain pasted code or an error offline; enable the installed model for a long model explanation';
    }
    showMinding();
  }
  function renderTopics() {
    document.getElementById('topics').innerHTML = topics.map(function (item) {
      return '<button class="topic' + (item.id === topic ? ' active' : '') + '" data-topic="' +
        esc(item.id) + '">' + esc(item.label) + '</button>';
    }).join('');
    Array.prototype.forEach.call(document.querySelectorAll('button.topic'), function (button) {
      button.addEventListener('click', function () {
        if (activeLocked) { return; }
        topic = button.getAttribute('data-topic');
        renderTopics();
        setContinue(false);
        post('topic', { topic: topic });
      });
    });
  }
  var FEATURE_IDS = ['hints', 'quote', 'explain', 'slides', 'history', 'localModel', 'easyRead', 'context'];
  function applyFeatures(features) {
    var source = features || {};
    FEATURE_IDS.forEach(function (id) {
      document.body.classList.toggle('no-' + id, source[id] === false);
    });
  }
  function renderContext(state) {
    applyFeatures(state.features);
    var k = state.kubernetes || {};
    document.getElementById('context').innerHTML =
      '<div><code>' + esc(k.cluster || '') + '</code></div>' +
      '<div>Namespace <code>' + esc(k.namespace || '') + '</code> · Deployment <code>' + esc(k.deployment || '') + '</code></div>' +
      '<div>Stack <code>' + esc(k.stack || '') + '</code> · Project <code>' + esc(k.project || '') + '</code></div>' +
      '<div class="note">' + esc(k.gotcha || '') + '</div>';
    document.getElementById('meta').textContent =
      'Source: ' + (state.source || 'sample') + '. ' + (state.label || '') +
      '. Updated ' + (state.updatedAt || 'unknown') + '.';
    modelActive = !!state.modelActive;
    if (typeof state.modelName === 'string') { modelName = state.modelName; }
    if (Array.isArray(state.modelOptions)) { modelOptions = state.modelOptions; }
    renderModel();
  }
  document.getElementById('send').addEventListener('click', function () {
    if (activeLocked) { return; }
    var input = document.getElementById('prompt');
    var message = input.value.trim();
    if (!message) { return; }
    if (looksLikeCapsuleJson(message)) {
      hideSecretGuard();
      showCapsuleImport(message);
      input.value = '';
      add('assistant', 'Detected chat capsule JSON. Review it and click "Import into chat" '
        + '(or "Choose file…"); nothing was sent to the model.',
        'CHAT CAPSULE — ready to import', []);
      return;
    }
    var scan = scanSecrets(message);
    if (scan.flagged) {
      pendingAction = { type: 'send', payload: { message: message, topic: topic } };
      showSecretGuard(scan.labels);
      return;
    }
    hideSecretGuard();
    showMinding('send');
    add('user', message, '', []);
    input.value = '';
    setContinue(false);
    post('send', { message: message, topic: topic });
  });
  document.getElementById('hints').addEventListener('click', function () { post('getHints'); });
  document.getElementById('autoConfig').addEventListener('click', function () { post('autoConfig'); });
  document.getElementById('footerOpen').addEventListener('click', function () { post('openChat'); });
  document.getElementById('footerReload').addEventListener('click', function () { post('reloadWindow'); });
  document.getElementById('easyRead').addEventListener('click', function () {
    easyRead = !easyRead;
    renderEasyRead();
    post('easyRead', { enabled: easyRead });
  });
  document.getElementById('explain').addEventListener('click', function () {
    if (activeLocked) { return; }
    var text = document.getElementById('prompt').value.trim();
    if (!text) { return; }
    setContinue(false);
    guardAndPost('explain', { text: text }, text);
  });
  document.getElementById('continueCode').addEventListener('click', function () {
    if (activeLocked) { return; }
    var text = document.getElementById('prompt').value.trim();
    if (!text) { return; }
    setContinue(false);
    guardAndPost('continueCode', { text: text }, text);
  });
  document.getElementById('warmModel').addEventListener('click', function () {
    post('warmModel');
  });
  document.getElementById('diagnostics').addEventListener('click', function () {
    post('diagnostics');
  });
  function renderPresets() {
    var box = document.getElementById('presets');
    if (!box) { return; }
    box.textContent = '';
    if (!Array.isArray(promptPresets)) { return; }
    promptPresets.forEach(function (preset) {
      var button = document.createElement('button');
      button.className = 'preset';
      button.textContent = preset.label;
      button.title = 'Fill the composer with a local example: ' + preset.text.slice(0, 160);
      button.addEventListener('click', function () {
        if (activeLocked) { return; }
        var input = document.getElementById('prompt');
        if (!input) { return; }
        input.value = String(preset.text || '');
        input.focus();
        if (typeof input.setSelectionRange === 'function') {
          input.setSelectionRange(input.value.length, input.value.length);
        }
      });
      box.appendChild(button);
    });
  }
  document.getElementById('modelToggle').addEventListener('click', function () {
    post('toggleModel', { enabled: !modelActive });
  });
  document.getElementById('modelSelect').addEventListener('change', function (event) {
    post('setModel', { model: event.target.value });
  });
  document.getElementById('continue').addEventListener('click', function () {
    setContinue(false);
    post('continue');
  });
  document.getElementById('cancelContinue').addEventListener('click', function () {
    setContinue(false);
    post('cancelContinue');
  });
  document.getElementById('clear').addEventListener('click', function () {
    setContinue(false);
    post('clearChat');
  });
  document.getElementById('lockChat').addEventListener('click', function () {
    setContinue(false);
    post('toggleLock', { id: activeChatId });
  });
  document.getElementById('unlockHere').addEventListener('click', function () {
    post('toggleLock', { id: activeChatId });
  });
  document.getElementById('newChat').addEventListener('click', function () {
    setContinue(false);
    post('newChat');
  });
  document.getElementById('capsuleJson').addEventListener('input', function (event) {
    updateCapsulePreview(event.target.value);
  });
  document.getElementById('importCapsule').addEventListener('click', function () {
    setContinue(false);
    showCapsuleImport('');
  });
  document.getElementById('capsuleImportText').addEventListener('click', function () {
    var field = document.getElementById('capsuleJson');
    var text = field ? field.value.trim() : '';
    if (!text) { return; }
    hideSecretGuard();
    capsuleImportPending = true;
    post('importCapsuleText', { text: text });
  });
  document.getElementById('capsuleImportFile').addEventListener('click', function () {
    hideSecretGuard();
    capsuleImportPending = true;
    post('importChatCapsule');
  });
  document.getElementById('capsuleImportCancel').addEventListener('click', function () {
    hideCapsuleImport();
  });
  document.getElementById('chatSearch').addEventListener('input', function (event) {
    historySearch = event.target.value || '';
    renderHistory(currentHistory);
  });
  document.getElementById('makeSlide').addEventListener('click', function () {
    setContinue(false);
    if (slideActive) { post('toggleSlide', { id: activeChatId }); }
    else { post('makeSlide'); }
  });
  document.getElementById('slidePrev').addEventListener('click', function () {
    hideSlideHint();
    showSlide(slideIndex - 1);
  });
  document.getElementById('slideNext').addEventListener('click', function () {
    hideSlideHint();
    showSlide(slideIndex + 1);
  });
  document.getElementById('slideClose').addEventListener('click', function () {
    if (slideActive) { post('toggleSlide', { id: activeChatId }); }
  });
  // Keyboard controls work only while the deck is open, and never while the
  // reader is typing in the composer so arrow keys still move the caret.
  document.addEventListener('keydown', function (event) {
    var search = document.getElementById('chatSearch');
    if (event.key === 'Escape' && search && document.activeElement === search && search.value) {
      event.preventDefault();
      search.value = '';
      historySearch = '';
      renderHistory(currentHistory);
      return;
    }
    if (!slideActive) { return; }
    var tag = event.target && event.target.tagName
      ? String(event.target.tagName).toUpperCase() : '';
    if (tag === 'TEXTAREA' || tag === 'INPUT') { return; }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      hideSlideHint();
      showSlide(slideIndex + 1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      hideSlideHint();
      showSlide(slideIndex - 1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      hideSlideHint();
      showSlide(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      hideSlideHint();
      showSlide(slideMessages.length - 1);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      post('toggleSlide', { id: activeChatId });
    }
  });
  window.addEventListener('message', function (event) {
    var message = event.data;
    if (!message) { return; }
    if (message.type === 'progress') {
      setProgress(message.active !== false, message.label || '', message.answer || '');
    } else if (message.type === 'snapshot') {
      setProgress(false);
      renderContext(message.state || {});
    } else if (message.type === 'history') {
      setProgress(false);
      if (capsuleImportPending) { hideCapsuleImport(); }
      renderHistory(message.history || {});
      renderMessagesFromHistory(message.history || {});
    } else if (message.type === 'reply') {
      setProgress(false);
      var reply = message.reply || {};
      if (message.persisted !== true) {
        add('assistant', reply.answer || '', reply.label || '', reply.hints || []);
      }
      setContinue(!!reply.continueAvailable);
    } else if (message.type === 'notice') {
      setProgress(false);
      if (capsuleImportPending && message.label && message.label.indexOf('CHAT CAPSULE') !== -1) {
        capsuleImportPending = false;
      }
      add('assistant', message.answer || '', message.label || '', message.hints || [],
        message.action, message.actionLabel);
    } else if (message.type === 'prefill') {
      var input = document.getElementById('prompt');
      if (input) {
        var text = String(message.text || '');
        if (text) {
          input.value = text;
          input.focus();
          input.selectionStart = input.selectionEnd = input.value.length;
        } else {
          input.focus();
        }
      }
    } else if (message.type === 'modelStatus') {
      renderModelStatus(message.status || null);
    } else if (message.type === 'diagnostics') {
      var diag = document.getElementById('diagnosticsBox');
      if (diag) {
        var report = message.report || {};
        var lines = ['LOCAL DIAGNOSTICS — ' + String(report.generatedAt || 'unknown')];
        lines.push('Adapter enabled: ' + (report.enabled === true ? 'yes' : 'no (offline)'));
        lines.push('Loopback: ' + String(report.host || '127.0.0.1') + ':' + String(report.port || 11434));
        lines.push('Model: ' + String(report.model || ''));
        lines.push('Explain tokens: ' + String(report.explainPredict || 'auto'));
        lines.push('Timeouts: ' + String(report.timeoutMs || 900000) + ' ms generate / '
          + String(report.readinessTimeoutMs || 15000) + ' ms status');
        lines.push('Readiness: ' + String(report.readiness || 'unknown'));
        lines.push('Last error: ' + String(report.lastError || 'none'));
        lines.push('Last latency: ' + String(report.lastLatency || 'none'));
        lines.push('Local history: ' + String(report.history || 'unknown'));
        lines.push('No tokens, credentials, files or external hosts are read or shown.');
        diag.textContent = lines.join('\\n');
        diag.className = 'diagnostics visible';
      }
    } else if (message.type === 'clearContinue') {
      setContinue(false);
    } else if (message.type === 'easyReadState') {
      easyRead = message.enabled === true;
      renderEasyRead();
    }
  });
  renderEasyRead();
  renderTopics();
  renderPresets();
  renderContext(initial);
  renderHistory(initialHistory);
  renderMessagesFromHistory(initialHistory);
  post('ready');
})();
`;

function jsonForScript(value) {
    return JSON.stringify(value)
        .replace(/</g, '\\u003c')
        .replace(/>/g, '\\u003e')
        .replace(/&/g, '\\u0026')
        .replace(/\u2028/g, '\\u2028')
        .replace(/\u2029/g, '\\u2029');
}

function featureClasses(features) {
    const ids = ['hints', 'quote', 'explain', 'slides', 'history', 'localModel', 'easyRead', 'context'];
    const source = features || {};
    return ids.filter((id) => source[id] === false).map((id) => 'no-' + id).join(' ');
}

function renderChatHtml(state, cspSource, history, easyRead) {
    const nonce = crypto.randomBytes(16).toString('base64');
    const source = typeof cspSource === 'string' && cspSource
        ? cspSource
        : 'vscode-webview-resource:';
    const csp = "default-src 'none'; img-src " + source + " data:; style-src 'nonce-" + nonce +
        "'; script-src 'nonce-" + nonce + "';";
    const initialHistory = history || { activeId: '', chats: [] };
    const script = SCRIPT
        .replace('__INITIAL_JSON__', jsonForScript(state))
        .replace('__TOPICS_JSON__', jsonForScript(TOPICS))
        .replace('__HISTORY_JSON__', jsonForScript(initialHistory))
        .replace('__EASY_READ_JSON__', easyRead === true ? 'true' : 'false')
        .replace('__SECRET_PATTERNS_JSON__', jsonForScript(
            SECRET_PATTERNS.map((pattern) => ({ label: pattern.label, source: pattern.source }))
        ))
        .replace('__PRESETS_JSON__', jsonForScript(PROMPT_PRESETS));
    return [
        '<!DOCTYPE html>',
        '<html lang="en">',
        '<head>',
        '<meta charset="UTF-8">',
        '<meta http-equiv="Content-Security-Policy" content="' + csp + '">',
        '<title>AI Chat Assistant</title>',
        '<style nonce="' + nonce + '">' + STYLE + '</style>',
        '</head>',
        '<body class="' + escHtml(featureClasses(state.features)) + '">',
        '<header><h1>AI Chat Assistant</h1><span class="badge" id="badge">' + escHtml(OFFLINE_LABEL) + '</span><label class="model-picker" for="modelSelect">Model <select id="modelSelect" title="Choose an installed loopback model; used only when the installed model is enabled"></select></label><button id="modelToggle" class="secondary">Use installed model</button><button id="warmModel" class="secondary" title="Check /api/ps and load the selected installed model ahead of time (loopback only, no download)">Warm model</button><button id="diagnostics" class="secondary" title="Show local adapter diagnostics: loopback readiness, last error, last latency, settings and history size (no credentials)">Diagnostics</button><button id="easyRead" aria-pressed="false" title="Plain high-contrast text, larger and without coloured labels">Easy read</button></header>',
        '<aside id="slideDeck" aria-label="Slide deck">',
        '<div class="slide-deck-head"><h2>SLIDES</h2><button id="slideClose" class="secondary" title="Close the slide deck">Close</button></div>',
        '<div id="slideHint" class="slide-hint">Click a number to jump. Keys: ← / → move, Home / End jump, Esc closes.</div>',
        '<div id="slideOverview" class="slide-overview" aria-label="Slide overview"></div>',
        '<div id="slideProgress" class="slide-progress" role="progressbar" aria-label="Slide progress" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0"><span id="slideProgressFill"></span></div>',
        '<div id="slideContent" class="slide-content"></div>',
        '<div class="slide-controls">',
        '<button id="slidePrev" class="secondary" title="Previous slide">Previous</button>',
        '<span id="slideCounter" class="note"></span>',
        '<button id="slideNext" class="secondary" title="Next slide">Next</button>',
        '</div>',
        '</aside>',
        '<div class="workspace">',
        '<aside class="history-panel">',
        '<div class="history-head"><h2>CHAT HISTORY</h2><span class="chat-actions"><button id="importCapsule" class="secondary" title="Import a chat capsule: paste checksummed JSON or choose a local file">Import JSON</button><button id="newChat" title="Start a new chat">+ New chat</button></span></div>',
        '<input id="chatSearch" class="history-search" type="search" placeholder="Search chats or answers…" aria-label="Search local chats" autocomplete="off">',
        '<div id="historyCount" class="history-note" aria-live="polite"></div>',
        '<div id="historyList"></div>',
        '<div class="history-note">Stored locally in VS Code only. No network, files or tokens.</div>',
        '</aside>',
        '<main class="chat-main">',
        '<h2 id="currentTitle" class="current-title"></h2>',
        '<div id="meta" class="note"></div>',
        '<div id="modelNote" class="note"></div>',
        '<div id="capsuleProvenance" class="note" role="status"></div>',
        '<div id="modelStatus" class="note" role="status">Model status: unknown (click Warm model to check).</div>',
        '<div id="diagnosticsBox" class="diagnostics" role="status"></div>',
        '<div class="topics" id="topics"></div>',
        '<div id="modelProgress" class="model-progress" role="status" aria-live="polite"></div>',
        '<div id="messages"></div>',
        '<div class="continue-bar" id="continueBar">',
        '<span class="note">The previous AI reply was truncated. Continue will quote that reply and post a new response continuing it.</span>',
        '<button id="continue">Continue (quote previous reply)</button>',
        '<button id="cancelContinue" class="secondary">Cancel</button>',
        '</div>',
        '<div id="lockedBar" class="locked-bar" role="status"><span class="note">🔒 This conversation is locked. New messages are disabled; unlock to resume. Capsule import (Import JSON) still creates a new chat.</span><button id="unlockHere" class="secondary">Unlock conversation</button></div>',
        '<div id="secretGuard" class="secret-guard" role="alert"></div>',
        '<div id="aiMinding" class="note" role="status">AI reminder: review before sending. If the local model is enabled, your text is sent to the selected loopback model only; never include secrets/credentials.</div>',
        '<div id="capsuleImportBox" role="region" aria-label="Import chat capsule JSON">',
        '<div class="note">Paste a checksummed <code>ai-chat-capsule/v1</code> JSON here, or choose a local capsule file. '
        + 'The imported chat is added as a new conversation and shown here; no existing chat is overwritten.</div>',
        '<div id="capsulePreview" class="note" role="status"></div>',
        '<textarea id="capsuleJson" placeholder="Paste chat capsule JSON here" aria-label="Chat capsule JSON"></textarea>',
        '<div><button id="capsuleImportText">Import into chat</button>'
        + '<button id="capsuleImportFile" class="secondary">Choose file…</button>'
        + '<button id="capsuleImportCancel" class="secondary">Cancel</button></div>',
        '</div>',
        '<div class="presets" id="presets" aria-label="Local prompt presets"></div>',
        '<div class="composer">',
        '<textarea id="prompt" placeholder="Ask a question, or type a code comment like: // php code echo hello word with reverse engnier  |  # python code function connect to database"></textarea>',
        '<button id="send">Send</button>',
        '<button id="hints" class="secondary" title="Open a local guide for adding Goal/Environment/Preference/Constraints hints">Get Hints</button>',
        '<button id="autoConfig" class="secondary" title="Apply aiChat.autoConfig settings from VS Code JSON">Auto config</button>',
        '<button id="explain" class="secondary" title="Send the pasted code or error to the installed model for a long explanation when enabled; offline notes otherwise">Explain</button>',
        '<button id="continueCode" class="secondary" title="Continue code from your comment in any programming language. Examples: // php code echo hello world  or  # php code function connect to database. Uses installed model when enabled, otherwise shows a labelled offline scaffold.">Continue code</button>',
        '<button id="makeSlide" class="secondary" title="Slide this chat out from the left">Make slide</button>',
        '<button id="lockChat" class="secondary" aria-pressed="false" title="Lock this conversation (read only)">Lock chat</button>',
        '<button id="clear" class="secondary">Clear</button>',
        '</div>',
        '<section id="contextSection"><h2>LOCAL CONTEXT (SAMPLE)</h2><div id="context"></div></section>',
        '</main>',
        '</div>',
        '<footer class="footer-bar">',
        '<span class="note">Commands: <code>aiChat.open</code> / <code>aichat.open</code> / <code>aiChat.autoConfig</code>. Local state reloads on startup; use Reload VS Code after a tools restart.</span>',
        '<button id="footerOpen" class="secondary" title="Focus or reopen the AI Chat Assistant panel">Open AI Chat</button>',
        '<button id="footerReload" class="secondary" title="Reload the VS Code window">Reload VS Code</button>',
        '</footer>',
        '<script nonce="' + nonce + '">' + script + '</script>',
        '</body>',
        '</html>'
    ].join('\n');
}

function escHtml(value) {
    return String(value == null ? '' : value)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

module.exports = { renderChatHtml, jsonForScript, escHtml };
