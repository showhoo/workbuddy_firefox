// Generated from @genie/workbuddy-browser-extension.
// Firefox port (v0.3.0 base; v0.4.0 adds connection-error classification, host_missing
// state and popup setup-guide relay; v0.4.2 adds automatic dual-host failover
// between com.workbuddy.extension and com.workbuddy_ai.extension):
// chrome.debugger (CDP) replaced with a synthetic-input layer + tabs.captureTab
// screenshots; chrome.tabGroups removed; provider_hello reports an official Chromium
// extension id for desktop relay compatibility.
// Native Messaging protocol, lease manager and popup logic are unchanged.

// ../workbuddy-browser-use/src/protocol/index.ts
var BROWSER_PROVIDER_PROTOCOL_VERSION = 1;
var BROWSER_PROVIDER_LIMITS = Object.freeze({
  frameBytes: 16 * 1024 * 1024,
  screenshotBytes: 10 * 1024 * 1024,
  screenshotDimension: 16384,
  dragPoints: 256,
  textCharacters: 1e6,
  keySequence: 8,
  batchActions: 100,
  domSnapshotCharacters: 2e4,
  domSnapshotElements: 200
});
var BrowserProviderError = class extends Error {
  constructor(value) {
    super(value.message);
    this.value = value;
    this.name = "BrowserProviderError";
  }
};
function browserProviderError(code, message, outcome = "not_started", retryable = false) {
  return new BrowserProviderError({ code, message, retryable, outcome });
}
function errorValue(error) {
  if (error instanceof BrowserProviderError) {
    return error.value;
  }
  if (error instanceof DOMException && error.name === "AbortError") {
    return { code: "cancelled", message: "Browser command was cancelled", retryable: false, outcome: "unknown" };
  }
  return {
    code: "internal",
    message: error instanceof Error ? error.message : String(error),
    retryable: false,
    outcome: "unknown"
  };
}
function exactRecord(value, label, allowed) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw browserProviderError("invalid_params", `${label} must be an object`);
  }
  const record2 = value;
  if (allowed) {
    const names = new Set(allowed);
    for (const key of Object.keys(record2)) {
      if (!names.has(key)) {
        throw browserProviderError("invalid_params", `${label} contains unknown field ${key}`);
      }
    }
  }
  return record2;
}
function providerTabId(value) {
  const numeric = typeof value === "string" && /^\d+$/u.test(value) ? Number(value) : value;
  if (typeof numeric !== "number" || !Number.isSafeInteger(numeric) || numeric < 0) {
    throw browserProviderError("invalid_params", "tabId must be a valid provider tab reference");
  }
  return numeric;
}
function navigationUrl(value) {
  if (typeof value !== "string") {
    throw browserProviderError("invalid_params", "url must be a string");
  }
  let url;
  try {
    url = new URL(value);
  } catch {
    throw browserProviderError("invalid_params", "url must be absolute");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw browserProviderError("url_not_allowed", "only HTTP(S) pages can be controlled");
  }
  return url.href;
}

// src/browser-identity.ts
var GREASE_BRAND = /^Not.A.Brand$/;
var ENGINE_BRAND = "Chromium";
var VENDOR_USER_AGENT_TOKENS = [
  { token: "edg/", family: "edge", name: "Microsoft Edge" },
  { token: "qqbrowser/", family: "qq-browser", name: "QQ Browser" }
];
function detectBrowserFamily(userAgent = navigator.userAgent) {
  return vendorFromUserAgent(userAgent)?.family ?? "chrome";
}
function detectBrowserName(brands = navigator.userAgentData?.brands ?? [], userAgent = navigator.userAgent) {
  const candidates = brands.map((entry) => entry.brand).filter((brand) => !GREASE_BRAND.test(brand));
  return candidates.find((brand) => brand !== ENGINE_BRAND) ?? vendorFromUserAgent(userAgent)?.name ?? candidates[0] ?? "Browser";
}
function vendorFromUserAgent(userAgent) {
  const lowered = userAgent.toLowerCase();
  return VENDOR_USER_AGENT_TOKENS.find((vendor) => lowered.includes(vendor.token));
}

// ../workbuddy-browser-use/src/visual-layer/cursor-svg.ts
var WORKBUDDY_CURSOR_SVG = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="18" height="25" viewBox="7 3 18 25"><defs><filter id="filter_0" color-interpolation-filters="sRGB" x="3" y="0" width="26" height="32" filterUnits="userSpaceOnUse"><feColorMatrix in="SourceAlpha" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0" result="hardAlpha"/><feOffset dx="0" dy="1"/><feGaussianBlur stdDeviation="1.5"/><feColorMatrix type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.349 0" result="shadow"/></filter></defs><g filter="url(#filter_0)"><path fill="#FFF" transform="matrix(1 0 0 1 7.36987 3.5)" d="M8.7722 0.0003C8.9913 0.006 9.2188 0.1188 9.4544 0.3389Q9.9501 0.81 10.6124 2.107C11.0347 2.1973 11.4567 2.3257 11.8782 2.4923C12.3777 2.6887 12.871 2.9576 13.3582 3.2991Q15.0122 2.8337 15.6859 2.9761C15.9028 3.0207 16.0687 3.1116 16.1836 3.2488Q16.445 3.553 16.3884 4.1076C16.3212 4.774 16.1023 5.5045 15.7316 6.2989L15.6981 6.3703L15.7008 6.3854C15.735 6.5859 15.755 6.7762 15.7608 6.9566C16.0577 7.2626 16.1678 7.7141 16.0912 8.3111C16.0197 8.8705 15.8045 9.376 15.4456 9.8275L15.4413 9.833L15.4368 9.8384Q15.3224 9.9756 15.148 10.1256C15.0651 10.1962 14.9821 10.2575 14.899 10.3096Q15.6588 10.6496 16.0025 10.8651C16.8996 11.4278 17.3127 12.1332 17.2419 12.9812C17.171 13.8291 16.6466 14.456 15.6685 14.8616C15.2997 15.0146 14.6175 15.2065 13.622 15.4373L13.2105 15.5333L12.9105 15.6046L10.4665 16.1941C9.8656 16.339 9.5399 16.4315 9.4892 16.4716C9.4386 16.5117 9.2746 16.8072 8.9972 17.358L7.868 19.6004L7.7303 19.876L7.5447 20.2518L7.5443 20.2524C7.0939 21.1668 6.7524 21.7858 6.5197 22.1093C5.9023 22.9676 5.1713 23.3353 4.3268 23.2125C3.4823 23.0897 2.8865 22.529 2.5396 21.5304C2.4087 21.1539 2.2578 20.4631 2.0868 19.458L2.0156 19.0425L1.9623 18.7397L0.2793 9.3483L0.2476 9.174L0.2037 8.9365Q0.0021 7.8511 0 7.3902C-0.0036 6.6022 0.2634 5.9953 0.801 5.5694C1.3386 5.1435 1.9919 5.0214 2.761 5.203Q3.2108 5.3092 4.2261 5.7504L4.4494 5.8472L4.4803 5.8605C4.4008 5.5645 4.4022 5.2137 4.4847 4.808C4.5592 4.4432 4.7039 4.1005 4.9185 3.7798Q5.5093 2.9045 6.3014 2.8762C6.4561 2.7395 6.6136 2.6183 6.7739 2.5127L6.9113 2.2041Q7.4377 1.0311 7.9547 0.4443C8.2248 0.1424 8.4963 -0.0056 8.7693 0.0002L8.7722 0.0003ZM4.831 6.6624L4.3747 6.4675C4.2846 6.429 4.1552 6.3731 3.9864 6.2997C3.3424 6.0198 2.8879 5.8486 2.6229 5.786C2.043 5.6491 1.5604 5.7333 1.175 6.0386C1.1388 6.0673 1.1044 6.0972 1.0716 6.1284C1.1044 6.0972 1.1388 6.0673 1.1749 6.0387C1.5604 5.7333 2.043 5.6491 2.6229 5.786C2.8879 5.8486 3.3424 6.0198 3.9864 6.2997C4.1552 6.3731 4.2846 6.429 4.3747 6.4675L4.831 6.6625L4.831 6.6624ZM15.7595 7.2033C15.7597 7.198 15.7599 7.1927 15.7601 7.1875C15.76 7.1927 15.7598 7.198 15.7595 7.2033ZM10.3248 15.6118L10.3249 15.6118L12.7709 15.0217L12.7709 15.0217C12.9359 14.982 13.174 14.926 13.4855 14.8538C14.4487 14.6304 15.0993 14.4486 15.4375 14.3084C15.5299 14.2701 15.6171 14.2295 15.6989 14.1867C16.284 13.8811 16.5987 13.4625 16.6431 12.931C16.6494 12.8553 16.65 12.7809 16.6447 12.7079C16.6158 12.3062 16.4117 11.9452 16.0323 11.6251C15.9289 11.5378 15.8124 11.4535 15.6829 11.3723C15.3854 11.1857 14.8107 10.9136 13.9589 10.556L10.3248 15.6118Z" fill-rule="evenodd"/></g><path fill="#FFF" transform="matrix(1 0 0 1 7.36987 3.5)" d="M8.7722 0.0003C8.9913 0.006 9.2188 0.1188 9.4544 0.3389Q9.9501 0.81 10.6124 2.107C11.0347 2.1973 11.4567 2.3257 11.8782 2.4923C12.3777 2.6887 12.871 2.9576 13.3582 3.2991Q15.0122 2.8337 15.6859 2.9761C15.9028 3.0207 16.0687 3.1116 16.1836 3.2488Q16.445 3.553 16.3884 4.1076C16.3212 4.774 16.1023 5.5045 15.7316 6.2989L15.6981 6.3703L15.7008 6.3854C15.735 6.5859 15.755 6.7762 15.7608 6.9566C16.0577 7.2626 16.1678 7.7141 16.0912 8.3111C16.0197 8.8705 15.8045 9.376 15.4456 9.8275L15.4413 9.833L15.4368 9.8384Q15.3224 9.9756 15.148 10.1256C15.0651 10.1962 14.9821 10.2575 14.899 10.3096Q15.6588 10.6496 16.0025 10.8651C16.8996 11.4278 17.3127 12.1332 17.2419 12.9812C17.171 13.8291 16.6466 14.456 15.6685 14.8616C15.2997 15.0146 14.6175 15.2065 13.622 15.4373L13.2105 15.5333L12.9105 15.6046L10.4665 16.1941C9.8656 16.339 9.5399 16.4315 9.4892 16.4716C9.4386 16.5117 9.2746 16.8072 8.9972 17.358L7.868 19.6004L7.7303 19.876L7.5447 20.2518L7.5443 20.2524C7.0939 21.1668 6.7524 21.7858 6.5197 22.1093C5.9023 22.9676 5.1713 23.3353 4.3268 23.2125C3.4823 23.0897 2.8865 22.529 2.5396 21.5304C2.4087 21.1539 2.2578 20.4631 2.0868 19.458L2.0156 19.0425L1.9623 18.7397L0.2793 9.3483L0.2476 9.174L0.2037 8.9365Q0.0021 7.8511 0 7.3902C-0.0036 6.6022 0.2634 5.9953 0.801 5.5694C1.3386 5.1435 1.9919 5.0214 2.761 5.203Q3.2108 5.3092 4.2261 5.7504L4.4494 5.8472L4.4803 5.8605C4.4008 5.5645 4.4022 5.2137 4.4847 4.808C4.5592 4.4432 4.7039 4.1005 4.9185 3.7798Q5.5093 2.9045 6.3014 2.8762C6.4561 2.7395 6.6136 2.6183 6.7739 2.5127L6.9113 2.2041Q7.4377 1.0311 7.9547 0.4443C8.2248 0.1424 8.4963 -0.0056 8.7693 0.0002L8.7722 0.0003ZM4.831 6.6624L4.3747 6.4675C4.2846 6.429 4.1552 6.3731 3.9864 6.2997C3.3424 6.0198 2.8879 5.8486 2.6229 5.786C2.043 5.6491 1.5604 5.7333 1.175 6.0386C1.1388 6.0673 1.1044 6.0972 1.0716 6.1284C1.1044 6.0972 1.1388 6.0673 1.1749 6.0387C1.5604 5.7333 2.043 5.6491 2.6229 5.786C2.8879 5.8486 3.3424 6.0198 3.9864 6.2997C4.1552 6.3731 4.2846 6.429 4.3747 6.4675L4.831 6.6625L4.831 6.6624ZM15.7595 7.2033C15.7597 7.198 15.7599 7.1927 15.7601 7.1875C15.76 7.1927 15.7598 7.198 15.7595 7.2033ZM10.3248 15.6118L10.3249 15.6118L12.7709 15.0217L12.7709 15.0217C12.9359 14.982 13.174 14.926 13.4855 14.8538C14.4487 14.6304 15.0993 14.4486 15.4375 14.3084C15.5299 14.2701 15.6171 14.2295 15.6989 14.1867C16.284 13.8811 16.5987 13.4625 16.6431 12.931C16.6494 12.8553 16.65 12.7809 16.6447 12.7079C16.6158 12.3062 16.4117 11.9452 16.0323 11.6251C15.9289 11.5378 15.8124 11.4535 15.6829 11.3723C15.3854 11.1857 14.8107 10.9136 13.9589 10.556L10.3248 15.6118Z" fill-rule="evenodd"/><path fill="#FFF" transform="matrix(0.783843 -0.62096 0.623226 0.782042 3.18646 14.7403)" d="M5.9276 11.755C6.6677 11.4122 7.0378 11.2407 7.4322 11.2407C7.8266 11.2407 8.1967 11.4122 8.9369 11.755L11.2175 12.8115C12.9843 13.63 14.1551 14.3096 14.6873 13.7438C15.2195 13.1781 14.4697 12.051 13.545 10.3374L9.0073 1.9292C8.3684 0.7454 8.049 0 7.4322 0C6.8154 0 6.496 0.7454 5.8571 1.9292L1.3195 10.3374C0.3947 12.051 -0.355 13.1781 0.1772 13.7438C0.7094 14.3096 1.8801 13.63 3.6469 12.8115L5.9276 11.755Z"/><path fill="#000" transform="matrix(0.783843 -0.62096 0.623226 0.782042 2.13208 14.6188)" d="M4.0475 14.5541C4.336 14.4173 4.5572 14.3133 4.7111 14.242L6.9917 13.1856C7.6319 12.889 8.0283 12.7407 8.1811 12.7407C8.3339 12.7407 8.7303 12.889 9.3705 13.1856L11.6512 14.242C11.8049 14.3133 12.0261 14.4173 12.3147 14.5541C13.2071 14.9771 13.8293 15.2386 14.1811 15.3387C14.9647 15.5615 15.5652 15.4512 15.9824 15.0077C16.3996 14.5642 16.4731 13.9582 16.2029 13.1896C16.0815 12.8445 15.7825 12.2395 15.3058 11.3745C15.1516 11.0948 15.0343 10.8804 14.9539 10.7313L10.4162 2.3231C10.3697 2.237 10.3033 2.1127 10.2171 1.9504C9.8879 1.3311 9.6391 0.9147 9.4709 0.7011C9.1027 0.2337 8.6728 0 8.1811 0C7.6893 0 7.2594 0.2337 6.8913 0.7011C6.723 0.9147 6.4743 1.3311 6.1451 1.9504C6.0587 2.1129 5.9924 2.2371 5.946 2.3231L1.4083 10.7313C1.3278 10.8804 1.2105 11.0948 1.0564 11.3745C0.5797 12.2395 0.2807 12.8445 0.1594 13.1896C-0.1109 13.9582 -0.0374 14.5642 0.3798 15.0077C0.797 15.4512 1.3974 15.5615 2.1811 15.3387C2.5329 15.2386 3.155 14.9771 4.0475 14.5541ZM6.3612 11.8245L4.0805 12.881C3.9227 12.9541 3.6976 13.0599 3.4051 13.1986C2.5875 13.5861 2.0428 13.8186 1.7708 13.8959C1.6604 13.9273 1.5713 13.9456 1.5033 13.9508C1.5127 13.8833 1.5364 13.7954 1.5744 13.6871C1.6682 13.4204 1.9334 12.8908 2.3701 12.0985C2.5263 11.815 2.6458 11.5967 2.7284 11.4436L7.266 3.0354C7.3139 2.9466 7.3818 2.8196 7.4696 2.6545C7.8787 1.8848 8.1159 1.5 8.1811 1.5C8.2463 1.5 8.4834 1.8848 8.8926 2.6545C8.9804 2.8197 9.0483 2.9467 9.0962 3.0354L13.6338 11.4436C13.7163 11.5965 13.8357 11.8148 13.9921 12.0985C14.4287 12.8908 14.694 13.4204 14.7878 13.6871C14.8258 13.7954 14.8495 13.8833 14.8589 13.9508C14.7909 13.9456 14.7017 13.9273 14.5914 13.8959C14.3194 13.8186 13.7746 13.5861 12.9572 13.1986C12.6645 13.0599 12.4393 12.9541 12.2817 12.881L10.001 11.8245C9.1608 11.4353 8.5542 11.2407 8.1811 11.2407C7.8079 11.2407 7.2013 11.4353 6.3612 11.8245Z" fill-rule="evenodd"/><path fill="#000" transform="matrix(0.99828 -0.0586321 0.0586321 0.99828 12.0117 10.793)" d="M4.4998 1.5173C4.4998 2.3458 3.4924 2.9993 2.2498 2.9993C1.0071 2.9993 0 2.3338 0 1.5054C0 0.677 1.0073 0 2.2499 0C3.4925 0 4.4998 0.6889 4.4998 1.5173Z"/><path fill="#000" transform="matrix(-0.756917 -0.653511 -0.653511 0.756917 21.3281 14.168)" d="M4.5004 1.4936C4.5004 2.322 3.4903 3.0011 2.2477 3.0011C1.005 3.0011 0 2.3238 0 1.4954C0 0.667 1.0083 0 2.2509 0C3.4936 0 4.5004 0.6652 4.5004 1.4936Z"/><path fill="#000" transform="matrix(1 0 0 1 12.4 4.09998)" d="M3.7264 0.0001C3.6256 -0.0021 3.5372 0.0594 3.3718 0.2443C3.0723 0.5842 2.7528 1.1272 2.4286 1.8498L2.2214 2.3148L2.0827 2.4079C1.9332 2.5062 1.7165 2.6787 1.5789 2.8073C1.4948 2.8858 1.4913 2.8859 1.4012 2.8784C1.0519 2.8499 0.6763 3.085 0.3857 3.5154C0.2621 3.7001 0.0852 4.1184 0.0424 4.3281C-0.0644 4.8534 0.0338 5.3063 0.3001 5.5105C0.3501 5.5488 0.3549 5.5609 0.358 5.6573C0.3733 6.0207 0.5351 6.5345 0.7588 6.9285C1.1332 7.5897 1.7999 8.1765 2.8362 8.757C3.2696 8.9988 4.3327 9.456 4.8314 9.6129C5.757 9.907 6.5886 10.0152 7.2523 9.9304C7.8425 9.8536 8.3568 9.6521 8.7803 9.3261C8.8698 9.2583 8.8772 9.2565 8.9249 9.2773C9.1597 9.3777 9.4568 9.3002 9.7292 9.0685C9.8065 9.0021 9.9039 8.9044 9.9458 8.8542C10.1998 8.5346 10.4152 8.0314 10.4659 7.635C10.5224 7.1945 10.4115 6.8246 10.1812 6.6794C10.1302 6.6473 10.1264 6.6406 10.1302 6.5706C10.137 6.4168 10.1121 6.0792 10.0792 5.8865L10.0439 5.6878L10.1582 5.4441C10.4518 4.8149 10.7094 3.9617 10.7613 3.4474C10.7838 3.2271 10.7671 3.1198 10.6984 3.0399C10.6567 2.9902 10.6511 2.9877 10.5348 2.9638C10.1989 2.8928 9.4343 3.0104 8.4785 3.28L8.2127 3.3546L8.0604 3.2449C7.5854 2.9034 7.1098 2.6399 6.6285 2.4507C6.1676 2.2685 5.8948 2.1866 5.446 2.0915L5.1759 2.0341L5.133 1.9487C4.7226 1.1251 4.2858 0.4351 4.0109 0.1738C3.9007 0.0709 3.7874 0.0016 3.7264 0.0001ZM8.2628 8.4938C7.383 9.6298 5.5616 9.0317 4.2139 8.4456C2.8661 7.8596 1.1449 6.9762 1.4172 5.5173C1.4581 5.3279 1.5498 5.1171 1.7331 4.6955C1.9164 4.2739 2.008 4.0632 2.1187 3.9039C2.5674 3.2585 3.3665 2.9438 4.1349 3.1098C4.3243 3.1507 4.5351 3.2424 4.9567 3.4257L7.3787 4.4788C7.8003 4.6621 8.011 4.7537 8.1702 4.8644C8.8156 5.3131 9.1304 6.1122 8.9644 6.8805C8.9234 7.0701 8.8318 7.2808 8.6485 7.7024C8.4652 8.124 8.3735 8.3348 8.2628 8.4938ZM7.1945 6.0329C7.2146 6.0837 7.2242 6.1365 7.2233 6.1912C7.2224 6.2458 7.211 6.2981 7.1892 6.3482C7.1675 6.3982 7.1369 6.4423 7.0976 6.4802C7.0582 6.5181 7.0131 6.5471 6.9622 6.567L6.5138 6.743L6.6892 7.1867C6.7093 7.2376 6.7189 7.2903 6.718 7.345C6.7171 7.3996 6.7058 7.452 6.684 7.502C6.6622 7.5521 6.6316 7.5961 6.5923 7.634C6.553 7.6719 6.5079 7.7009 6.457 7.7209C6.3509 7.7624 6.2457 7.7606 6.1411 7.7151C6.0365 7.6696 5.9633 7.5939 5.9215 7.488L5.6235 6.7344C5.6218 6.7302 5.6202 6.7259 5.6187 6.7217C5.6172 6.7173 5.6157 6.713 5.6143 6.7087C5.6101 6.7011 5.6062 6.6934 5.6025 6.6856C5.5988 6.6777 5.5954 6.6698 5.5922 6.6617C5.5721 6.6109 5.5625 6.5581 5.5634 6.5035C5.5643 6.4488 5.5757 6.3965 5.5974 6.3464C5.6192 6.2963 5.6498 6.2523 5.6891 6.2144C5.7284 6.1765 5.7735 6.1476 5.8245 6.1276L6.659 5.8001C6.765 5.7585 6.8703 5.7604 6.9748 5.8059C7.0794 5.8514 7.1526 5.9271 7.1945 6.0329ZM4.6518 5.364C4.7023 5.248 4.7043 5.1312 4.6579 5.0134C4.6116 4.8957 4.5304 4.8116 4.4143 4.7612C4.2983 4.7107 4.1814 4.7087 4.0637 4.755C3.946 4.8014 3.8619 4.8826 3.8114 4.9986L3.4432 5.8455C3.3927 5.9615 3.3907 6.0785 3.4371 6.1962C3.4834 6.3139 3.5646 6.398 3.6807 6.4485C3.7967 6.4989 3.9136 6.5009 4.0313 6.4546C4.149 6.4082 4.2331 6.327 4.2836 6.2109L4.6518 5.364Z" fill-rule="evenodd"/></svg>';

// ../workbuddy-browser-use/src/visual-layer/index.ts
function installWorkbuddyVisualLayer(options) {
  const CURSOR_WIDTH = 18;
  const CURSOR_HEIGHT = 25;
  const CURSOR_HOTSPOT_X = 1.5;
  const CURSOR_HOTSPOT_Y = 6.5;
  const MOVE_DURATION_MS = 280;
  document.getElementById(options.rootId)?.remove();
  const root = document.createElement("div");
  root.id = options.rootId;
  Object.assign(root.style, {
    all: "initial",
    position: "fixed",
    inset: "0",
    width: "100vw",
    height: "100vh",
    pointerEvents: "none",
    zIndex: "2147483647"
  });
  const shadow = root.attachShadow({ mode: "closed" });
  if (options.showFrame !== false) {
    const frame = document.createElement("div");
    Object.assign(frame.style, {
      all: "initial",
      display: "block",
      position: "fixed",
      inset: "0",
      boxSizing: "border-box",
      border: "0",
      borderRadius: "0",
      background: "radial-gradient(ellipse 72% 10px at 50% 0%, rgba(126, 255, 226, 0.72), rgba(14, 200, 169, 0.2) 48%, transparent 100%), radial-gradient(ellipse 72% 10px at 50% 100%, rgba(126, 255, 226, 0.62), rgba(14, 200, 169, 0.18) 48%, transparent 100%), radial-gradient(ellipse 10px 72% at 0% 50%, rgba(126, 255, 226, 0.62), rgba(14, 200, 169, 0.18) 48%, transparent 100%), radial-gradient(ellipse 10px 72% at 100% 50%, rgba(126, 255, 226, 0.62), rgba(14, 200, 169, 0.18) 48%, transparent 100%)",
      boxShadow: "inset 0 0 14px rgba(14, 200, 169, 0.2), inset 0 0 34px rgba(50, 230, 185, 0.08)",
      opacity: "0.42",
      pointerEvents: "none",
      willChange: "opacity, box-shadow"
    });
    frame.animate([
      {
        opacity: 0.36,
        boxShadow: "inset 0 0 12px rgba(14, 200, 169, 0.16), inset 0 0 28px rgba(50, 230, 185, 0.06)"
      },
      {
        opacity: 0.9,
        boxShadow: "inset 0 0 22px rgba(14, 200, 169, 0.38), inset 0 0 52px rgba(50, 230, 185, 0.18)"
      }
    ], {
      duration: 2200,
      direction: "alternate",
      easing: "ease-in-out",
      iterations: Infinity
    });
    shadow.append(frame);
  }
  (document.documentElement || document.body).append(root);
  if (options.showCursor === false) {
    return true;
  }
  const transformAt = (x, y) => `translate3d(${x - CURSOR_HOTSPOT_X}px, ${y - CURSOR_HOTSPOT_Y}px, 0)`;
  const target = options.to;
  const start = options.from ?? {
    x: Math.round(window.innerWidth / 2),
    y: Math.round(window.innerHeight / 2)
  };
  const cursor = document.createElement("div");
  Object.assign(cursor.style, {
    all: "initial",
    display: "block",
    position: "fixed",
    left: "0",
    top: "0",
    width: `${CURSOR_WIDTH}px`,
    height: `${CURSOR_HEIGHT}px`,
    maxWidth: "none",
    opacity: "1",
    pointerEvents: "none",
    userSelect: "none",
    transform: transformAt(start.x, start.y),
    willChange: "transform",
    filter: "drop-shadow(0 3px 8px rgba(0, 0, 0, 0.2))"
  });
  try {
    const parsed = new DOMParser().parseFromString(options.cursorSvg, "image/svg+xml");
    if (parsed.querySelector("parsererror")) {
      throw new Error("invalid WorkBuddy cursor SVG");
    }
    const svg = document.importNode(parsed.documentElement, true);
    svg.setAttribute("width", "100%");
    svg.setAttribute("height", "100%");
    cursor.append(svg);
  } catch {
    const image = document.createElement("img");
    image.alt = "";
    image.draggable = false;
    image.src = `data:image/svg+xml;base64,${window.btoa(String.fromCharCode(...new TextEncoder().encode(options.cursorSvg)))}`;
    Object.assign(image.style, { display: "block", width: "100%", height: "100%" });
    cursor.append(image);
  }
  shadow.append(cursor);
  if (!target) {
    return true;
  }
  const movement = cursor.animate([
    { transform: transformAt(start.x, start.y) },
    { transform: transformAt(target.x, target.y) }
  ], {
    duration: MOVE_DURATION_MS,
    easing: "cubic-bezier(0.22, 1, 0.36, 1)",
    fill: "forwards"
  });
  window.setTimeout(() => movement.finish(), MOVE_DURATION_MS + 50);
  const pulse = (delay) => {
    const render = () => {
      if (!root.isConnected) {
        return;
      }
      const ring = document.createElement("div");
      Object.assign(ring.style, {
        all: "initial",
        display: "block",
        position: "fixed",
        left: `${target.x - 13}px`,
        top: `${target.y - 13}px`,
        width: "26px",
        height: "26px",
        boxSizing: "border-box",
        border: "2px solid rgba(14, 200, 169, 0.95)",
        borderRadius: "999px",
        background: "rgba(50, 230, 185, 0.2)",
        boxShadow: "0 0 0 4px rgba(50, 230, 185, 0.1)",
        pointerEvents: "none",
        transform: "scale(0.35)",
        opacity: "1"
      });
      shadow.append(ring);
      const animation = ring.animate([
        { transform: "scale(0.35)", opacity: 1 },
        { transform: "scale(1.9)", opacity: 0 }
      ], { duration: 460, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)", fill: "forwards" });
      animation.finished.catch(() => void 0).finally(() => ring.remove());
    };
    if (delay === 0) {
      render();
    } else {
      window.setTimeout(render, delay);
    }
  };
  const clickCount = options.clickCount ?? 0;
  return movement.finished.catch(() => void 0).then(() => {
    cursor.style.transform = transformAt(target.x, target.y);
    for (let index = 0; index < clickCount; index += 1) {
      pulse(index * 130);
    }
    return true;
  });
}
function removeWorkbuddyVisualLayer(rootId) {
  document.getElementById(rootId)?.remove();
}

// src/favicon.ts
var MAX_FAVICON_BYTES = 256 * 1024;
var FAVICON_FETCH_TIMEOUT_MS = 1500;
var WORKBUDDY_FAVICON_MARKER = "workbuddy-browser-control";
async function workbuddyFaviconHref(originalHref) {
  return composeWorkbuddyFavicon(await loadFaviconDataUrl(originalHref));
}
function isWorkbuddyFaviconHref(href) {
  return href.startsWith("data:image/svg+xml") && href.includes(WORKBUDDY_FAVICON_MARKER);
}
function composeWorkbuddyFavicon(originalDataUrl) {
  const cursorDataUrl = imageDataUrl("image/svg+xml", new TextEncoder().encode(WORKBUDDY_CURSOR_SVG));
  const original = originalDataUrl ? `<image href="${escapeXmlAttribute(originalDataUrl)}" x="0" y="0" width="32" height="32" preserveAspectRatio="xMidYMid meet"/>` : '<rect width="32" height="32" rx="7" fill="#F4FBF9"/>';
  const cursor = originalDataUrl ? `<circle cx="23" cy="23" r="9" fill="white" fill-opacity="0.96"/><image href="${cursorDataUrl}" x="13" y="13" width="19" height="19"/>` : `<image href="${cursorDataUrl}" x="1" y="1" width="30" height="29"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><metadata>${WORKBUDDY_FAVICON_MARKER}</metadata>${original}${cursor}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
function installWorkbuddyFavicon(options) {
  document.getElementById(options.linkId)?.remove();
  const link = document.createElement("link");
  link.id = options.linkId;
  link.rel = "icon";
  link.type = "image/svg+xml";
  link.setAttribute("sizes", "any");
  link.href = options.href;
  (document.head || document.documentElement).append(link);
  return true;
}
function removeWorkbuddyFavicon(linkId) {
  document.getElementById(linkId)?.remove();
}
async function loadFaviconDataUrl(href) {
  if (!href || href.length > MAX_FAVICON_BYTES * 4 || isWorkbuddyFaviconHref(href)) {
    return void 0;
  }
  let url;
  try {
    url = new URL(href);
  } catch {
    return void 0;
  }
  if (!["data:", "http:", "https:"].includes(url.protocol)) {
    return void 0;
  }
  try {
    const response = await fetch(url.href, {
      cache: "force-cache",
      credentials: "omit",
      signal: AbortSignal.timeout(FAVICON_FETCH_TIMEOUT_MS)
    });
    if (!response.ok) {
      return void 0;
    }
    const bytes = new Uint8Array(await response.arrayBuffer());
    const contentType = response.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase();
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_FAVICON_BYTES || !contentType?.startsWith("image/")) {
      return void 0;
    }
    return imageDataUrl(contentType, bytes);
  } catch {
    return void 0;
  }
}
function imageDataUrl(contentType, bytes) {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 32768) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 32768));
  }
  return `data:${contentType};base64,${btoa(binary)}`;
}
function escapeXmlAttribute(value) {
  return value.replace(/[&"'<>]/g, (character) => ({
    "&": "&amp;",
    '"': "&quot;",
    "'": "&apos;",
    "<": "&lt;",
    ">": "&gt;"
  })[character]);
}

// src/cursor-visual.ts
var CLAIM_LAYER_ROOT_ID = "workbuddy-browser-use-layer-extension";
var ACTION_LAYER_ROOT_ID = "workbuddy-browser-use-layer-extension-action";
var positions = /* @__PURE__ */ new Map();
async function installClaimVisualLayer(tabId) {
  try {
    forgetCursorPosition(tabId);
    await removeActionLayers(tabId);
    await chrome.scripting.executeScript({
      target: { tabId },
      func: installWorkbuddyVisualLayer,
      args: [{
        rootId: CLAIM_LAYER_ROOT_ID,
        cursorSvg: WORKBUDDY_CURSOR_SVG
      }]
    });
    return true;
  } catch {
    return false;
  }
}
async function showTargetClickAnimation(target, clickCount) {
  const previous = positions.get(target.tabId);
  try {
    await removeActionLayers(target.tabId);
    if (target.frameId === 0) {
      await chrome.scripting.executeScript({
        target: { tabId: target.tabId, frameIds: [0] },
        func: installWorkbuddyVisualLayer,
        args: [{
          rootId: CLAIM_LAYER_ROOT_ID,
          cursorSvg: WORKBUDDY_CURSOR_SVG,
          ...previous?.frameId === 0 ? { from: previous.point } : {},
          to: target.point,
          clickCount
        }]
      });
      positions.set(target.tabId, { frameId: target.frameId, point: target.point });
      return;
    }
    await chrome.scripting.executeScript({
      target: { tabId: target.tabId, frameIds: [0] },
      func: installWorkbuddyVisualLayer,
      args: [{
        rootId: CLAIM_LAYER_ROOT_ID,
        cursorSvg: WORKBUDDY_CURSOR_SVG,
        showCursor: false
      }]
    });
    await chrome.scripting.executeScript({
      target: { tabId: target.tabId, frameIds: [target.frameId] },
      func: installWorkbuddyVisualLayer,
      args: [{
        rootId: ACTION_LAYER_ROOT_ID,
        cursorSvg: WORKBUDDY_CURSOR_SVG,
        showFrame: false,
        ...previous?.frameId === target.frameId ? { from: previous.point } : {},
        to: target.point,
        clickCount
      }]
    });
    positions.set(target.tabId, { frameId: target.frameId, point: target.point });
  } catch {
  }
}
function forgetCursorPosition(tabId) {
  positions.delete(tabId);
}
async function removeVisualLayers(tabId) {
  forgetCursorPosition(tabId);
  await removeActionLayers(tabId);
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      func: removeWorkbuddyVisualLayer,
      args: [CLAIM_LAYER_ROOT_ID]
    });
  } catch {
  }
}
async function removeActionLayers(tabId) {
  try {
    await chrome.scripting.executeScript({
      target: { tabId, allFrames: true },
      func: removeWorkbuddyVisualLayer,
      args: [ACTION_LAYER_ROOT_ID]
    });
  } catch {
  }
}

// src/debugger-session.ts — Firefox port: chrome.debugger (CDP) does not exist in
// Firefox, so debugger "sessions" are no-ops. Input injection is synthesized in
// the page instead (see the Firefox input layer below).
async function acquireDebugger() {
  return;
}
async function releaseDebugger() {
  return;
}
function forgetDebuggerAttachment() {
  return;
}
function resetDebuggerSessions() {
  return;
}

// src/cua-driver.ts
var POST_ACTION_DELAY_MS = 75;
async function executeCua(method, raw, signal, captureScreenshot2) {
  const params = exactRecord(raw, "CUA params");
  if (method === "cua.execute") {
    const actions = validateBatch(params.actions);
    const results = [];
    for (const action of actions) {
      throwIfAborted(signal, results.length > 0 ? "applied" : "not_started");
      const { type, ...rest } = action;
      try {
        if (type === "screenshot") {
          results.push(await captureScreenshot2({ ...params, ...rest }));
        } else {
          const normalized = type === "doubleClick" ? "double_click" : type;
          results.push(await executeCua(`cua.${normalized}`, { ...params, ...rest }, signal, captureScreenshot2));
        }
      } catch (error) {
        if (signal.aborted && results.length > 0) {
          throw browserProviderError(
            "cancelled",
            "Browser batch was cancelled after applying an earlier action",
            "applied"
          );
        }
        throw error;
      }
    }
    return results;
  }
  const target = { tabId: providerTabId(params.tabId) };
  return withDebugger(target, signal, async (session) => {
    switch (method) {
      case "cua.click":
        return click(session, params, 1, signal);
      case "cua.double_click":
        return click(session, params, 2, signal);
      case "cua.move":
        return move(session, params, signal);
      case "cua.drag":
        return drag(session, params, signal);
      case "cua.scroll":
        return scroll(session, params, signal);
      case "cua.keypress":
        return keypress(session, params.keys, signal);
      case "cua.type":
        return typeText(session, params.text, signal);
      default:
        throw browserProviderError("unsupported_method", `unsupported CUA method ${method}`);
    }
  });
}
function validateBatch(value) {
  if (!Array.isArray(value) || value.length === 0 || value.length > BROWSER_PROVIDER_LIMITS.batchActions) {
    throw browserProviderError("invalid_params", "actions must be a non-empty bounded array");
  }
  return value.map((actionValue, index) => {
    const action = exactRecord(actionValue, `batch action ${index}`);
    if (typeof action.type !== "string") {
      throw browserProviderError("invalid_params", "batch action type is required");
    }
    const { type, ...rest } = action;
    const normalized = type === "doubleClick" ? "double_click" : type;
    switch (normalized) {
      case "click":
      case "double_click":
        point(rest);
        mouseButton(rest.button);
        if (rest.keypress !== void 0) {
          keySequence(rest.keypress);
        }
        break;
      case "move":
        point(rest);
        if (rest.keys !== void 0) {
          keySequence(rest.keys);
        }
        break;
      case "drag":
        if (!Array.isArray(rest.path) || rest.path.length < 2 || rest.path.length > BROWSER_PROVIDER_LIMITS.dragPoints) {
          throw browserProviderError("invalid_params", "drag path is invalid");
        }
        rest.path.forEach((entry, pathIndex) => point(exactRecord(entry, `path[${pathIndex}]`)));
        if (rest.keys !== void 0) {
          keySequence(rest.keys);
        }
        break;
      case "scroll":
        point(rest);
        finite(rest.scrollX, "scrollX");
        finite(rest.scrollY, "scrollY");
        if (rest.keypress !== void 0) {
          keySequence(rest.keypress);
        }
        break;
      case "keypress":
        keySequence(rest.keys);
        break;
      case "type":
        if (typeof rest.text !== "string" || rest.text.length > BROWSER_PROVIDER_LIMITS.textCharacters) {
          throw browserProviderError("invalid_params", "text is invalid or exceeds the limit");
        }
        break;
      case "screenshot":
        break;
      default:
        throw browserProviderError("invalid_params", `unsupported batch action ${type}`);
    }
    return action;
  });
}
// src/firefox-input-layer.ts — Firefox port of the CUA driver.
// Firefox has no chrome.debugger API, so mouse/keyboard input is synthesized
// inside the page with DOM events. Events are untrusted (isTrusted=false);
// the vast majority of sites behave identically, but pages that explicitly
// check isTrusted will not respond.
function workbuddySyntheticInput(input) {
  const KIND = input && typeof input === "object" ? String(input.kind ?? "") : "";
  const MASK = Number.isFinite(input?.modifiers) ? input.modifiers : 0;
  const mod = { altKey: !!(MASK & 1), ctrlKey: !!(MASK & 2), metaKey: !!(MASK & 4), shiftKey: !!(MASK & 8) };
  const win0 = window;
  const docAt = (x, y) => {
    let doc = document;
    let px = Number(x);
    let py = Number(y);
    for (let depth = 0; depth < 8; depth += 1) {
      let element = null;
      try {
        element = doc.elementFromPoint(px, py);
      } catch {
        element = null;
      }
      if (!element) {
        return { doc, element: null, px, py };
      }
      const tag = element.localName ? element.localName.toLowerCase() : "";
      if (tag === "iframe" || tag === "frame") {
        let inner = null;
        try {
          inner = element.contentDocument;
        } catch {
          inner = null;
        }
        if (inner && inner.documentElement) {
          const rect = element.getBoundingClientRect();
          px = px - rect.left - element.clientLeft;
          py = py - rect.top - element.clientTop;
          doc = inner;
          continue;
        }
      }
      return { doc, element, px, py };
    }
    return { doc, element: null, px, py };
  };
  const activeDoc = () => {
    let doc = document;
    for (let depth = 0; depth < 8; depth += 1) {
      let element = null;
      try {
        element = doc.activeElement;
      } catch {
        break;
      }
      const tag = element && element.localName ? element.localName.toLowerCase() : "";
      if (tag === "iframe" || tag === "frame") {
        let inner = null;
        try {
          inner = element.contentDocument;
        } catch {
          inner = null;
        }
        if (inner) {
          doc = inner;
          continue;
        }
      }
      break;
    }
    return doc;
  };
  const fire = (target, event) => {
    try {
      target.dispatchEvent(event);
    } catch {
    }
  };
  const mouseInit = (doc, px, py, extra) => Object.assign({
    bubbles: true,
    cancelable: true,
    composed: true,
    view: doc.defaultView,
    clientX: Math.round(px),
    clientY: Math.round(py),
    screenX: Math.round(px),
    screenY: Math.round(py + 80),
    relatedTarget: null
  }, mod, extra ?? {});
  const pointerInit = (doc, px, py, extra) => Object.assign(mouseInit(doc, px, py, extra), {
    pointerId: 1,
    pointerType: "mouse",
    isPrimary: true,
    width: 1,
    height: 1,
    pressure: extra && extra.pressure !== void 0 ? extra.pressure : 0
  });
  const makePointerEvent = (doc, type, init) => {
    const Ctor = win0.PointerEvent ? win0.PointerEvent : win0.MouseEvent;
    return new Ctor(type, init);
  };
  const buttonIndex = (button) => button === "middle" ? 1 : button === "right" ? 2 : 0;
  const buttonsMask = (button) => button === "middle" ? 4 : button === "right" ? 2 : 1;
  const applyInsert = (doc, text) => {
    const editable = doc.activeElement;
    const isEditable = !!editable && (editable.isContentEditable || /^(input|textarea)$/i.test(editable.localName ?? ""));
    if (!isEditable) {
      return false;
    }
    const before = new InputEvent("beforeinput", {
      bubbles: true,
      cancelable: true,
      composed: true,
      inputType: "insertText",
      data: text,
      view: doc.defaultView
    });
    fire(editable, before);
    if (before.defaultPrevented) {
      return true;
    }
    if (editable.isContentEditable) {
      let inserted = false;
      try {
        inserted = doc.execCommand("insertText", false, text);
      } catch {
        inserted = false;
      }
      return inserted || true;
    }
    const win = doc.defaultView;
    const proto = editable.localName.toLowerCase() === "textarea" ? win.HTMLTextAreaElement.prototype : win.HTMLInputElement.prototype;
    const descriptor = Object.getOwnPropertyDescriptor(proto, "value");
    const current = typeof editable.value === "string" ? editable.value : "";
    if (descriptor && typeof descriptor.set === "function") {
      descriptor.set.call(editable, current + text);
    } else {
      editable.value = current + text;
    }
    fire(editable, new InputEvent("input", {
      bubbles: true,
      composed: true,
      inputType: "insertText",
      data: text,
      view: win
    }));
    return true;
  };
  if (KIND === "click") {
    const located = docAt(input.x, input.y);
    const { doc, element, px, py } = located;
    if (!element) {
      return { ok: false, error: "no element at point" };
    }
    const button = input.button === "middle" || input.button === "right" ? input.button : "left";
    const count = Math.max(1, Math.min(3, Number(input.clickCount) || 1));
    const btn = buttonIndex(button);
    const downButtons = buttonsMask(button);
    fire(element, makePointerEvent(doc, "pointerover", pointerInit(doc, px, py, { button: 0, buttons: 0, detail: 0 })));
    fire(element, new MouseEvent("mouseover", mouseInit(doc, px, py, { button: 0, buttons: 0, detail: 0 })));
    fire(element, makePointerEvent(doc, "pointermove", pointerInit(doc, px, py, { button: 0, buttons: 0, detail: 0 })));
    fire(element, new MouseEvent("mousemove", mouseInit(doc, px, py, { button: 0, buttons: 0, detail: 0 })));
    for (let round = 1; round <= count; round += 1) {
      fire(element, makePointerEvent(doc, "pointerdown", pointerInit(doc, px, py, { button: btn, buttons: downButtons, detail: round, pressure: 0.5 })));
      fire(element, new MouseEvent("mousedown", mouseInit(doc, px, py, { button: btn, buttons: downButtons, detail: round })));
    }
    try {
      const tag = element.localName ? element.localName.toLowerCase() : "";
      if (typeof element.focus === "function" && !element.disabled && (element.isContentEditable || ["input", "textarea", "select", "button", "a", "area", "object"].includes(tag) || element.hasAttribute("tabindex"))) {
        element.focus({ preventScroll: true });
      }
    } catch {
    }
    for (let round = 1; round <= count; round += 1) {
      fire(element, makePointerEvent(doc, "pointerup", pointerInit(doc, px, py, { button: btn, buttons: 0, detail: round })));
      fire(element, new MouseEvent("mouseup", mouseInit(doc, px, py, { button: btn, buttons: 0, detail: round })));
      fire(element, new MouseEvent("click", mouseInit(doc, px, py, { button: btn, buttons: 0, detail: round })));
      if (count === 2 && round === 2) {
        fire(element, new MouseEvent("dblclick", mouseInit(doc, px, py, { button: 0, buttons: 0, detail: 2 })));
      }
    }
    return { ok: true };
  }
  if (KIND === "move") {
    const { doc, element, px, py } = docAt(input.x, input.y);
    if (!element) {
      return { ok: true };
    }
    const state = globalThis.__workbuddyFirefoxHover ??= { element: null };
    const previous = state.element;
    if (previous && previous !== element && previous.isConnected && previous.ownerDocument) {
      const pdoc = previous.ownerDocument;
      fire(previous, makePointerEvent(pdoc, "pointerout", pointerInit(pdoc, px, py, { button: 0, buttons: 0, detail: 0 })));
      fire(previous, new MouseEvent("mouseout", mouseInit(pdoc, px, py, { button: 0, buttons: 0, detail: 0 })));
    }
    fire(element, makePointerEvent(doc, "pointerover", pointerInit(doc, px, py, { button: 0, buttons: 0, detail: 0 })));
    fire(element, new MouseEvent("mouseover", mouseInit(doc, px, py, { button: 0, buttons: 0, detail: 0 })));
    fire(element, makePointerEvent(doc, "pointermove", pointerInit(doc, px, py, { button: 0, buttons: 0, detail: 0 })));
    fire(element, new MouseEvent("mousemove", mouseInit(doc, px, py, { button: 0, buttons: 0, detail: 0 })));
    state.element = element;
    return { ok: true };
  }
  if (KIND === "drag") {
    const path = Array.isArray(input.path) ? input.path : [];
    if (path.length < 2) {
      return { ok: false, error: "drag path too short" };
    }
    const start = docAt(path[0].x, path[0].y);
    if (!start.element) {
      return { ok: false, error: "no element at drag start" };
    }
    const element = start.element;
    const doc = start.doc;
    const at = (raw) => docAt(raw.x, raw.y);
    fire(element, makePointerEvent(doc, "pointerdown", pointerInit(doc, start.px, start.py, { button: 0, buttons: 1, detail: 1, pressure: 0.5 })));
    fire(element, new MouseEvent("mousedown", mouseInit(doc, start.px, start.py, { button: 0, buttons: 1, detail: 1 })));
    let dragTarget = null;
    try {
      dragTarget = element.closest("[draggable='true']");
    } catch {
      dragTarget = null;
    }
    const fireDragEvent = (target, type, px, py) => {
      try {
        const init = Object.assign(mouseInit(doc, px, py, { button: 0, buttons: 1, detail: 1 }), { dataTransfer: new DataTransfer() });
        fire(target, new DragEvent(type, init));
      } catch {
      }
    };
    if (dragTarget) {
      fireDragEvent(dragTarget, "dragstart", start.px, start.py);
    }
    for (const raw of path.slice(1)) {
      const located = at(raw);
      const over = located.element ?? element;
      fire(over, makePointerEvent(doc, "pointermove", pointerInit(doc, located.px, located.py, { button: 0, buttons: 1, detail: 1, pressure: 0.5 })));
      fire(over, new MouseEvent("mousemove", mouseInit(doc, located.px, located.py, { button: 0, buttons: 1, detail: 1 })));
      if (dragTarget) {
        fireDragEvent(over, "drag", located.px, located.py);
      }
    }
    const end = at(path[path.length - 1]);
    const endOver = end.element ?? element;
    fire(endOver, makePointerEvent(doc, "pointerup", pointerInit(doc, end.px, end.py, { button: 0, buttons: 0, detail: 1 })));
    fire(endOver, new MouseEvent("mouseup", mouseInit(doc, end.px, end.py, { button: 0, buttons: 0, detail: 1 })));
    if (dragTarget) {
      fireDragEvent(endOver, "dragend", end.px, end.py);
    }
    return { ok: true };
  }
  if (KIND === "scroll") {
    const deltaX = Number.isFinite(input.deltaX) ? input.deltaX : 0;
    const deltaY = Number.isFinite(input.deltaY) ? input.deltaY : 0;
    const { doc, element, px, py } = docAt(input.x, input.y);
    const target = element ?? doc.documentElement;
    const event = new WheelEvent("wheel", Object.assign(mouseInit(doc, px, py, { button: 0, buttons: 0, detail: 0 }), {
      deltaX,
      deltaY,
      deltaZ: 0,
      deltaMode: 0
    }));
    fire(target, event);
    if (!event.defaultPrevented) {
      let scroller = null;
      let node = element;
      while (node && node !== doc.documentElement) {
        let style = null;
        try {
          style = doc.defaultView.getComputedStyle(node);
        } catch {
          break;
        }
        const scrollableY = node.scrollHeight > node.clientHeight + 1 && /(auto|scroll|overlay)/.test(style.overflowY);
        const scrollableX = node.scrollWidth > node.clientWidth + 1 && /(auto|scroll|overlay)/.test(style.overflowX);
        if (deltaY !== 0 && scrollableY || deltaX !== 0 && scrollableX) {
          scroller = node;
          break;
        }
        const root = node.getRootNode ? node.getRootNode() : null;
        node = node.parentElement ?? (root && root instanceof ShadowRoot ? root.host : null);
      }
      if (!scroller) {
        scroller = doc.scrollingElement ?? doc.documentElement;
      }
      try {
        scroller.scrollLeft += deltaX;
        scroller.scrollTop += deltaY;
      } catch {
      }
    }
    return { ok: true, prevented: event.defaultPrevented === true };
  }
  if (KIND === "type") {
    const text = typeof input.text === "string" ? input.text : "";
    const doc = activeDoc();
    if (!applyInsert(doc, text)) {
      return { ok: false, error: "no editable element focused" };
    }
    return { ok: true };
  }
  if (KIND === "keypress") {
    const keys = Array.isArray(input.keys) ? input.keys : String(input.keys ?? "").split("+");
    const lowered = keys.map((value) => String(value).toLowerCase());
    const selectAll = lowered.includes("a") && ["ctrl", "control", "meta", "cmd", "command"].some((name) => lowered.includes(name));
    const ordinary = keys.filter((key) => !["alt", "option", "ctrl", "control", "meta", "cmd", "command", "shift"].includes(String(key).toLowerCase()));
    const targets = ordinary.length > 0 ? ordinary : keys;
    const doc = activeDoc();
    const active = doc.activeElement ?? doc.body;
    const eventTarget = active && active !== doc.body ? active : doc;
    const special = {
      enter: ["Enter", "Enter", 13],
      tab: ["Tab", "Tab", 9],
      escape: ["Escape", "Escape", 27],
      backspace: ["Backspace", "Backspace", 8],
      delete: ["Delete", "Delete", 46],
      space: [" ", "Space", 32],
      arrowup: ["ArrowUp", "ArrowUp", 38],
      arrowdown: ["ArrowDown", "ArrowDown", 40],
      arrowleft: ["ArrowLeft", "ArrowLeft", 37],
      arrowright: ["ArrowRight", "ArrowRight", 39],
      home: ["Home", "Home", 36],
      end: ["End", "End", 35],
      pageup: ["PageUp", "PageUp", 33],
      pagedown: ["PageDown", "PageDown", 34]
    };
    let applied = null;
    for (const raw of targets) {
      const key = String(raw);
      const keyLowered = key.toLowerCase();
      let keyName = key;
      let code = "";
      let keyCode = 0;
      let text = null;
      const mapped = special[keyLowered];
      if (mapped) {
        keyName = mapped[0];
        code = mapped[1];
        keyCode = mapped[2];
        if (keyLowered === "space") {
          text = " ";
        }
      } else if ([...key].length === 1) {
        keyName = key;
        code = /^[a-z]$/i.test(key) ? "Key" + key.toUpperCase() : /^[0-9]$/.test(key) ? "Digit" + key : "";
        keyCode = key.toUpperCase().charCodeAt(0);
        text = key;
      } else {
        continue;
      }
      const keyInit = (type) => Object.assign({
        bubbles: true,
        cancelable: true,
        composed: true,
        view: doc.defaultView,
        key: keyName,
        code,
        location: 0,
        repeat: false,
        isComposing: false,
        charCode: type === "keypress" && text ? text.charCodeAt(0) : 0,
        keyCode
      }, mod);
      const down = new KeyboardEvent("keydown", keyInit("keydown"));
      fire(eventTarget, down);
      if (text) {
        fire(eventTarget, new KeyboardEvent("keypress", keyInit("keypress")));
      }
      if (!down.defaultPrevented) {
        if (text && (MASK & 7) === 0) {
          if (applyInsert(doc, text)) {
            applied = "typed";
          }
        } else if (selectAll && keyLowered === "a") {
          const editable = doc.activeElement;
          if (editable && typeof editable.select === "function") {
            try {
              editable.select();
              applied = "selected";
            } catch {
            }
          }
        } else if (keyLowered === "backspace" || keyLowered === "delete") {
          const editable = doc.activeElement;
          const isField = !!editable && !editable.isContentEditable && /^(input|textarea)$/i.test(editable.localName ?? "");
          if (isField && typeof editable.value === "string" && (editable.selectionStart ?? 0) === (editable.selectionEnd ?? 0)) {
            const caret = editable.selectionStart ?? editable.value.length;
            const win = doc.defaultView;
            const proto = editable.localName.toLowerCase() === "textarea" ? win.HTMLTextAreaElement.prototype : win.HTMLInputElement.prototype;
            const descriptor = Object.getOwnPropertyDescriptor(proto, "value");
            const current = editable.value;
            let next = current;
            let nextCaret = caret;
            if (keyLowered === "backspace" && caret > 0) {
              next = current.slice(0, caret - 1) + current.slice(caret);
              nextCaret = caret - 1;
            } else if (keyLowered === "delete" && caret < current.length) {
              next = current.slice(0, caret) + current.slice(caret + 1);
            }
            if (next !== current) {
              if (descriptor && typeof descriptor.set === "function") {
                descriptor.set.call(editable, next);
              } else {
                editable.value = next;
              }
              try {
                editable.setSelectionRange(nextCaret, nextCaret);
              } catch {
              }
              fire(editable, new InputEvent("input", {
                bubbles: true,
                composed: true,
                inputType: keyLowered === "backspace" ? "deleteContentBackward" : "deleteContentForward",
                data: null,
                view: win
              }));
              applied = "deleted";
            }
          }
        } else if (keyLowered === "enter") {
          const editable = doc.activeElement;
          if (editable && !editable.isContentEditable && editable.localName && editable.localName.toLowerCase() === "textarea") {
            if (applyInsert(doc, "\n")) {
              applied = "newline";
            }
          } else if (editable && /^(input|select)$/i.test(editable.localName ?? "")) {
            fire(editable, new Event("change", { bubbles: true, composed: true }));
            applied = "change";
          }
        }
      }
      fire(eventTarget, new KeyboardEvent("keyup", keyInit("keyup")));
    }
    return { ok: true, applied };
  }
  return { ok: false, error: "unknown input kind " + KIND };
}
async function dispatchSynthetic(tabId, frameId, payload, signal) {
  throwIfAborted(signal);
  const target = frameId === 0 || frameId === void 0 ? { tabId } : { tabId, frameIds: [frameId] };
  let results;
  try {
    results = await chrome.scripting.executeScript({
      target,
      func: workbuddySyntheticInput,
      args: [payload]
    });
  } catch (error) {
    throw browserProviderError("internal", `synthetic input injection failed: ${String(error)}`, "unknown");
  }
  throwIfAborted(signal);
  const result = record(results[0]?.result);
  if (result.ok !== true) {
    throw browserProviderError("internal", `synthetic input rejected: ${typeof result.error === "string" ? result.error : "unknown"}`, "unknown");
  }
  return result;
}
async function click(target, params, count, signal) {
  const at = point(params);
  const button = mouseButton(params.button);
  const modifiers = modifierMask(params.keypress);
  await showTargetClickAnimation({ tabId: target.tabId, frameId: 0, point: at }, count);
  throwIfAborted(signal);
  await dispatchSynthetic(target.tabId, 0, { kind: "click", x: at.x, y: at.y, clickCount: count, button, modifiers }, signal);
  return null;
}
async function move(target, params, signal) {
  const at = point(params);
  await dispatchSynthetic(target.tabId, 0, { kind: "move", x: at.x, y: at.y, modifiers: modifierMask(params.keys) }, signal);
  await repaint(signal);
  return null;
}
async function drag(target, params, signal) {
  if (!Array.isArray(params.path) || params.path.length < 2 || params.path.length > BROWSER_PROVIDER_LIMITS.dragPoints) {
    throw browserProviderError("invalid_params", "drag path is invalid");
  }
  const path = params.path.map((entry, index) => point(exactRecord(entry, `path[${index}]`)));
  await dispatchSynthetic(target.tabId, 0, { kind: "drag", path, modifiers: modifierMask(params.keys) }, signal);
  await repaint(signal);
  return null;
}
async function scroll(target, params, signal) {
  const at = point(params);
  await dispatchSynthetic(target.tabId, 0, {
    kind: "scroll",
    x: at.x,
    y: at.y,
    deltaX: finite(params.scrollX ?? 0, "scrollX"),
    deltaY: finite(params.scrollY ?? 0, "scrollY"),
    modifiers: modifierMask(params.keypress)
  }, signal);
  await repaint(signal);
  return null;
}
async function keypress(target, raw, signal) {
  const keys = keySequence(raw);
  await dispatchSynthetic(target.tabId, 0, { kind: "keypress", keys, modifiers: modifierMask(keys) }, signal);
  await repaint(signal);
  return null;
}
async function typeText(target, value, signal) {
  if (typeof value !== "string" || value.length > BROWSER_PROVIDER_LIMITS.textCharacters) {
    throw browserProviderError("invalid_params", "text is invalid or exceeds the limit");
  }
  await dispatchSynthetic(target.tabId, 0, { kind: "type", text: value }, signal);
  await repaint(signal);
  return null;
}
async function withDebugger(target, signal, work) {
  throwIfAborted(signal);
  return work(target);
}
function point(value) {
  const x = finite(value.x, "x");
  const y = finite(value.y, "y");
  if (x < 0 || y < 0) {
    throw browserProviderError("invalid_params", "coordinates must be non-negative");
  }
  return { x, y };
}
function finite(value, label) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw browserProviderError("invalid_params", `${label} must be a finite number`);
  }
  return value;
}
function mouseButton(value) {
  if (value === void 0 || value === 1 || value === "left") {
    return "left";
  }
  if (value === 2 || value === "middle") {
    return "middle";
  }
  if (value === 3 || value === "right") {
    return "right";
  }
  throw browserProviderError("invalid_params", "mouse button is invalid");
}
function keySequence(value) {
  const values = typeof value === "string" ? value.split("+") : value;
  if (!Array.isArray(values) || values.length === 0 || values.length > BROWSER_PROVIDER_LIMITS.keySequence || values.some((item) => typeof item !== "string" || !item.trim())) {
    throw browserProviderError("invalid_params", "key sequence is invalid");
  }
  return values.map((value2) => String(value2).trim());
}
function modifierMask(value) {
  if (value === void 0) {
    return 0;
  }
  const keys = Array.isArray(value) && value.every((item) => typeof item === "string") ? value : keySequence(value);
  return keys.reduce((mask, key) => {
    switch (key.toLowerCase()) {
      case "alt":
      case "option":
        return mask | 1;
      case "ctrl":
      case "control":
        return mask | 2;
      case "meta":
      case "cmd":
      case "command":
        return mask | 4;
      case "shift":
        return mask | 8;
      default:
        return mask;
    }
  }, 0);
}
function isModifier(value) {
  return ["alt", "option", "ctrl", "control", "meta", "cmd", "command", "shift"].includes(value.toLowerCase());
}
function keyValue(value) {
  const aliases = {
    enter: ["Enter", "Enter", 13],
    tab: ["Tab", "Tab", 9],
    escape: ["Escape", "Escape", 27],
    backspace: ["Backspace", "Backspace", 8],
    delete: ["Delete", "Delete", 46],
    space: [" ", "Space", 32],
    arrowup: ["ArrowUp", "ArrowUp", 38],
    arrowdown: ["ArrowDown", "ArrowDown", 40],
    arrowleft: ["ArrowLeft", "ArrowLeft", 37],
    arrowright: ["ArrowRight", "ArrowRight", 39],
    home: ["Home", "Home", 36],
    end: ["End", "End", 35],
    pageup: ["PageUp", "PageUp", 33],
    pagedown: ["PageDown", "PageDown", 34],
    alt: ["Alt", "AltLeft", 18],
    option: ["Alt", "AltLeft", 18],
    ctrl: ["Control", "ControlLeft", 17],
    control: ["Control", "ControlLeft", 17],
    meta: ["Meta", "MetaLeft", 91],
    cmd: ["Meta", "MetaLeft", 91],
    command: ["Meta", "MetaLeft", 91],
    shift: ["Shift", "ShiftLeft", 16]
  };
  const alias = aliases[value.toLowerCase()];
  if (alias) {
    return { key: alias[0], code: alias[1], virtualKey: alias[2], ...alias[0] === " " ? { text: " " } : {} };
  }
  if ([...value].length === 1) {
    const upper = value.toUpperCase();
    return { key: value, code: /^[A-Z]$/u.test(upper) ? `Key${upper}` : `Digit${value}`, virtualKey: upper.charCodeAt(0), text: value };
  }
  throw browserProviderError("invalid_params", `unsupported key ${value}`);
}
function throwIfAborted(signal, outcome = "not_started") {
  if (signal.aborted) {
    if (outcome === "applied") {
      throw browserProviderError("cancelled", "Browser command was cancelled", outcome);
    }
    throw signal.reason;
  }
}
async function repaint(signal) {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, POST_ACTION_DELAY_MS);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(signal.reason);
    }, { once: true });
  });
}

// src/dom-cua-driver.ts
async function captureVisibleDom(tabId) {
  const results = await chrome.scripting.executeScript({
    target: { tabId, allFrames: true },
    world: "ISOLATED",
    func: captureFrameDom,
    args: [{
      maxCharacters: BROWSER_PROVIDER_LIMITS.domSnapshotCharacters,
      maxElements: BROWSER_PROVIDER_LIMITS.domSnapshotElements
    }]
  });
  const lines = [];
  const nodes = /* @__PURE__ */ new Map();
  let nextId = 1;
  let characters = 0;
  for (const frame of results) {
    const result = record(frame.result);
    if (!Array.isArray(result.items)) {
      continue;
    }
    for (const raw of result.items) {
      const item = record(raw);
      if (typeof item.localId !== "string" || typeof item.line !== "string") {
        continue;
      }
      const publicId = String(nextId++);
      const line = item.line.replace("__NODE_ID__", publicId);
      const addition = line.length + (lines.length > 0 ? 1 : 0);
      if (lines.length >= BROWSER_PROVIDER_LIMITS.domSnapshotElements || characters + addition > BROWSER_PROVIDER_LIMITS.domSnapshotCharacters) {
        break;
      }
      lines.push(line);
      characters += addition;
      nodes.set(publicId, { frameId: frame.frameId ?? 0, localId: item.localId });
    }
  }
  return { snapshot: lines.join("\n"), nodes };
}
async function executeDomCua(method, rawParams, nodes, signal, captureScreenshot2) {
  const params = exactRecord(rawParams, "DOM CUA params");
  const tabId = providerTabId(params.tabId);
  if (method === "dom_cua.get_visible_dom") {
    return (await captureVisibleDom(tabId)).snapshot;
  }
  if (method === "dom_cua.keypress") {
    return executeCua("cua.keypress", params, signal, captureScreenshot2);
  }
  if (method === "dom_cua.type") {
    return executeCua("cua.type", params, signal, captureScreenshot2);
  }
  const nodeId = typeof params.node_id === "string" ? params.node_id : "";
  const node = nodes?.get(nodeId);
  if (method === "dom_cua.scroll" && !nodeId) {
    const x = finite2(params.x, "x");
    const y = finite2(params.y, "y");
    const results2 = await chrome.scripting.executeScript({
      target: { tabId },
      world: "ISOLATED",
      func: scrollViewport,
      args: [{ x, y }]
    });
    if (signal.aborted) {
      throw signal.reason;
    }
    if (record(results2[0]?.result).ok !== true) {
      throw browserProviderError("internal", "viewport scroll could not be applied", "unknown");
    }
    return null;
  }
  if (!node) {
    throw browserProviderError("stale_tab", "DOM node_id is stale; capture visible DOM again");
  }
  if (signal.aborted) {
    throw signal.reason;
  }
  if (method === "dom_cua.click" || method === "dom_cua.double_click") {
    const resolved = await chrome.scripting.executeScript({
      target: { tabId, frameIds: [node.frameId] },
      world: "ISOLATED",
      func: resolveDomActionPoint,
      args: [{ localId: node.localId }]
    });
    if (signal.aborted) {
      throw signal.reason;
    }
    const resolution = record(resolved[0]?.result);
    const resolvedPoint = record(resolution.point);
    if (resolution.ok !== true || typeof resolvedPoint.x !== "number" || typeof resolvedPoint.y !== "number") {
      throw browserProviderError("stale_tab", "DOM node is no longer available");
    }
    const localPoint = { x: resolvedPoint.x, y: resolvedPoint.y };
    const clickCount = method === "dom_cua.double_click" ? 2 : 1;
    await showTargetClickAnimation({
      tabId,
      frameId: node.frameId,
      point: localPoint
    }, clickCount);
    if (signal.aborted) {
      throw signal.reason;
    }
    await dispatchSynthetic(tabId, node.frameId, { kind: "click", x: localPoint.x, y: localPoint.y, clickCount, button: "left", modifiers: 0 }, signal);
    return null;
  }
  const results = await chrome.scripting.executeScript({
    target: { tabId, frameIds: [node.frameId] },
    world: "ISOLATED",
    func: applyDomScroll,
    args: [{
      localId: node.localId,
      x: params.x,
      y: params.y
    }]
  });
  if (signal.aborted) {
    throw signal.reason;
  }
  const result = record(results[0]?.result);
  if (result.ok !== true) {
    throw browserProviderError("stale_tab", "DOM node is no longer available");
  }
  return null;
}
function resolveDomActionPoint(input) {
  const root = globalThis;
  const element = root.__workbuddyDomCua?.refs.get(input.localId);
  if (!element?.isConnected) {
    return { ok: false };
  }
  element.scrollIntoView({ block: "nearest", inline: "nearest" });
  const center = (rect) => {
    const left = Math.max(0, rect.left);
    const right = Math.min(innerWidth, rect.right);
    const top = Math.max(0, rect.top);
    const bottom = Math.min(innerHeight, rect.bottom);
    return right > left && bottom > top ? { x: Math.round((left + right) / 2), y: Math.round((top + bottom) / 2) } : null;
  };
  for (const rect of element.getClientRects()) {
    const point3 = center(rect);
    if (point3) {
      return { ok: true, point: point3 };
    }
  }
  const point2 = center(element.getBoundingClientRect());
  return point2 ? { ok: true, point: point2 } : { ok: false };
}
function scrollViewport(input) {
  scrollBy(input.x, input.y);
  return { ok: true };
}
function captureFrameDom(options) {
  const root = globalThis;
  const state = root.__workbuddyDomCua ??= {
    refs: /* @__PURE__ */ new Map(),
    ids: /* @__PURE__ */ new WeakMap(),
    next: 1
  };
  state.refs.clear();
  const interactiveTags = /* @__PURE__ */ new Set([
    "a",
    "button",
    "details",
    "input",
    "option",
    "select",
    "summary",
    "textarea"
  ]);
  const interactiveRoles = /* @__PURE__ */ new Set([
    "button",
    "checkbox",
    "combobox",
    "link",
    "menuitem",
    "option",
    "radio",
    "slider",
    "spinbutton",
    "switch",
    "tab",
    "textbox"
  ]);
  const items = [];
  let characters = 0;
  const normalize = (value) => value.replace(/\s+/gu, " ").trim();
  const escape = (value) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("\r", "&#13;").replaceAll("\n", "&#10;").replaceAll("	", "&#9;");
  const visible = (element) => {
    const style = getComputedStyle(element);
    if (style.display === "none" || style.visibility !== "visible" || style.pointerEvents === "none" || Number(style.opacity) <= 0.01) {
      return false;
    }
    return [...element.getClientRects()].some((rect) => rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.right > 0 && rect.top < innerHeight && rect.left < innerWidth);
  };
  const formAttributes = (element, tag, sensitive) => {
    const attributes = [];
    const control = element;
    const native = ["input", "textarea", "select", "option", "button", "optgroup", "fieldset"].includes(tag);
    const value = native && typeof control.value === "string" ? control.value : element.getAttribute("value");
    if (!sensitive && value !== null && !(tag === "input" && element.getAttribute("type")?.toLowerCase() === "file")) {
      attributes.push(`value="${escape(value)}"`);
    }
    if (!native) {
      return attributes;
    }
    for (const name of ["checked", "selected", "disabled", "readOnly", "multiple", "required"]) {
      if (name === "checked" && !["checkbox", "radio"].includes(element.type)) {
        continue;
      }
      const value2 = name === "disabled" && typeof control.disabled === "boolean" ? element.matches(":disabled") : control[name];
      if (typeof value2 === "boolean") {
        attributes.push(`${name.toLowerCase()}="${value2}"`);
      }
    }
    if (tag === "select") {
      const selected = Array.from(
        element.selectedOptions,
        (option) => ({ value: option.value, label: option.label })
      );
      attributes.push(`selected-options="${escape(JSON.stringify(selected))}"`);
    }
    return attributes;
  };
  const visit = (element) => {
    if (items.length >= options.maxElements || characters >= options.maxCharacters) {
      return;
    }
    const tag = element.localName.toLowerCase();
    if (element.id.startsWith("workbuddy-browser-use-layer-") || ["script", "style", "template", "noscript"].includes(tag)) {
      return;
    }
    const role = element.getAttribute("role")?.toLowerCase();
    const interactive = interactiveTags.has(tag) || element.hasAttribute("href") || element.hasAttribute("onclick") || element.hasAttribute("contenteditable") || role !== void 0 && interactiveRoles.has(role) || Number(element.getAttribute("tabindex") ?? -1) >= 0;
    if (interactive && visible(element)) {
      let localId = state.ids.get(element);
      if (!localId) {
        localId = String(state.next++);
        state.ids.set(element, localId);
      }
      state.refs.set(localId, element);
      const identity = ["type", "autocomplete", "id", "name", "placeholder", "aria-label", "title"].map((name) => element.getAttribute(name) ?? "").join(" ");
      const sensitive = tag === "input" && (/password|email|tel|otp/iu.test(
        `${element.getAttribute("type") ?? ""} ${element.getAttribute("name") ?? ""}`
      ) || /user[-_ ]?name|e[-_ ]?mail|one[-_ ]?time[-_ ]?code|password|passcode|passwd|\botp\b|\b(?:2fa|mfa)\b|phone|mobile|\btel\b/i.test(identity));
      const attrs = ["node_id=__NODE_ID__"];
      for (const name of ["aria-label", "href", "name", "placeholder", "role", "title", "type"]) {
        const value = element.getAttribute(name);
        if (value) {
          attrs.push(`${name}="${escape(value)}"`);
        }
      }
      attrs.push(...formAttributes(element, tag, sensitive));
      const text = tag === "textarea" ? "" : normalize(element.textContent ?? "").slice(0, 160);
      const line = text ? `<${tag} ${attrs.join(" ")}>${escape(text)}</${tag}>` : `<${tag} ${attrs.join(" ")} />`;
      const addition = line.length + (items.length > 0 ? 1 : 0);
      if (characters + addition <= options.maxCharacters) {
        items.push({ localId, line });
        characters += addition;
      }
    }
    if (element.shadowRoot) {
      for (const child of element.shadowRoot.children) {
        visit(child);
      }
    }
    for (const child of element.children) {
      visit(child);
    }
  };
  if (document.documentElement) {
    visit(document.documentElement);
  }
  return { items };
}
function applyDomScroll(input) {
  const root = globalThis;
  const element = root.__workbuddyDomCua?.refs.get(input.localId);
  if (!element?.isConnected) {
    return { ok: false };
  }
  element.scrollIntoView({ block: "nearest", inline: "nearest" });
  const x = typeof input.x === "number" ? input.x : 0;
  const y = typeof input.y === "number" ? input.y : 0;
  if (typeof element.scrollBy === "function") {
    element.scrollBy(x, y);
  } else {
    scrollBy(x, y);
  }
  return { ok: true };
}
function record(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}
function finite2(value, label) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw browserProviderError("invalid_params", `${label} must be a finite number`);
  }
  return value;
}

// src/browser-driver.ts
var NAVIGATION_TIMEOUT_MS = 2e4;
var FAVICON_LINK_ID = "workbuddy-browser-use-favicon-extension";
var GROUP_TITLE = "WorkBuddy";
var DEFAULT_SCREENSHOT_QUALITY = 80;
var MAX_SCREENSHOT_OUTPUT_DIMENSION = 2e3;
var generations = /* @__PURE__ */ new Map();
var nextGeneration = 1;
function generationOf(tabId) {
  let generation = generations.get(tabId);
  if (!generation) {
    generation = nextGeneration++;
    generations.set(tabId, generation);
  }
  return generation;
}
function forgetGeneration(tabId) {
  generations.delete(tabId);
}
async function reportTab(tab) {
  if (tab.id === void 0) {
    throw browserProviderError("internal", "Browser returned a tab without an id", "unknown");
  }
  let windowFocused = false;
  try {
    windowFocused = (await chrome.windows.get(tab.windowId)).focused === true;
  } catch {
  }
  return {
    id: String(tab.id),
    generation: generationOf(tab.id),
    url: tab.url ?? "",
    title: tab.title ?? "",
    selected: tab.active === true,
    windowFocused
  };
}
async function requireTab(rawId) {
  try {
    return await chrome.tabs.get(providerTabId(rawId));
  } catch {
    throw browserProviderError("tab_not_found", "the browser tab no longer exists");
  }
}
function originOf(value) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.origin : void 0;
  } catch {
    return void 0;
  }
}
async function listUserTabs() {
  const tabs = await chrome.tabs.query({ url: ["http://*/*", "https://*/*"] });
  tabs.sort((left, right) => (right.lastAccessed ?? 0) - (left.lastAccessed ?? 0));
  const result = [];
  for (const tab of tabs.slice(0, 64)) {
    if (tab.id !== void 0) {
      result.push(await reportTab(tab));
    }
  }
  return result;
}
async function waitForTabComplete(tabId, signal) {
  if (signal?.aborted) {
    throw signal.reason;
  }
  await new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) {
        return;
      }
      settled = true;
      chrome.tabs.onUpdated.removeListener(onUpdated);
      chrome.tabs.onRemoved.removeListener(onRemoved);
      signal?.removeEventListener("abort", finish);
      clearTimeout(timer);
      resolve();
    };
    const onUpdated = (id, change) => {
      if (id === tabId && change.status === "complete") {
        finish();
      }
    };
    const onRemoved = (id) => {
      if (id === tabId) {
        finish();
      }
    };
    const timer = setTimeout(finish, NAVIGATION_TIMEOUT_MS);
    chrome.tabs.onUpdated.addListener(onUpdated);
    chrome.tabs.onRemoved.addListener(onRemoved);
    signal?.addEventListener("abort", finish, { once: true });
    chrome.tabs.get(tabId).then((tab) => {
      if (tab.status === "complete") {
        finish();
      }
    }).catch(finish);
  });
  if (signal?.aborted) {
    throw signal.reason;
  }
}
async function moveIntoAgentGroup() {
  // Firefox has no chrome.tabGroups API; agent-controlled tabs are not grouped.
  return void 0;
}
async function installClaimVisual(tabId) {
  await acquireDebugger(tabId).catch(() => void 0);
  const visualInstalled = await installClaimVisualLayer(tabId);
  try {
    const tab = await chrome.tabs.get(tabId);
    await chrome.scripting.executeScript({
      target: { tabId },
      func: installWorkbuddyFavicon,
      args: [{
        linkId: FAVICON_LINK_ID,
        href: await workbuddyFaviconHref(tab.favIconUrl)
      }]
    });
  } catch {
  }
  return visualInstalled;
}
async function removeLeasePresentation(tabId) {
  await releaseDebugger(tabId);
  await removeVisualLayers(tabId);
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      func: removeWorkbuddyFavicon,
      args: [FAVICON_LINK_ID]
    });
  } catch {
  }
}
var FIREFOX_CAPTURE_MAX_SEGMENTS = 30;
var FIREFOX_CAPTURE_SETTLE_MS = 90;
function viewportMetricsFunc() {
  const doc = document.documentElement;
  const body = document.body;
  return {
    ok: true,
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
    dpr: window.devicePixelRatio || 1,
    scrollX: window.scrollX,
    scrollY: window.scrollY,
    pageWidth: Math.max(doc ? doc.scrollWidth : 0, body ? body.scrollWidth : 0),
    pageHeight: Math.max(doc ? doc.scrollHeight : 0, body ? body.scrollHeight : 0)
  };
}
function captureScrollFunc(input) {
  if (input.reset) {
    try {
      window.scrollTo(0, 0);
    } catch {
    }
    return { ok: true, y: window.scrollY };
  }
  if (input.restore) {
    try {
      window.scrollTo(input.x ?? 0, input.y ?? 0);
    } catch {
    }
    return { ok: true };
  }
  window.scrollBy(0, input.by);
  return { ok: true, y: window.scrollY };
}
async function captureScreenshot(params) {
  const tab = await requireTab(params.tabId);
  const tabId = tab.id;
  const format = screenshotFormat(params.format);
  const quality = screenshotQuality(params.quality);
  const clip = screenshotClip(params.clip);
  const fullPage = params.fullPage === true;
  if (clip && fullPage) {
    throw browserProviderError("invalid_params", "clip and fullPage cannot be used together");
  }
  const metrics = await readViewportMetrics(tabId);
  if (fullPage && metrics.pageHeight > metrics.viewportHeight * 1.05 && metrics.pageHeight > 0) {
    try {
      return await captureFullPageStitch(tabId, format, quality, metrics);
    } catch {
    }
  }
  const dataUrl = await captureTabDataUrl(tabId, format, quality);
  const parsed = parseDataUrl(dataUrl);
  if (!parsed) {
    throw browserProviderError("internal", "Firefox returned no screenshot data", "unknown");
  }
  let width = Math.max(1, Math.round(metrics.viewportWidth * metrics.dpr));
  let height = Math.max(1, Math.round(metrics.viewportHeight * metrics.dpr));
  let data = parsed.data;
  let mimeType = parsed.mimeType === "image/png" ? "image/png" : "image/jpeg";
  if (clip) {
    try {
      const cropped = await cropCapturedImage(parsed, clip, metrics, format, quality);
      if (cropped) {
        return cropped;
      }
    } catch {
    }
  }
  if (Math.max(width, height) > MAX_SCREENSHOT_OUTPUT_DIMENSION) {
    try {
      const bitmap = await loadCapturedImage(`data:${parsed.mimeType};base64,${parsed.data}`);
      const encoded = await reencodeBitmap(bitmap, mimeType, quality, MAX_SCREENSHOT_OUTPUT_DIMENSION, MAX_SCREENSHOT_OUTPUT_DIMENSION);
      return {
        data: encoded.data,
        mimeType: encoded.mimeType,
        width: encoded.width,
        height: encoded.height
      };
    } catch {
    }
  }
  return { data, mimeType, width, height };
}
async function captureTabDataUrl(tabId, format, quality) {
  try {
    return await chrome.tabs.captureTab(tabId, {
      format,
      ...format === "jpeg" ? { quality } : {}
    });
  } catch (error) {
    throw browserProviderError("unavailable", `Firefox screenshot capture failed: ${String(error)}`);
  }
}
function parseDataUrl(dataUrl) {
  if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:")) {
    return void 0;
  }
  const comma = dataUrl.indexOf(",");
  if (comma < 0) {
    return void 0;
  }
  const meta = dataUrl.slice(5, comma);
  const mimeType = meta.split(";", 1)[0] || "image/png";
  return { mimeType, data: dataUrl.slice(comma + 1) };
}
async function readViewportMetrics(tabId) {
  let results;
  try {
    results = await chrome.scripting.executeScript({ target: { tabId }, func: viewportMetricsFunc, args: [] });
  } catch (error) {
    throw browserProviderError("internal", `viewport metrics are unavailable: ${String(error)}`, "unknown");
  }
  const result = record(results[0]?.result);
  if (result.ok !== true || typeof result.viewportWidth !== "number" || typeof result.viewportHeight !== "number" || result.viewportWidth <= 0 || result.viewportHeight <= 0) {
    throw browserProviderError("internal", "viewport metrics are unavailable", "unknown");
  }
  return result;
}
async function loadCapturedImage(dataUrl) {
  const blob = await (await fetch(dataUrl)).blob();
  return await createImageBitmap(blob);
}
function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 32768;
  for (let offset = 0; offset < bytes.length; offset += chunk) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunk));
  }
  return btoa(binary);
}
async function reencodeBitmap(bitmap, mimeType, quality, maxWidth, maxHeight) {
  const scale = Math.min(1, maxWidth / Math.max(1, bitmap.width), maxHeight / Math.max(1, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext("2d");
  if (mimeType === "image/jpeg") {
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, width, height);
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  const blob = await canvas.convertToBlob({
    type: mimeType,
    ...mimeType === "image/jpeg" ? { quality: quality / 100 } : {}
  });
  const buffer = await blob.arrayBuffer();
  return { data: arrayBufferToBase64(buffer), width, height, mimeType };
}
async function cropCapturedImage(parsed, clip, metrics, format, quality) {
  const bitmap = await loadCapturedImage(`data:${parsed.mimeType};base64,${parsed.data}`);
  const dpr = metrics.dpr || 1;
  const viewX = (clip.x - metrics.scrollX) * dpr;
  const viewY = (clip.y - metrics.scrollY) * dpr;
  const sx = Math.max(0, viewX);
  const sy = Math.max(0, viewY);
  const ex = Math.min(bitmap.width, viewX + clip.width * dpr);
  const ey = Math.min(bitmap.height, viewY + clip.height * dpr);
  if (ex - sx < 1 || ey - sy < 1) {
    return void 0;
  }
  const mimeType = format === "jpeg" ? "image/jpeg" : "image/png";
  const canvas = new OffscreenCanvas(Math.round(ex - sx), Math.round(ey - sy));
  const ctx = canvas.getContext("2d");
  if (mimeType === "image/jpeg") {
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(bitmap, sx, sy, ex - sx, ey - sy, 0, 0, canvas.width, canvas.height);
  const blob = await canvas.convertToBlob({
    type: mimeType,
    ...mimeType === "image/jpeg" ? { quality: quality / 100 } : {}
  });
  const buffer = await blob.arrayBuffer();
  return { data: arrayBufferToBase64(buffer), mimeType, width: canvas.width, height: canvas.height };
}
async function runCaptureScroll(tabId, payload) {
  const results = await chrome.scripting.executeScript({
    target: { tabId },
    func: captureScrollFunc,
    args: [payload]
  });
  return record(results[0]?.result);
}
async function captureFullPageStitch(tabId, format, quality, metrics) {
  const mimeType = format === "jpeg" ? "image/jpeg" : "image/png";
  const dpr = metrics.dpr || 1;
  const savedX = metrics.scrollX;
  const savedY = metrics.scrollY;
  const segments = [];
  let firstBitmapWidth = 0;
  try {
    await runCaptureScroll(tabId, { reset: true });
    let currentY = 0;
    for (let index = 0; index < FIREFOX_CAPTURE_MAX_SEGMENTS; index += 1) {
      const dataUrl = await captureTabDataUrl(tabId, format, quality);
      const parsed = parseDataUrl(dataUrl);
      if (!parsed) {
        break;
      }
      const bitmap = await loadCapturedImage(`data:${parsed.mimeType};base64,${parsed.data}`);
      firstBitmapWidth = bitmap.width;
      segments.push({ bitmap, y: currentY });
      const position = await runCaptureScroll(tabId, { by: metrics.viewportHeight });
      const nextY = typeof position.y === "number" ? position.y : currentY;
      if (nextY <= currentY) {
        break;
      }
      currentY = nextY;
      await new Promise((resolve) => setTimeout(resolve, FIREFOX_CAPTURE_SETTLE_MS));
    }
    if (segments.length === 0) {
      throw browserProviderError("internal", "no full-page segments captured", "unknown");
    }
    const bottom = segments[segments.length - 1].y * dpr + segments[segments.length - 1].bitmap.height;
    const composeScale = Math.min(
      1,
      MAX_SCREENSHOT_OUTPUT_DIMENSION / Math.max(1, firstBitmapWidth),
      16000 / Math.max(1, bottom)
    );
    const canvasWidth = Math.max(1, Math.round(firstBitmapWidth * composeScale));
    const canvasHeight = Math.max(1, Math.round(bottom * composeScale));
    const canvas = new OffscreenCanvas(canvasWidth, canvasHeight);
    const ctx = canvas.getContext("2d");
    if (mimeType === "image/jpeg") {
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);
    }
    for (const segment of segments) {
      ctx.drawImage(
        segment.bitmap,
        0,
        Math.round(segment.y * dpr * composeScale),
        Math.round(segment.bitmap.width * composeScale),
        Math.round(segment.bitmap.height * composeScale)
      );
    }
    const blob = await canvas.convertToBlob({
      type: mimeType,
      ...mimeType === "image/jpeg" ? { quality: quality / 100 } : {}
    });
    const buffer = await blob.arrayBuffer();
    return {
      data: arrayBufferToBase64(buffer),
      mimeType,
      width: canvasWidth,
      height: canvasHeight
    };
  } finally {
    try {
      await runCaptureScroll(tabId, { restore: true, x: savedX, y: savedY });
    } catch {
    }
  }
}
function screenshotFormat(value) {
  if (value === void 0 || value === "jpeg") {
    return "jpeg";
  }
  if (value === "png") {
    return "png";
  }
  throw browserProviderError("invalid_params", "screenshot format must be png or jpeg");
}
function screenshotQuality(value) {
  if (value === void 0) {
    return DEFAULT_SCREENSHOT_QUALITY;
  }
  if (typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 100) {
    return value;
  }
  throw browserProviderError("invalid_params", "screenshot quality must be an integer from 1 through 100");
}
function screenshotClip(value) {
  if (value === void 0) {
    return void 0;
  }
  const clip = exactRecord(value, "screenshot clip", ["x", "y", "width", "height"]);
  const result = {
    x: finiteScreenshotNumber(clip.x, "clip.x", true),
    y: finiteScreenshotNumber(clip.y, "clip.y", true),
    width: finiteScreenshotNumber(clip.width, "clip.width", false),
    height: finiteScreenshotNumber(clip.height, "clip.height", false)
  };
  screenshotDimension(result.width, "clip.width");
  screenshotDimension(result.height, "clip.height");
  return result;
}
function finiteScreenshotNumber(value, label, allowZero) {
  if (typeof value !== "number" || !Number.isFinite(value) || (allowZero ? value < 0 : value <= 0)) {
    throw browserProviderError("invalid_params", `${label} is invalid`);
  }
  return value;
}
function screenshotDimension(value, label) {
  const rounded = Math.round(value);
  if (rounded < 1 || rounded > 16384) {
    throw browserProviderError("invalid_params", `screenshot ${label} exceeds the dimension limit`);
  }
  return rounded;
}
function historyBackFunc() {
  history.back();
  return { ok: true };
}
function historyForwardFunc() {
  history.forward();
  return { ok: true };
}
async function executeTabCommand(method, rawParams, signal, domNodes) {
  if (signal.aborted) {
    throw signal.reason;
  }  const params = exactRecord(rawParams ?? {}, "command params");
  const tab = params.tabId === void 0 ? void 0 : await requireTab(params.tabId);
  const tabId = tab?.id;
  switch (method) {
    case "tab.url":
      return tab?.url ?? "";
    case "tab.title":
      return tab?.title ?? "";
    case "tab.goto": {
      await chrome.tabs.update(tabId, { url: navigationUrl(params.url) });
      await waitForTabComplete(tabId, signal);
      return reportTab(await chrome.tabs.get(tabId));
    }
    case "tab.back":
      await chrome.scripting.executeScript({ target: { tabId }, func: historyBackFunc, args: [] }).catch(() => void 0);
      break;
    case "tab.forward":
      await chrome.scripting.executeScript({ target: { tabId }, func: historyForwardFunc, args: [] }).catch(() => void 0);
      break;
    case "tab.reload":
      await chrome.tabs.reload(tabId);
      break;
    case "tab.focus": {
      await chrome.windows.update(tab.windowId, { focused: true }).catch(() => void 0);
      await chrome.tabs.update(tabId, { active: true });
      return null;
    }
    case "tab.screenshot":
      return captureScreenshot(params);
    case "cua.click":
    case "cua.double_click":
    case "cua.move":
    case "cua.drag":
    case "cua.scroll":
    case "cua.keypress":
    case "cua.type":
    case "cua.execute":
      return executeCua(method, params, signal, captureScreenshot);
    case "dom_cua.get_visible_dom":
    case "dom_cua.click":
    case "dom_cua.double_click":
    case "dom_cua.scroll":
    case "dom_cua.keypress":
    case "dom_cua.type":
      return executeDomCua(method, params, domNodes, signal, captureScreenshot);
    default:
      throw browserProviderError("unsupported_method", `Extension does not implement ${method}`);
  }
  await waitForTabComplete(tabId, signal);
  return reportTab(await chrome.tabs.get(tabId));
}

// src/lease-manager.ts
var JOURNAL_KEY = "browserMcpLeaseJournalV2";
var DEFAULT_LEASE_TTL_MS = 3e4;
var MAX_LEASE_TTL_MS = 6e4;
var CLEANUP_TOMBSTONE_MS = 18e4;
var MAX_CLEANUP_TOMBSTONES = 1024;
var LeaseManager = class {
  constructor() {
    this.channels = /* @__PURE__ */ new Map();
    this.leases = /* @__PURE__ */ new Map();
    this.commands = /* @__PURE__ */ new Map();
    this.cleanupTombstones = /* @__PURE__ */ new Map();
    this.cleanupPromises = /* @__PURE__ */ new Map();
    this.providerEpoch = "";
    this.leaseTtlMs = DEFAULT_LEASE_TTL_MS;
    this.journalWrite = Promise.resolve();
  }
  async initialize(providerEpoch2, leaseTtlMs = DEFAULT_LEASE_TTL_MS) {
    this.providerEpoch = providerEpoch2;
    this.leaseTtlMs = Math.min(MAX_LEASE_TTL_MS, Math.max(1e3, leaseTtlMs));
    const oldJournal = await this.readJournal();
    for (const entry of oldJournal) {
      await removeLeasePresentation(entry.browserTabId);
    }
    resetDebuggerSessions();
    await this.writeJournal([]);
    this.channels.clear();
    this.leases.clear();
    this.commands.clear();
    this.cleanupTombstones.clear();
    this.cleanupPromises.clear();
    this.cleanupTimer ??= setInterval(() => {
      this.reap().catch(() => void 0);
    }, 1e3);
  }
  openChannel(channelEpoch, leaseTtlMs, sessionId) {
    if (!channelEpoch || this.channels.has(channelEpoch) || this.cleanupTombstones.has(channelEpoch) || this.cleanupPromises.has(channelEpoch)) {
      return false;
    }
    const ttl = Math.min(MAX_LEASE_TTL_MS, Math.max(1e3, leaseTtlMs ?? this.leaseTtlMs));
    this.channels.set(channelEpoch, {
      epoch: channelEpoch,
      ...sessionId ? { sessionId } : {},
      active: true,
      deadline: Date.now() + ttl,
      observations: /* @__PURE__ */ new Map(),
      domSnapshots: /* @__PURE__ */ new Map()
    });
    return true;
  }
  async popupSessions() {
    const sessions = [];
    const now = Date.now();
    for (const channel of this.channels.values()) {
      if (!channel.active || channel.deadline <= now) {
        continue;
      }
      const tabs = [];
      for (const lease of this.leases.values()) {
        if (lease.channelEpoch !== channel.epoch) {
          continue;
        }
        try {
          const tab = await reportTab(await chrome.tabs.get(lease.tabId));
          tabs.push({
            id: lease.tabId,
            title: tab.title,
            url: tab.url,
            selected: tab.selected,
            windowFocused: tab.windowFocused === true,
            kind: lease.kind
          });
        } catch {
        }
      }
      sessions.push({
        id: channel.sessionId ?? channel.epoch,
        channelEpoch: channel.epoch,
        tabs
      });
    }
    return sessions.sort((left, right) => left.id.localeCompare(right.id));
  }
  async focusControlledTab(tabId) {
    if (!this.leases.has(tabId)) {
      return false;
    }
    try {
      const tab = await chrome.tabs.get(tabId);
      await chrome.windows.update(tab.windowId, { focused: true });
      await chrome.tabs.update(tabId, { active: true });
      return true;
    } catch {
      return false;
    }
  }
  renewChannel(channelEpoch, relativeDeadlineMs) {
    const channel = this.channels.get(channelEpoch);
    if (!channel?.active) {
      return;
    }
    const ttl = Math.min(MAX_LEASE_TTL_MS, Math.max(1e3, relativeDeadlineMs));
    channel.deadline = Date.now() + ttl;
    for (const lease of this.leases.values()) {
      if (lease.channelEpoch === channelEpoch) {
        lease.deadline = channel.deadline;
      }
    }
  }
  cancel(channelEpoch, commandId) {
    const command = this.commands.get(commandId);
    if (command?.channelEpoch === channelEpoch) {
      command.controller.abort(new DOMException("cancelled", "AbortError"));
    }
  }
  async execute(channelEpoch, commandId, method, params) {
    this.requireChannel(channelEpoch);
    if (this.commands.has(commandId)) {
      throw browserProviderError("invalid_params", "command id is already active");
    }
    const command = {
      channelEpoch,
      commandId,
      controller: new AbortController(),
      state: "running"
    };
    this.commands.set(commandId, command);
    try {
      return await abortable(this.perform(command, method, params), command.controller.signal);
    } finally {
      this.commands.delete(commandId);
    }
  }
  async perform(command, method, params) {
    const channel = this.requireChannel(command.channelEpoch);
    const result = await this.dispatch(channel, method, params, command.controller.signal);
    this.requireChannel(command.channelEpoch);
    command.state = "terminal";
    return result;
  }
  async cleanupChannel(channelEpoch) {
    const tombstone = this.cleanupTombstones.get(channelEpoch);
    if (tombstone && tombstone.expires > Date.now()) {
      return tombstone.result;
    }
    const activeCleanup = this.cleanupPromises.get(channelEpoch);
    if (activeCleanup) {
      return activeCleanup;
    }
    const cleanup = this.performCleanupChannel(channelEpoch);
    this.cleanupPromises.set(channelEpoch, cleanup);
    try {
      return await cleanup;
    } finally {
      if (this.cleanupPromises.get(channelEpoch) === cleanup) {
        this.cleanupPromises.delete(channelEpoch);
      }
    }
  }
  async performCleanupChannel(channelEpoch) {
    const channel = this.channels.get(channelEpoch);
    if (channel) {
      channel.active = false;
    }
    let abortedCommands = 0;
    for (const command of this.commands.values()) {
      if (command.channelEpoch === channelEpoch && command.state !== "terminal") {
        abortedCommands += 1;
        command.controller.abort(new DOMException("channel closed", "AbortError"));
      }
    }
    const clearedObservations = channel?.observations.size ?? 0;
    channel?.observations.clear();
    channel?.domSnapshots.clear();
    const owned = [...this.leases.values()].filter((lease) => lease.channelEpoch === channelEpoch);
    for (const lease of owned) {
      this.deleteLease(lease.tabId);
    }
    for (const lease of owned) {
      await removeLeasePresentation(lease.tabId);
    }
    await this.commitJournal();
    this.channels.delete(channelEpoch);
    const result = {
      released_leases: owned.length,
      cleared_observations: clearedObservations,
      aborted_commands: abortedCommands
    };
    this.cleanupTombstones.set(channelEpoch, {
      result,
      expires: Date.now() + CLEANUP_TOMBSTONE_MS
    });
    while (this.cleanupTombstones.size > MAX_CLEANUP_TOMBSTONES) {
      const oldest = this.cleanupTombstones.keys().next().value;
      if (oldest === void 0) {
        break;
      }
      this.cleanupTombstones.delete(oldest);
    }
    return result;
  }
  async cleanupAll() {
    for (const channel of [...this.channels.keys()]) {
      await this.cleanupChannel(channel);
    }
  }
  async dispatch(channel, method, rawParams, signal) {
    const params = exactRecord(rawParams ?? {}, "command params");
    switch (method) {
      case "capability.negotiate":
        return {
          protocol: { major: 1, minor: 2 },
          features: ["navigation", "screenshot", "cua", "batch", "dom_cua", "user_tabs"],
          limits: {
            maxBrowsers: 64,
            maxTabs: 256,
            tabModel: "multi_tab",
            screenshotBytes: BROWSER_PROVIDER_LIMITS.screenshotBytes,
            screenshotDimension: BROWSER_PROVIDER_LIMITS.screenshotDimension,
            dragPoints: BROWSER_PROVIDER_LIMITS.dragPoints,
            textCharacters: BROWSER_PROVIDER_LIMITS.textCharacters,
            keySequence: BROWSER_PROVIDER_LIMITS.keySequence,
            batchActions: BROWSER_PROVIDER_LIMITS.batchActions,
            domSnapshotCharacters: BROWSER_PROVIDER_LIMITS.domSnapshotCharacters,
            domSnapshotElements: BROWSER_PROVIDER_LIMITS.domSnapshotElements
          }
        };
      case "browser.info":
        return {
          name: "extension",
          protocolVersion: 1,
          tabModel: "multi_tab",
          compatibility: "browser_mcp_v1",
          capabilities: ["navigation", "screenshot", "cua", "batch", "dom_cua", "user_tabs"]
        };
      case "user.openTabs":
        return this.observeTabs(channel, signal);
      case "tabs.claim":
        return this.claimTab(channel, params, signal);
      case "tabs.new":
        return this.newTab(channel, params, signal);
      case "tabs.list":
        return this.listLeases(channel);
      case "tabs.selected": {
        const tabs = await this.listLeases(channel);
        return tabs.find((tab) => tab.selected) ?? null;
      }
      case "tabs.get": {
        const tabId = providerTabId(params.tabId);
        if (!this.owns(channel.epoch, tabId, params.generation)) {
          return null;
        }
        return reportTab(await requireTab(tabId));
      }
      case "tabs.close":
        return this.closeTab(channel, params);
      case "tabs.finalize":
        return this.finalize(channel, params);
      default: {
        const tabId = providerTabId(params.tabId);
        const lease = this.requireOwned(channel.epoch, tabId, params.generation);
        const scope = AbortSignal.any([signal, lease.revocation.signal]);
        return abortable(this.executeOnOwnedTab(channel, tabId, method, params, scope), scope);
      }
    }
  }
  async executeOnOwnedTab(channel, tabId, method, params, signal) {
    const tab = await requireTab(tabId);
    this.authorize(tab.url ?? "", method, params, signal);
    if (method === "dom_cua.get_visible_dom") {
      const snapshot = await captureVisibleDom(tabId);
      this.requireChannel(channel.epoch);
      channel.domSnapshots.set(tabId, snapshot.nodes);
      return snapshot.snapshot;
    }
    const result = await executeTabCommand(method, params, signal, channel.domSnapshots.get(tabId));
    this.requireChannel(channel.epoch);
    if (invalidatesDomSnapshot(method)) {
      channel.domSnapshots.delete(tabId);
    }
    return result;
  }
  async observeTabs(channel, signal) {
    const tabs = await listUserTabs();
    const observations = /* @__PURE__ */ new Map();
    const visible = [];
    for (const tab of tabs) {
      const tabId = providerTabId(tab.id);
      if (this.leases.has(tabId)) {
        continue;
      }
      const origin = originOf(tab.url);
      if (!origin) {
        continue;
      }
      this.requireChannel(channel.epoch);
      observations.set(tabId, {
        tabId,
        generation: tab.generation,
        origin,
        title: tab.title
      });
      visible.push({ ...tab, url: origin });
    }
    this.requireChannel(channel.epoch);
    channel.observations = observations;
    return visible;
  }
  async claimTab(channel, params, signal) {
    const tabId = providerTabId(params.tabId);
    const observation = channel.observations.get(tabId);
    if (!observation || observation.generation !== params.generation) {
      throw browserProviderError("claim_required", "list user tabs again before claiming");
    }
    const owner = this.leases.get(tabId);
    if (owner && owner.channelEpoch !== channel.epoch) {
      channel.observations.delete(tabId);
      return null;
    }
    const tab = await requireTab(tabId);
    if (originOf(tab.url ?? "") !== observation.origin || (tab.title ?? "") !== observation.title) {
      throw browserProviderError("stale_tab", "the tab changed since it was observed");
    }
    if (signal.aborted) {
      throw signal.reason;
    }
    this.requireChannel(channel.epoch);
    const confirmedOwner = this.leases.get(tabId);
    if (confirmedOwner && confirmedOwner.channelEpoch !== channel.epoch) {
      channel.observations.delete(tabId);
      return null;
    }
    const lease = {
      channelEpoch: channel.epoch,
      tabId,
      generation: observation.generation,
      kind: "claimed",
      deadline: channel.deadline,
      visualMarkerInstalled: false,
      revocation: new AbortController()
    };
    this.leases.set(tabId, lease);
    await this.commitJournal();
    this.requireChannel(channel.epoch);
    await this.moveIntoChannelGroup(channel, tabId, tab.windowId);
    if (!this.isLeaseActive(channel.epoch, lease)) {
      await this.removeOrphanedPresentation(tabId);
      this.requireChannel(channel.epoch);
    }
    lease.visualMarkerInstalled = await installClaimVisual(tabId);
    if (!this.isLeaseActive(channel.epoch, lease)) {
      await this.removeOrphanedPresentation(tabId);
      this.requireChannel(channel.epoch);
    }
    await this.commitJournal();
    this.requireChannel(channel.epoch);
    return reportTab(await requireTab(tabId));
  }
  async newTab(channel, params, signal) {
    const url = typeof params.url === "string" ? navigationUrl(params.url) : void 0;
    const tab = await chrome.tabs.create({
      ...url ? { url } : {},
      ...channel.tabGroupWindowId !== void 0 ? { windowId: channel.tabGroupWindowId } : {},
      active: false
    });
    if (tab.id === void 0) {
      throw browserProviderError("internal", "Browser returned no id for the new tab", "unknown");
    }
    if (signal.aborted || !this.channels.get(channel.epoch)?.active) {
      if (url && signal.aborted) {
        throw signal.reason;
      }
      return reportTab(await chrome.tabs.get(tab.id));
    }
    const lease = {
      channelEpoch: channel.epoch,
      tabId: tab.id,
      generation: generationOf(tab.id),
      kind: "agent_created",
      deadline: channel.deadline,
      visualMarkerInstalled: false,
      revocation: new AbortController()
    };
    this.leases.set(tab.id, lease);
    await this.commitJournal();
    if (!this.isLeaseActive(channel.epoch, lease)) {
      return reportTab(await chrome.tabs.get(tab.id));
    }
    await this.moveIntoChannelGroup(channel, tab.id, tab.windowId);
    if (!this.isLeaseActive(channel.epoch, lease)) {
      await this.removeOrphanedPresentation(tab.id);
      return reportTab(await chrome.tabs.get(tab.id));
    }
    try {
      if (url) {
        await waitForTabComplete(tab.id, signal);
      }
      if (signal.aborted) {
        throw signal.reason;
      }
    } catch (error) {
      if (this.isLeaseActive(channel.epoch, lease)) {
        this.deleteLease(tab.id);
        await removeLeasePresentation(tab.id);
        await this.commitJournal();
      }
      throw error;
    }
    if (!this.isLeaseActive(channel.epoch, lease)) {
      await this.removeOrphanedPresentation(tab.id);
      return reportTab(await chrome.tabs.get(tab.id));
    }
    lease.visualMarkerInstalled = await installClaimVisual(tab.id);
    if (!this.isLeaseActive(channel.epoch, lease)) {
      await this.removeOrphanedPresentation(tab.id);
      return reportTab(await chrome.tabs.get(tab.id));
    }
    await this.commitJournal();
    this.requireChannel(channel.epoch);
    return reportTab(await chrome.tabs.get(tab.id));
  }
  async listLeases(channel) {
    const result = [];
    for (const lease of [...this.leases.values()]) {
      if (lease.channelEpoch !== channel.epoch) {
        continue;
      }
      try {
        result.push(await reportTab(await chrome.tabs.get(lease.tabId)));
      } catch {
        this.deleteLease(lease.tabId);
        forgetGeneration(lease.tabId);
      }
    }
    await this.commitJournal();
    return result;
  }
  async closeTab(channel, params) {
    const tabId = providerTabId(params.tabId);
    this.requireOwned(channel.epoch, tabId, params.generation);
    this.deleteLease(tabId);
    await chrome.tabs.remove(tabId).catch(() => void 0);
    channel.domSnapshots.delete(tabId);
    forgetGeneration(tabId);
    await this.commitJournal();
    return null;
  }
  async finalize(channel, params) {
    const keep = Array.isArray(params.keep) ? params.keep : [];
    const keepIds = new Set(keep.map((entry) => {
      const record2 = exactRecord(entry, "keep entry");
      const tabId = providerTabId(record2.id);
      this.requireOwned(channel.epoch, tabId, record2.generation);
      return tabId;
    }));
    const closed = [];
    const released = [];
    for (const lease of [...this.leases.values()]) {
      if (lease.channelEpoch !== channel.epoch) {
        continue;
      }
      this.deleteLease(lease.tabId);
      if (lease.kind === "agent_created" && !keepIds.has(lease.tabId)) {
        await chrome.tabs.remove(lease.tabId).catch(() => void 0);
        forgetGeneration(lease.tabId);
        channel.domSnapshots.delete(lease.tabId);
        closed.push(String(lease.tabId));
      } else {
        await removeLeasePresentation(lease.tabId);
        released.push(String(lease.tabId));
      }
    }
    await this.commitJournal();
    return { closed, released };
  }
  authorize(url, method, params, signal) {
    const targetUrl = method === "tab.goto" && typeof params.url === "string" ? params.url : url;
    navigationUrl(targetUrl);
    if (signal.aborted) {
      throw signal.reason;
    }
  }
  async handleTabRemoved(tabId) {
    this.deleteLease(tabId);
    forgetGeneration(tabId);
    forgetCursorPosition(tabId);
    forgetDebuggerAttachment(tabId);
    for (const channel of this.channels.values()) {
      channel.observations.delete(tabId);
      channel.domSnapshots.delete(tabId);
    }
    await this.commitJournal();
  }
  async handleTabUpdated(tabId) {
    const lease = this.leases.get(tabId);
    if (!lease || !this.isLeaseActive(lease.channelEpoch, lease)) {
      return;
    }
    forgetCursorPosition(tabId);
    const installed = await installClaimVisual(tabId);
    if (!this.isLeaseActive(lease.channelEpoch, lease)) {
      await removeLeasePresentation(tabId);
      return;
    }
    lease.visualMarkerInstalled = installed;
    await this.commitJournal();
  }
  requireChannel(channelEpoch) {
    const channel = this.channels.get(channelEpoch);
    if (!channel?.active || channel.deadline <= Date.now()) {
      throw browserProviderError("unavailable", "the MCP channel is not active", "unknown", true);
    }
    return channel;
  }
  async moveIntoChannelGroup(channel, tabId, windowId) {
    channel.tabGroupId = await moveIntoAgentGroup(tabId, channel.tabGroupId);
    channel.tabGroupWindowId ??= windowId;
  }
  /** Undo presentation for a lease lost mid-flight, unless a newer lease already holds the tab. */
  async removeOrphanedPresentation(tabId) {
    if (!this.leases.has(tabId)) {
      await removeLeasePresentation(tabId);
    }
  }
  deleteLease(tabId) {
    const lease = this.leases.get(tabId);
    if (!lease) {
      return void 0;
    }
    this.leases.delete(tabId);
    lease.revocation.abort(new DOMException("lease revoked", "AbortError"));
    if (![...this.leases.values()].some((candidate) => candidate.channelEpoch === lease.channelEpoch)) {
      const channel = this.channels.get(lease.channelEpoch);
      if (channel) {
        channel.tabGroupId = void 0;
        channel.tabGroupWindowId = void 0;
      }
    }
    return lease;
  }
  owns(channelEpoch, tabId, generation) {
    const lease = this.leases.get(tabId);
    return lease?.channelEpoch === channelEpoch && lease.generation === generation;
  }
  requireOwned(channelEpoch, tabId, generation) {
    const lease = this.leases.get(tabId);
    if (!lease) {
      throw browserProviderError("claim_required", "claim or create this tab first");
    }
    if (lease.channelEpoch !== channelEpoch) {
      throw browserProviderError("tab_not_owned", "this tab belongs to another session");
    }
    if (lease.generation !== generation) {
      throw browserProviderError("stale_tab", "the tab generation is stale");
    }
    return lease;
  }
  isLeaseActive(channelEpoch, lease) {
    return this.channels.get(channelEpoch)?.active === true && this.channels.get(channelEpoch).deadline > Date.now() && this.leases.get(lease.tabId) === lease;
  }
  async reap() {
    const now = Date.now();
    for (const [epoch, channel] of this.channels) {
      if (channel.deadline <= now) {
        await this.cleanupChannel(epoch);
      }
    }
    for (const [epoch, tombstone] of this.cleanupTombstones) {
      if (tombstone.expires <= now) {
        this.cleanupTombstones.delete(epoch);
      }
    }
  }
  async readJournal() {
    const stored = await chrome.storage.session.get(JOURNAL_KEY).catch(() => ({}));
    const value = stored[JOURNAL_KEY];
    return Array.isArray(value) ? value.filter(isJournalEntry) : [];
  }
  async commitJournal() {
    await this.writeJournal([...this.leases.values()].map((lease) => ({
      providerEpoch: this.providerEpoch,
      channelEpoch: lease.channelEpoch,
      browserTabId: lease.tabId,
      kind: lease.kind,
      visualMarkerInstalled: lease.visualMarkerInstalled
    })));
  }
  async writeJournal(entries) {
    const write = this.journalWrite.then(
      () => chrome.storage.session.set({ [JOURNAL_KEY]: entries }),
      () => chrome.storage.session.set({ [JOURNAL_KEY]: entries })
    ).catch(() => void 0);
    this.journalWrite = write.then(() => void 0, () => void 0);
    await write;
  }
};
function abortable(work, signal) {
  if (signal.aborted) {
    work.catch(() => void 0);
    return Promise.reject(signal.reason);
  }
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(signal.reason);
    signal.addEventListener("abort", onAbort, { once: true });
    work.then(resolve, reject).finally(() => signal.removeEventListener("abort", onAbort));
  });
}
function invalidatesDomSnapshot(method) {
  return [
    "tab.goto",
    "tab.back",
    "tab.forward",
    "tab.reload",
    "cua.click",
    "cua.double_click",
    "cua.drag",
    "cua.scroll",
    "cua.keypress",
    "cua.type",
    "cua.execute",
    "dom_cua.click",
    "dom_cua.double_click",
    "dom_cua.scroll",
    "dom_cua.keypress",
    "dom_cua.type"
  ].includes(method);
}
function isJournalEntry(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const entry = value;
  return typeof entry.providerEpoch === "string" && typeof entry.channelEpoch === "string" && typeof entry.browserTabId === "number" && (entry.kind === "claimed" || entry.kind === "agent_created") && typeof entry.visualMarkerInstalled === "boolean";
}

// src/native-port.ts
function consumeNativeDisconnectError(runtime, disconnectedPort) {
  return disconnectedPort?.error?.message || runtime.lastError?.message;
}

// src/provider-lifecycle-barrier.ts
var ProviderLifecycleBarrier = class {
  constructor() {
    this.tail = Promise.resolve();
  }
  wait() {
    return this.tail;
  }
  run(operation) {
    const task = this.tail.then(operation);
    this.tail = task.then(() => void 0, () => void 0);
    return task;
  }
};

// src/background.ts — Firefox port.
// The WorkBuddy desktop relay hard-validates the extension id reported in
// provider_hello (32 chars from a-p, whitelist of the official Chromium IDs).
// Firefox extension ids do not match that format, so this port reports the
// official locally-installed Chromium id instead. The native host only sees
// stdio JSON, so this is purely a compatibility handshake value.
var WORKBUDDY_FIREFOX_EXTENSION_ID = "kkjblpnnljnmbhaaakgcmfioipgamgii";
var HOST_NAMES = ["com.workbuddy.extension", "com.workbuddy_ai.extension"];
var HOST_NAME = HOST_NAMES[0];
var RECONNECT_ALARM = "browser-mcp-extension-reconnect";
var RETRY_DELAY_MS = 5e3;
var FAST_FALLBACK_DELAY_MS = 50;
var MAX_PROVIDER_INFLIGHT = 256;
var manager = new LeaseManager();
var lifecycle = new ProviderLifecycleBarrier();
var port;
var activeHostName;
var currentHostIndex = 0;
var providerEpoch;
var ready = false;
var lastConnectionError;
var lastConnectionErrorKind;
var cycleErrors = /* @__PURE__ */ new Map();
var reconnectTimer;
var inflightCommands = /* @__PURE__ */ new Set();
function classifyConnectionError(message) {
  const value = String(message ?? "").toLowerCase();
  if (value.includes("no such native application") || value.includes("not registered") || value.includes("cannot find the native") || value.includes("host not found")) {
    return "host_missing";
  }
  return void 0;
}
function recordConnectionError(message) {
  lastConnectionError = message;
  lastConnectionErrorKind = classifyConnectionError(message);
}
function isFallbackPending() {
  return cycleErrors.size > 0 && cycleErrors.size < HOST_NAMES.length;
}
function finalizeCycleFailure() {
  const entries = HOST_NAMES.map((name) => cycleErrors.get(name)).filter(Boolean);
  if (entries.length > 0 && entries.every((entry) => entry.kind === "host_missing")) {
    lastConnectionErrorKind = "host_missing";
    lastConnectionError = entries.map((entry) => entry.message).join("; ");
  } else {
    const nonMissing = entries.find((entry) => entry.kind !== "host_missing") ?? entries[0];
    lastConnectionErrorKind = void 0;
    lastConnectionError = nonMissing?.message ?? "WorkBuddy Native Host disconnected";
  }
  cycleErrors.clear();
}
function handleHostFailure(hostName, message, wasReady) {
  const kind = classifyConnectionError(message);
  if (wasReady) {
    cycleErrors.clear();
    recordConnectionError(message);
    const idx = HOST_NAMES.indexOf(hostName);
    if (idx >= 0) {
      currentHostIndex = idx;
    }
    return RETRY_DELAY_MS;
  }
  cycleErrors.set(hostName, { message, kind });
  currentHostIndex = (currentHostIndex + 1) % HOST_NAMES.length;
  if (cycleErrors.size < HOST_NAMES.length) {
    return FAST_FALLBACK_DELAY_MS;
  }
  finalizeCycleFailure();
  return RETRY_DELAY_MS;
}
chrome.alarms.create(RECONNECT_ALARM, { periodInMinutes: 1 }).catch(() => void 0);
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === RECONNECT_ALARM) {
    connect().catch(() => void 0);
  }
});
chrome.tabs.onRemoved.addListener((tabId) => {
  manager.handleTabRemoved(tabId).catch(() => void 0);
});
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  const faviconChanged = typeof changeInfo.favIconUrl === "string" && !isWorkbuddyFaviconHref(changeInfo.favIconUrl);
  if (changeInfo.status === "complete" || faviconChanged) {
    manager.handleTabUpdated(tabId).catch(() => void 0);
  }
});
chrome.runtime.onMessage.addListener((raw, sender, sendResponse) => {
  if (sender?.id !== chrome.runtime.id || sender?.tab) {
    return false;
  }
  if (!isPopupRequest(raw)) {
    return false;
  }
  if (raw.type === "popup_status_request") {
    popupStatus().then(sendResponse).catch((error) => {
      sendResponse({
        version: chrome.runtime.getManifest().version,
        connection: {
          state: "unavailable",
          error: error instanceof Error ? error.message : String(error)
        },
        sessions: []
      });
    });
    return true;
  }
  if (raw.type === "popup_reconnect_request") {
    if (reconnectTimer !== void 0) {
      clearTimeout(reconnectTimer);
      reconnectTimer = void 0;
    }
    (async () => {
      if (!port) {
        cycleErrors.clear();
        await connect().catch(() => void 0);
        for (let i = 0; i < 10; i++) {
          if (ready || !port && !connectInFlight && !isFallbackPending()) {
            break;
          }
          await new Promise((resolve) => setTimeout(resolve, 40));
        }
      }
      const status = await popupStatus();
      sendResponse({ requested: true, status });
    })().catch((error) => {
      sendResponse({
        requested: false,
        error: error instanceof Error ? error.message : String(error)
      });
    });
    return true;
  }
  manager.focusControlledTab(raw.tabId).then((focused) => sendResponse({ focused })).catch(() => sendResponse({ focused: false }));
  return true;
});
connect().catch(() => void 0);
var connectInFlight = false;
async function connect() {
  if (connectInFlight) {
    return;
  }
  connectInFlight = true;
  try {
    if (reconnectTimer !== void 0) {
      clearTimeout(reconnectTimer);
      reconnectTimer = void 0;
    }
    await lifecycle.wait();
    if (port) {
      return;
    }
    const hostName = HOST_NAMES[currentHostIndex % HOST_NAMES.length];
    let next;
    try {
      next = chrome.runtime.connectNative(hostName);
    } catch (error) {
      const delay = handleHostFailure(hostName, error instanceof Error ? error.message : String(error), false);
      scheduleReconnect(delay);
      return;
    }
    port = next;
    activeHostName = hostName;
    providerEpoch = void 0;
    ready = false;
    next.onMessage.addListener((message) => {
      handleMessage(next, message).catch(() => void 0);
    });
    next.onDisconnect.addListener((disconnectedPort) => {
      const disconnectErr = consumeNativeDisconnectError(chrome.runtime, disconnectedPort ?? next) ?? "WorkBuddy Native Host disconnected";
      if (port !== next) {
        return;
      }
      const wasReady = ready;
      port = void 0;
      activeHostName = void 0;
      ready = false;
      providerEpoch = void 0;
      inflightCommands.clear();
      const delay = handleHostFailure(hostName, disconnectErr, wasReady);
      lifecycle.run(() => manager.cleanupAll()).finally(() => scheduleReconnect(delay)).catch(() => void 0);
    });
    try {
      next.postMessage({
        type: "provider_hello",
        protocol_min: BROWSER_PROVIDER_PROTOCOL_VERSION,
        protocol_max: BROWSER_PROVIDER_PROTOCOL_VERSION,
        extension_id: WORKBUDDY_FIREFOX_EXTENSION_ID,
        extension_version: chrome.runtime.getManifest().version,
        browser_family: "chrome",
        browser_name: "Firefox",
        profile: "Default"
      });
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      if (port === next) {
        port = void 0;
        activeHostName = void 0;
        ready = false;
        providerEpoch = void 0;
      }
      try {
        next.disconnect();
      } catch {
      }
      const delay = handleHostFailure(hostName, errMsg, false);
      scheduleReconnect(delay);
    }
  } finally {
    connectInFlight = false;
  }
}
function scheduleReconnect(delayMs = RETRY_DELAY_MS) {
  if (reconnectTimer !== void 0) {
    return;
  }
  reconnectTimer = setTimeout(() => {
    reconnectTimer = void 0;
    connect().catch(() => void 0);
  }, delayMs);
}
async function handleMessage(activePort, raw) {
  if (port !== activePort || !raw || typeof raw !== "object") {
    return;
  }
  const message = raw;
  switch (message.type) {
    case "provider_hello_ack": {
      if (providerEpoch !== void 0 || message.protocol !== BROWSER_PROVIDER_PROTOCOL_VERSION || typeof message.provider_epoch !== "string" || !message.provider_epoch || typeof message.provider_instance_id !== "string") {
        activePort.disconnect();
        return;
      }
      providerEpoch = message.provider_epoch;
      await lifecycle.run(() => manager.initialize(
        providerEpoch,
        typeof message.lease_ttl_ms === "number" ? message.lease_ttl_ms : void 0
      ));
      if (port === activePort && providerEpoch === message.provider_epoch) {
        ready = true;
        lastConnectionError = void 0;
        lastConnectionErrorKind = void 0;
        cycleErrors.clear();
        const idx = HOST_NAMES.indexOf(activeHostName);
        if (idx >= 0) {
          currentHostIndex = idx;
        }
      }
      return;
    }
    case "channel_open":
      if (ready && typeof message.channel_epoch === "string") {
        const opened = manager.openChannel(
          message.channel_epoch,
          typeof message.lease_ttl_ms === "number" ? message.lease_ttl_ms : void 0,
          typeof message.session_id === "string" && message.session_id ? message.session_id : void 0
        );
        if (!opened) {
          safePost(activePort, {
            type: "channel_closed",
            channel_epoch: message.channel_epoch,
            reason: "channel_epoch_reused"
          });
        }
      }
      return;
    case "channel_renew":
      if (ready && typeof message.channel_epoch === "string") {
        manager.renewChannel(
          message.channel_epoch,
          typeof message.lease_deadline_ms === "number" ? message.lease_deadline_ms : 3e4
        );
      }
      return;
    case "cancel":
      if (ready && typeof message.channel_epoch === "string" && typeof message.command_id === "number") {
        manager.cancel(message.channel_epoch, message.command_id);
      }
      return;
    case "channel_close": {
      if (!ready || typeof message.channel_epoch !== "string") {
        return;
      }
      const result = await manager.cleanupChannel(message.channel_epoch);
      safePost(activePort, {
        type: "channel_close_ack",
        channel_epoch: message.channel_epoch,
        ...result
      });
      return;
    }
    case "command":
      if (ready && isCommand(message)) {
        await runCommand(activePort, message);
      }
      return;
    default:
      return;
  }
}
async function popupStatus() {
  const state = ready ? "connected" : port || isFallbackPending() ? "connecting" : lastConnectionErrorKind === "host_missing" ? "host_missing" : "unavailable";
  return {
    version: chrome.runtime.getManifest().version,
    connection: {
      state,
      ...ready && activeHostName ? { hostName: activeHostName } : {},
      ...!ready && lastConnectionError ? { error: lastConnectionError } : {}
    },
    sessions: ready ? await manager.popupSessions() : []
  };
}
function isPopupRequest(value) {
  if (!value || typeof value !== "object") {
    return false;
  }
  const message = value;
  return message.type === "popup_status_request" || message.type === "popup_reconnect_request" || message.type === "popup_focus_tab" && typeof message.tabId === "number" && Number.isSafeInteger(message.tabId);
}
async function runCommand(activePort, message) {
  let response;
  if (inflightCommands.size >= MAX_PROVIDER_INFLIGHT) {
    safePost(activePort, {
      type: "provider_result",
      command_id: message.command_id,
      ok: false,
      error: {
        code: "resource_exhausted",
        message: "Extension provider command queue is full",
        retryable: true,
        outcome: "not_started"
      }
    });
    return;
  }
  if (inflightCommands.has(message.command_id)) {
    activePort.disconnect();
    return;
  }
  inflightCommands.add(message.command_id);
  try {
    const result = await manager.execute(
      message.channel_epoch,
      message.command_id,
      message.method,
      message.params ?? {}
    );
    response = { type: "provider_result", command_id: message.command_id, ok: true, result: result ?? null };
  } catch (error) {
    response = { type: "provider_result", command_id: message.command_id, ok: false, error: errorValue(error) };
  } finally {
    inflightCommands.delete(message.command_id);
  }
  if (port === activePort && ready) {
    safePost(activePort, response);
  }
}
function safePost(activePort, value) {
  try {
    activePort.postMessage(value);
  } catch {
  }
}
function isCommand(value) {
  return value.type === "command" && typeof value.command_id === "number" && Number.isSafeInteger(value.command_id) && typeof value.channel_epoch === "string" && typeof value.method === "string";
}
