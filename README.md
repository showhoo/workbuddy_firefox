# workbuddy_firefox

Firefox port of the **WorkBuddy** browser-control extension (Chrome Web Store ID `ajnnogdfpilbhkeggdjlcokgglijmdde`, v0.2.4, package header: `Generated from @genie/workbuddy-browser-extension`) for personal use with the locally installed WorkBuddy desktop application — now at **v0.4.2** with both domestic (`com.workbuddy.extension`) and international WorkBuddy AI (`com.workbuddy_ai.extension`) support.

> WorkBuddy 浏览器控制扩展的 Firefox 移植版（当前 **v0.4.2**，支持国内版与海外版 WorkBuddy AI 自动切换）。安装与使用见 [`安装使用说明.md`](./安装使用说明.md)。

## Install

- **AMO Official Store (Recommended)**: https://addons.mozilla.org/en-US/firefox/addon/workbuddy/
- **GitHub Self-Hosted Signed XPI (Auto-Updating)**: download `workbuddy-firefox-0.4.2-github.xpi` from [GitHub Releases](https://github.com/showhoo/workbuddy_firefox/releases/latest)
- **Temporary Dev Load**: open `about:debugging#/runtime/this-firefox` and load `extension/manifest.json`

After installing:
1. Enable **Browser Control** once in the WorkBuddy desktop app (domestic or international) so its native host binary is downloaded locally.
2. Click the WorkBuddy toolbar icon in Firefox, copy the platform-adaptive 1-click registration command (Windows / macOS / Linux), and run it in a terminal (or run `install-firefox-host.ps1` on Windows).
3. Click **Recheck** in the extension popup (or restart Firefox if prompted).

## What is here

The files under `extension/` **are the final runtime files** — there is no build step, no bundling and no minification applied in this repository.

- `extension/background.js` — Firefox port of the official bundle with documented `Firefox port` changes:
  1. `chrome.debugger` (CDP) replaced by a synthetic-input content-script layer (`workbuddySyntheticInput`) plus `tabs.captureTab` screenshots (viewport, full-page scroll-stitch and clip cropping);
  2. `chrome.tabGroups` removed (no Firefox equivalent; agent tabs are simply not grouped);
  3. `tabs.goBack` / `tabs.goForward` replaced by `history.back()` / `history.forward()` script injection;
  4. `provider_hello` reports an official Chromium extension ID required by the WorkBuddy desktop relay's handshake whitelist (`/^[a-p]{32}$/`);
  5. **v0.4.0–v0.4.2**: connection error classification (`host_missing` vs `unavailable`), concurrent `connect()` guard, and automatic dual-host failover between `com.workbuddy.extension` (CN) and `com.workbuddy_ai.extension` (international WorkBuddy AI).
- `extension/manifest.json` — Manifest V3 (`v0.4.2`) with `browser_specific_settings.gecko` (ID `workbuddy-firefox@showhoo.dev`, min Firefox 142, `data_collection_permissions: ["none"]`).
- `extension/popup.*`, `_locales/`, `icons/` — localized EN / 简体中文 / 繁體中文 UI with built-in 3-platform setup commands authorizing both AMO Listed (`workbuddy-firefox@showhoo.dev`) and GitHub Self-Hosted (`workbuddy-firefox-github@showhoo.dev`) IDs and detecting both domestic & international hosts.
- `install-firefox-host.ps1` — standalone Windows registration script for both `com.workbuddy.extension` and `com.workbuddy_ai.extension` with dual extension ID authorization.
- `build_release.py` — zero-dependency reproducible packager for AMO Listed XPI, GitHub Self-Hosted XPI, source zip, and `updates.json`.
- `amo-metadata.json` & `updates.json` — AMO store metadata and GitHub self-hosted auto-update manifest.
- `test/` — functional test driver used to verify the synthetic-input engine against real Firefox (WebDriver BiDi).

## How it works

The extension talks **only** to the locally installed WorkBuddy desktop application via Native Messaging (`connectNative("com.workbuddy.extension")` / `connectNative("com.workbuddy_ai.extension")` → local Rust relay → local named pipe / socket). No third-party servers are contacted; no data collection; no telemetry.

The `http://*/*` & `https://*/*` host permissions and `scripting` permission are used solely to inject interaction scripts into tabs explicitly claimed by a local WorkBuddy session. Unclaimed tabs are never touched.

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
