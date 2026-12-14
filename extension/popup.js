// Generated from @genie/workbuddy-browser-extension.

// src/popup.ts
var POLL_INTERVAL_MS = 2e3;
var version = requiredElement("version");
var connection = requiredElement("connection");
var connectionLabel = requiredElement("connection-label");
var connectionDetail = requiredElement("connection-detail");
var refreshButton = requiredElement("refresh");
var sessionCount = requiredElement("session-count");
var sessions = requiredElement("sessions");
var refreshing = false;
var lastSessionsKey = "";
var lastCommandText = "";
var copyResetTimer = null;

localizeDocument();
refreshButton.addEventListener("click", () => {
  refreshStatus().catch(() => void 0);
});
refreshStatus().catch(() => void 0);
window.setInterval(() => {
  refreshStatus(false).catch(() => void 0);
}, POLL_INTERVAL_MS);

function t(key, substitutions) {
  return chrome.i18n.getMessage(key, substitutions) || key;
}

function localizeDocument() {
  document.documentElement.lang = chrome.i18n.getUILanguage();
  for (const element of document.querySelectorAll("[data-i18n]")) {
    const key = element.dataset["i18n"];
    if (key) {
      element.textContent = t(key);
    }
  }
  for (const element of document.querySelectorAll("[data-i18n-tooltip]")) {
    const key = element.dataset["i18nTooltip"];
    if (!key) {
      continue;
    }
    element.title = t(key);
    element.setAttribute("aria-label", t(key));
  }
}

async function refreshStatus(showActivity = true) {
  if (refreshing) {
    return;
  }
  refreshing = true;
  if (showActivity) {
    refreshButton.classList.add("is-spinning");
    refreshButton.disabled = true;
  }
  try {
    const status = await chrome.runtime.sendMessage({ type: "popup_status_request" });
    renderStatus(status);
  } catch (error) {
    renderStatus({
      version: chrome.runtime.getManifest().version,
      connection: {
        state: "unavailable",
        error: error instanceof Error ? error.message : String(error)
      },
      sessions: []
    });
  } finally {
    refreshing = false;
    refreshButton.classList.remove("is-spinning");
    refreshButton.disabled = false;
  }
}

function renderStatus(status) {
  version.textContent = `v${status.version}`;
  lastConnection = status.connection;
  renderConnection(status.connection);
  renderSetupGuide(status.connection);
  sessionCount.textContent = String(status.sessions.length);
  const nextKey = JSON.stringify({
    state: status.connection.state,
    sessions: status.sessions
  });
  if (nextKey !== lastSessionsKey) {
    lastSessionsKey = nextKey;
    sessions.replaceChildren(
      ...(status.sessions.length > 0 ? status.sessions.map(renderSession) : [renderEmptyState(status.connection.state)])
    );
  }
}

function renderConnection(status) {
  const { state, error } = status;
  connection.className = `connection-card is-${state}`;
  connection.title = (state === "unavailable" || state === "host_missing") && error ? error : "";
  if (state === "connected") {
    setConnectionCopy(t("statusConnected"), "");
    return;
  }
  if (state === "connecting") {
    setConnectionCopy(t("statusConnecting"), t("statusConnectingDetail"));
    return;
  }
  if (state === "host_missing") {
    setConnectionCopy(t("statusHostMissing"), t("statusHostMissingDetail"));
    return;
  }
  setConnectionCopy(t("statusDisconnected"), t("statusDisconnectedDetail"));
}

// ---- Setup guide (Firefox native messaging host registration) ----
const SETUP_COMMANDS = {
  win: [
    "$ids = @('workbuddy-firefox@showhoo.dev', 'workbuddy-firefox-github@showhoo.dev');",
    "$o = 'chrome-extension://kkjblpnnljnmbhaaakgcmfioipgamgii/';",
    "$enc = [Text.UTF8Encoding]::new($false);",
    "$targets = @(",
    "@{ name = 'com.workbuddy.extension'; paths = @(\"$env:USERPROFILE\\.workbuddy\\browser-runtime\\native-host\\browser-extension-native-host.exe\") },",
    "@{ name = 'com.workbuddy_ai.extension'; paths = @(\"$env:USERPROFILE\\.workbuddy-ai\\browser-runtime\\native-host\\ai\\browser-extension-native-host.exe\", \"$env:USERPROFILE\\.workbuddy\\browser-runtime\\native-host\\ai\\browser-extension-native-host.exe\", \"$env:USERPROFILE\\.workbuddy-ai\\browser-runtime\\native-host\\browser-extension-native-host.exe\") }",
    ");",
    "$n = 0;",
    "foreach ($t in $targets) {",
    "$h = $t.paths | Where-Object { Test-Path $_ -PathType Leaf } | Select-Object -First 1;",
    "if ($h) {",
    "$p = Split-Path $h -Parent; $d = Split-Path $p -Parent; if ((Split-Path $p -Leaf) -eq 'ai') { $d = Split-Path $d -Parent };",
    "$w = Join-Path $d \"$($t.name).firefox.cmd\";",
    "[IO.File]::WriteAllText($w, \"@echo off`r`n`\"$h`\" `\"$o`\"`r`n\", $enc);",
    "$m = Join-Path $d \"$($t.name).firefox.json\";",
    "$j = @{ name = $t.name; description = 'Browser MCP extension relay'; path = $w; type = 'stdio'; allowed_extensions = $ids } | ConvertTo-Json -Depth 4;",
    "[IO.File]::WriteAllText($m, $j, $enc);",
    "$rk = \"HKCU:\\Software\\Mozilla\\NativeMessagingHosts\\$($t.name)\";",
    "New-Item -Path $rk -Force | Out-Null; Set-Item -Path $rk -Value $m;",
    "$n++; Write-Host \"[OK] 已注册 $($t.name) -> $m\" -ForegroundColor Green",
    "}",
    "};",
    "if ($n -gt 0) { Write-Host '完成。回到扩展面板点击重新检测；若仍未连接，重启 Firefox 再试（about:debugging 临时加载的扩展重启后需重新载入）' -ForegroundColor Green }",
    "else { Write-Host '[X] 未找到 native host（~/.workbuddy 或 ~/.workbuddy-ai），请先在 WorkBuddy 桌面端启用一次浏览器控制' -ForegroundColor Red }"
  ].join(" "),
  mac: [
    "( d=\"$HOME/Library/Application Support/Mozilla/NativeMessagingHosts\"; n=0;",
    "for name in com.workbuddy.extension com.workbuddy_ai.extension; do",
    "h=\"\";",
    "if [ \"$name\" = \"com.workbuddy.extension\" ]; then",
    "for p in \"$HOME/.workbuddy/browser-runtime/native-host/browser-extension-native-host\"; do [ -x \"$p\" ] && { h=\"$p\"; break; }; done;",
    "else",
    "for p in \"$HOME/.workbuddy-ai/browser-runtime/native-host/ai/browser-extension-native-host\" \"$HOME/.workbuddy/browser-runtime/native-host/ai/browser-extension-native-host\" \"$HOME/.workbuddy-ai/browser-runtime/native-host/browser-extension-native-host\"; do [ -x \"$p\" ] && { h=\"$p\"; break; }; done;",
    "fi;",
    "if [ -n \"$h\" ]; then",
    "mkdir -p \"$d\"; w=\"$d/$name.sh\"; m=\"$d/$name.json\";",
    "esc=$(printf '%s' \"$h\" | sed 's/\\\\/\\\\\\\\/g; s/\"/\\\\\"/g');",
    "printf '#!/bin/sh\\nexec \"%s\" \"chrome-extension://kkjblpnnljnmbhaaakgcmfioipgamgii/\"\\n' \"$esc\" > \"$w\"; chmod 755 \"$w\";",
    "e=$(printf '%s' \"$w\" | sed 's/\\\\/\\\\\\\\/g; s/\"/\\\\\"/g');",
    "printf '{\"name\":\"%s\",\"description\":\"Browser MCP extension relay\",\"path\":\"%s\",\"type\":\"stdio\",\"allowed_extensions\":[\"workbuddy-firefox@showhoo.dev\",\"workbuddy-firefox-github@showhoo.dev\"]}\\n' \"$name\" \"$e\" > \"$m\";",
    "n=$((n+1)); echo \"[OK] 已注册 $name -> $m\";",
    "fi;",
    "done;",
    "if [ \"$n\" -gt 0 ]; then echo \"完成。回到扩展面板点击重新检测；若仍未连接，重启 Firefox 再试（临时加载扩展重启后需重新载入）\";",
    "else echo '[X] 未找到 native host（~/.workbuddy 或 ~/.workbuddy-ai），请先在 WorkBuddy 桌面端启用一次浏览器控制'; fi )"
  ].join(" "),
  linux: [
    "( d=\"$HOME/.mozilla/native-messaging-hosts\"; n=0;",
    "for name in com.workbuddy.extension com.workbuddy_ai.extension; do",
    "h=\"\";",
    "if [ \"$name\" = \"com.workbuddy.extension\" ]; then",
    "for p in \"$HOME/.workbuddy/browser-runtime/native-host/browser-extension-native-host\"; do [ -x \"$p\" ] && { h=\"$p\"; break; }; done;",
    "else",
    "for p in \"$HOME/.workbuddy-ai/browser-runtime/native-host/ai/browser-extension-native-host\" \"$HOME/.workbuddy/browser-runtime/native-host/ai/browser-extension-native-host\" \"$HOME/.workbuddy-ai/browser-runtime/native-host/browser-extension-native-host\"; do [ -x \"$p\" ] && { h=\"$p\"; break; }; done;",
    "fi;",
    "if [ -n \"$h\" ]; then",
    "mkdir -p \"$d\"; w=\"$d/$name.sh\"; m=\"$d/$name.json\";",
    "esc=$(printf '%s' \"$h\" | sed 's/\\\\/\\\\\\\\/g; s/\"/\\\\\"/g');",
    "printf '#!/bin/sh\\nexec \"%s\" \"chrome-extension://kkjblpnnljnmbhaaakgcmfioipgamgii/\"\\n' \"$esc\" > \"$w\"; chmod 755 \"$w\";",
    "e=$(printf '%s' \"$w\" | sed 's/\\\\/\\\\\\\\/g; s/\"/\\\\\"/g');",
    "printf '{\"name\":\"%s\",\"description\":\"Browser MCP extension relay\",\"path\":\"%s\",\"type\":\"stdio\",\"allowed_extensions\":[\"workbuddy-firefox@showhoo.dev\",\"workbuddy-firefox-github@showhoo.dev\"]}\\n' \"$name\" \"$e\" > \"$m\";",
    "n=$((n+1)); echo \"[OK] 已注册 $name -> $m\";",
    "fi;",
    "done;",
    "if [ \"$n\" -gt 0 ]; then echo \"完成。回到扩展面板点击重新检测；若仍未连接，重启 Firefox 再试（临时加载扩展重启后需重新载入）\";",
    "else echo '[X] 未找到 native host（~/.workbuddy 或 ~/.workbuddy-ai），请先在 WorkBuddy 桌面端启用一次浏览器控制'; fi )"
  ].join(" ")
};
let setupPlatform = "win";
let lastConnection = null;
chrome.runtime.getPlatformInfo?.().then((info) => {
  if (info.os === "mac") {
    setupPlatform = "mac";
  } else if (info.os === "linux") {
    setupPlatform = "linux";
  } else {
    setupPlatform = "win";
  }
  if (lastConnection) {
    renderSetupGuide(lastConnection);
  }
}).catch(() => void 0);

function renderSetupGuide(status) {
  const panel = document.getElementById("setup-guide");
  if (!panel) {
    return;
  }
  const shouldShow = status.state === "host_missing" || status.state === "unavailable";
  panel.hidden = !shouldShow;
  if (!shouldShow) {
    return;
  }
  const platformLabel = document.getElementById("setup-platform");
  if (platformLabel) {
    platformLabel.textContent = setupPlatform === "win" ? t("setupPlatformWin") : setupPlatform === "mac" ? t("setupPlatformMac") : t("setupPlatformLinux");
  }
  const code = document.getElementById("setup-command");
  const nextCommand = SETUP_COMMANDS[setupPlatform] ?? SETUP_COMMANDS.win;
  if (code && nextCommand !== lastCommandText) {
    lastCommandText = nextCommand;
    code.textContent = nextCommand;
  }
}

async function copySetupCommand() {
  const button = document.getElementById("setup-copy");
  const command = SETUP_COMMANDS[setupPlatform] ?? SETUP_COMMANDS.win;
  if (copyResetTimer !== null) {
    window.clearTimeout(copyResetTimer);
    copyResetTimer = null;
  }
  try {
    await navigator.clipboard.writeText(command);
    if (button) {
      button.textContent = t("setupCopied");
      button.disabled = true;
      copyResetTimer = window.setTimeout(() => {
        copyResetTimer = null;
        button.textContent = t("setupCopy");
        button.disabled = false;
      }, 2000);
    }
  } catch {
    // Clipboard may be blocked; select the visible command block so Ctrl+C works right away.
    const code = document.getElementById("setup-command");
    if (code) {
      window.getSelection()?.selectAllChildren(code);
    }
    if (button) {
      button.textContent = t("setupCopyFailed");
      button.disabled = false;
      copyResetTimer = window.setTimeout(() => {
        copyResetTimer = null;
        button.textContent = t("setupCopy");
      }, 2500);
    }
  }
}

async function reconnectNow() {
  try {
    return await chrome.runtime.sendMessage({ type: "popup_reconnect_request" });
  } catch {
    // Background may be restarting; status polling will retry anyway.
    return null;
  }
}

function bindSetupGuide() {
  const copy = document.getElementById("setup-copy");
  if (copy) {
    copy.addEventListener("click", () => {
      copySetupCommand().catch(() => void 0);
    });
  }
  const retry = document.getElementById("setup-recheck");
  if (retry) {
    retry.addEventListener("click", async () => {
      retry.disabled = true;
      refreshButton.classList.add("is-spinning");
      refreshButton.disabled = true;
      try {
        const reply = await reconnectNow();
        if (reply?.status) {
          renderStatus(reply.status);
        } else {
          await refreshStatus(true);
        }
      } finally {
        retry.disabled = false;
        if (!refreshing) {
          refreshButton.classList.remove("is-spinning");
          refreshButton.disabled = false;
        }
      }
    });
  }
  const code = document.getElementById("setup-command");
  if (code) {
    code.addEventListener("click", () => {
      window.getSelection()?.selectAllChildren(code);
    });
    code.addEventListener("focus", () => {
      window.getSelection()?.selectAllChildren(code);
    });
  }
}
bindSetupGuide();

function setConnectionCopy(label, detail) {
  connectionLabel.textContent = label;
  connectionDetail.textContent = detail;
  connectionDetail.hidden = detail.length === 0;
}

function renderSession(session) {
  const card = createElement("article", "session-card");
  const heading = createElement("div", "session-heading");
  const identity = createElement("div", "session-identity");
  identity.append(
    textElement("span", "session-label", t("sessionLabel")),
    textElement("span", "session-id", compactId(session.id))
  );
  const id = identity.lastElementChild;
  id.title = session.id;
  heading.append(identity, textElement(
    "span",
    "session-tab-count",
    session.tabs.length === 1 ? t("sessionTabCountOne") : t("sessionTabCountOther", String(session.tabs.length))
  ));
  card.append(heading);
  if (session.tabs.length === 0) {
    card.append(textElement("p", "session-empty", t("sessionNoTabs")));
    return card;
  }
  const tabList = createElement("div", "tab-list");
  tabList.append(...session.tabs.map(renderTab));
  card.append(tabList);
  return card;
}

function renderTab(tab) {
  const button = createElement("button", "tab-button");
  button.type = "button";
  button.title = t("focusTab", tab.title || tab.url);
  button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      const result = await chrome.runtime.sendMessage({
        type: "popup_focus_tab",
        tabId: tab.id
      });
      if (result.focused) {
        window.close();
      }
    } finally {
      button.disabled = false;
    }
  });
  const host = hostname(tab.url);
  const main = createElement("span", "tab-main");
  main.append(
    textElement("span", "tab-title", tab.title || t("untitledTab")),
    textElement("span", "tab-url", host || tab.url || `Tab ${tab.id}`)
  );
  const meta = createElement("span", "tab-meta");
  meta.append(textElement(
    "span",
    `tab-kind${tab.selected && tab.windowFocused ? " is-active" : ""}`,
    tab.selected && tab.windowFocused ? t("tabStateCurrent") : tab.kind === "agent_created" ? t("tabKindOpened") : t("tabKindClaimed")
  ));
  button.append(
    textElement("span", "tab-icon", (host || tab.title || "T").slice(0, 1)),
    main,
    meta
  );
  return button;
}

function renderEmptyState(state) {
  const empty = createElement("div", "empty-state");
  const iconWrap = createElement("span", "empty-illustration");
  iconWrap.setAttribute("aria-hidden", "true");
  iconWrap.append(createEmptySvg());
  empty.append(iconWrap);
  if (state === "connected") {
    empty.append(
      textElement("strong", "", t("emptyNoSessions")),
      textElement("p", "", t("emptyNoSessionsDetail"))
    );
  } else if (state === "connecting") {
    empty.classList.add("is-loading");
    empty.append(
      textElement("strong", "", t("emptyConnecting")),
      textElement("p", "", t("emptyConnectingDetail"))
    );
  } else {
    empty.append(
      textElement("strong", "", t("emptyDisconnected")),
      textElement("p", "", t("emptyDisconnectedDetail"))
    );
  }
  return empty;
}

function createEmptySvg() {
  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("viewBox", "0 0 36 28");
  svg.setAttribute("fill", "none");
  svg.setAttribute("aria-hidden", "true");

  const rect = document.createElementNS(svgNS, "rect");
  rect.setAttribute("x", "2");
  rect.setAttribute("y", "2");
  rect.setAttribute("width", "32");
  rect.setAttribute("height", "24");
  rect.setAttribute("rx", "5");
  rect.setAttribute("stroke", "currentColor");
  rect.setAttribute("stroke-width", "2");

  const bar = document.createElementNS(svgNS, "path");
  bar.setAttribute("d", "M2 9h32");
  bar.setAttribute("stroke", "currentColor");
  bar.setAttribute("stroke-width", "2");

  const dot1 = document.createElementNS(svgNS, "circle");
  dot1.setAttribute("cx", "7");
  dot1.setAttribute("cy", "5.5");
  dot1.setAttribute("r", "1");
  dot1.setAttribute("fill", "currentColor");

  const dot2 = document.createElementNS(svgNS, "circle");
  dot2.setAttribute("cx", "11");
  dot2.setAttribute("cy", "5.5");
  dot2.setAttribute("r", "1");
  dot2.setAttribute("fill", "currentColor");

  const lines = document.createElementNS(svgNS, "path");
  lines.setAttribute("d", "M9 15h18M9 19.5h12");
  lines.setAttribute("stroke", "currentColor");
  lines.setAttribute("stroke-width", "2");
  lines.setAttribute("stroke-linecap", "round");

  svg.append(rect, bar, dot1, dot2, lines);
  return svg;
}

function compactId(value) {
  return value.length <= 24 ? value : `${value.slice(0, 12)}…${value.slice(-8)}`;
}

function hostname(value) {
  try {
    return new URL(value).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function requiredElement(id) {
  const element = document.getElementById(id);
  if (!element) {
    throw new Error(`Missing popup element #${id}`);
  }
  return element;
}

function createElement(tag, className) {
  const element = document.createElement(tag);
  if (className) {
    element.className = className;
  }
  return element;
}

function textElement(tag, className, text) {
  const element = createElement(tag, className);
  element.textContent = text;
  return element;
}
