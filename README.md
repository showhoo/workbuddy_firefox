# workbuddy_firefox

Firefox port of the **WorkBuddy** browser-control extension (Chrome Web Store ID `ajnnogdfpilbhkeggdjlcokgglijmdde`, v0.2.4, package header: `Generated from @genie/workbuddy-browser-extension`) for personal use with the locally installed WorkBuddy desktop application.

> WorkBuddy 浏览器控制扩展的 Firefox 移植版（自用）。安装与使用见 [`安装使用说明.md`](./安装使用说明.md)。

## What is here

The files under `extension/` **are the final runtime files** — there is no build step, no bundling and no minification applied in this repository.

- `extension/background.js` is the original bundle shipped in the official Chrome Web Store package, with **four documented modifications** for Firefox compatibility. Each modification is marked with `Firefox port` comments in the source:
  1. `chrome.debugger` (CDP) is not available in Firefox — replaced by a synthetic-input content-script layer (`workbuddySyntheticInput`) plus `tabs.captureTab` screenshots (viewport, full-page scroll-stitch and clip cropping);
  2. `chrome.tabGroups` removed (no Firefox equivalent; agent tabs are simply not grouped);
  3. `tabs.goBack` / `tabs.goForward` replaced by `history.back()` / `history.forward()` script injection;
  4. `provider_hello` reports an official Chromium extension ID required by the WorkBuddy desktop relay's handshake whitelist (`/^[a-p]{32}$/`).
- `extension/manifest.json` — Manifest V3 with `browser_specific_settings.gecko` (ID `workbuddy-firefox@showhoo.dev`, min Firefox 142).
- `extension/popup.*`, `_locales/`, `icons/` — unchanged from the original package.
- `install-firefox-host.ps1` — registers the WorkBuddy desktop Native Messaging host (`com.workbuddy.extension`) for Firefox (`HKCU\Software\Mozilla\NativeMessagingHosts`).
- `test/` — functional test driver used to verify the synthetic-input engine against real Firefox (Firefox 158, headless, WebDriver BiDi at `ws://127.0.0.1:<port>/session`). Result: 10/10 PASS (click, double-click, typing + input events, backspace, ctrl+a select-all, enter→change, key sequences, container scrolling, pointer move, single-char keypress). Static check: `web-ext lint` 0 errors / 0 warnings.

## How it works

The extension talks **only** to the locally installed WorkBuddy desktop application via Native Messaging (`connectNative("com.workbuddy.extension")` → local Rust relay → Windows named pipe). No third-party servers are contacted; no data collection; no telemetry.

The `<all_urls>` host permission and the `scripting` permission are used solely to inject interaction scripts into tabs explicitly claimed by a local WorkBuddy session. Unclaimed tabs are never touched.

## Install

1. Load `extension/` via `about:debugging#/runtime/this-firefox` (temporary), or install an AMO-signed build.
2. Run `install-firefox-host.ps1` to register the native messaging host for Firefox (requires the WorkBuddy desktop app to have installed its browser runtime once).
3. Keep the WorkBuddy desktop app running; the extension popup shows the connection state.

## License & provenance

All rights to the original WorkBuddy extension code belong to its publisher. This repository exists solely for personal interoperability with the WorkBuddy desktop application; it is not affiliated with or endorsed by the original publisher.

## Maintainer

<p>
  <a href="https://tiwa.si/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://tiwa.si/assets/brand/badge-maintained-dark.svg">
      <source media="(prefers-color-scheme: light)" srcset="https://tiwa.si/assets/brand/badge-maintained-light.svg">
      <img alt="Maintained by tiwa.si" src="https://tiwa.si/assets/brand/badge-maintained-dark.svg" height="28">
    </picture>
  </a>
</p>
