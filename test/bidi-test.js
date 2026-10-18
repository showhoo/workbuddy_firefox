// Firefox WebDriver BiDi 测试驱动：把 workbuddySyntheticInput 注入真实 Firefox 页面执行功能测试
const fs = require("fs");
const path = require("path");

const BG = fs.readFileSync(path.join(__dirname, "..", "extension", "background.js"), "utf8");
const START = BG.indexOf("function workbuddySyntheticInput(input) {");
const END_MARKER = "async function dispatchSynthetic";
const END = BG.indexOf(END_MARKER);
if (START < 0 || END < 0 || END <= START) throw new Error("cannot locate workbuddySyntheticInput");
const FN = BG.slice(START, END).trim();

const WS_URL = "ws://127.0.0.1:9223/session";

function bidi() {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(WS_URL);
    const pending = new Map();
    const listeners = [];
    let nextId = 1;
    ws.onopen = () => resolve({
      send(method, params) {
        return new Promise((res2, rej2) => {
          const id = nextId++;
          pending.set(id, { res2, rej2 });
          ws.send(JSON.stringify({ id, method, params: params || {} }));
        });
      },
      on(method) {
        return new Promise((res2) => listeners.push({ method, res2 }));
      },
      close() { ws.close(); }
    });
    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data.toString());
      if (msg.id && pending.has(msg.id)) {
        const { res2, rej2 } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) rej2(new Error(JSON.stringify(msg.error)));
        else res2(msg.result);
      } else if (msg.method) {
        for (const l of listeners) if (l.method === msg.method) l.res2(msg.params);
      }
    };
    ws.onerror = () => reject(new Error("ws connect failed"));
  });
}

(async () => {
  const client = await bidi();
  const session = await client.send("session.new", { capabilities: {} });
  console.log("session created");
  const tree = await client.send("browsingContext.getTree", {});
  const ctx = tree.contexts[0].context;
  console.log("context:", ctx);

  const scenario = `
(async () => {
  ${FN}
  const S = workbuddySyntheticInput;
  const out = {};
  const pt = (el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; };
  let p = pt(document.getElementById('btn'));
  let r = S({ kind: "click", x: p.x, y: p.y, clickCount: 1, button: "left", modifiers: 0 });
  out.click_ok = r.ok;
  out.clicked = window.clicked;
  r = S({ kind: "click", x: p.x, y: p.y, clickCount: 2, button: "left", modifiers: 0 });
  out.dblclicked = window.dblclicked;
  out.clicked_after_dbl = window.clicked;
  p = pt(document.getElementById('inp'));
  S({ kind: "click", x: p.x, y: p.y, clickCount: 1, button: "left", modifiers: 0 });
  r = S({ kind: "type", text: "hello" });
  out.type_ok = r.ok;
  out.inp_value = document.getElementById('inp').value;
  out.typed_event = window.typed;
  r = S({ kind: "keypress", keys: ["backspace"], modifiers: 0 });
  out.after_backspace = document.getElementById('inp').value;
  r = S({ kind: "keypress", keys: ["ctrl", "a"], modifiers: 2 });
  const sel = document.getElementById('inp');
  out.selected_chars = sel.selectionEnd - sel.selectionStart;
  window.changed = false;
  r = S({ kind: "keypress", keys: ["enter"], modifiers: 0 });
  out.change_fired = window.changed === true;
  out.keydown_log = window.keyLog.slice();
  const sc = document.getElementById('scroller');
  const sr = sc.getBoundingClientRect();
  r = S({ kind: "scroll", x: Math.round(sr.left + 10), y: Math.round(sr.top + 10), deltaX: 0, deltaY: 300, modifiers: 0 });
  out.scroller_top = sc.scrollTop;
  r = S({ kind: "move", x: p.x, y: p.y, modifiers: 0 });
  out.move_ok = r.ok;
  r = S({ kind: "keypress", keys: ["h"], modifiers: 0 });
  out.single_char_typed = document.activeElement && document.activeElement.value ? document.activeElement.value : null;
  return out;
})()`;

  const result = await client.send("script.evaluate", {
    expression: scenario,
    awaitPromise: true,
    result: { type: "value" },
    target: { context: ctx }
  });
  const unwrap = (rv) => {
    if (!rv || typeof rv !== "object") return rv;
    if (rv.type === "object" || rv.type === "map") {
      const out = {};
      for (const [k, v] of rv.value || []) out[k] = unwrap(v);
      return out;
    }
    if (rv.type === "array") return (rv.value || []).map(unwrap);
    return rv.value !== undefined ? rv.value : rv;
  };
  const out = unwrap(result.result);
  console.log(JSON.stringify(out, null, 2));

  const checks = [
    ["click triggers handler", out.clicked >= 1],
    ["double click fires dblclick", out.dblclicked === true],
    ["type writes value + input event", out.inp_value === "hello" && out.typed_event === "hello"],
    ["backspace deletes a char", out.after_backspace === "hell"],
    ["ctrl+a selects all", out.selected_chars === 4],
    ["enter fires change on input", out.change_fired === true],
    ["keydown key names correct", JSON.stringify(out.keydown_log) === JSON.stringify(["Backspace", "a", "Enter"])],
    ["scroll scrolls inner container", out.scroller_top > 0],
    ["move dispatches", out.move_ok === true],
    ["single char keypress types", out.single_char_typed === "hellh"]
  ];
  let failed = 0;
  for (const [name, ok] of checks) {
    console.log((ok ? "PASS" : "FAIL") + "  " + name);
    if (!ok) failed++;
  }
  client.close();
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error("DRIVER ERROR:", e.message || e); process.exit(2); });
