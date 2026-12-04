import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

// Windowless fixture state for the host virtual modules ("herdr", "gpui-kit", "gpui-base").
const fixture = {
  theme: {
    chrome: "#1e1f22",
    raised: "#2b2d31",
    hover: "#35373c",
    border: "#3f4147",
    foreground: "#f2f3f5",
    muted: "#b5bac1",
    dim: "#80848e",
    done: "#23a55a",
    blocked: "#f23f43",
  },
  spaces: [],
  panes: [],
  terminals: [],
  shared: new Map(),
  props: {},
  layout: null,
  settings: { zoom: 1 },
  checking: false,
  runs: [],
};

function makeElement(kind) {
  const node = {
    kind,
    id: null,
    styles: {},
    hoverStyles: null,
    children: [],
    handlers: {
      mouseDown: {},
      click: null,
    },
    tooltip: null,
    accessibilityLabel: null,
  };

  const record = (key, val = true) => {
    node.styles[key] = val;
    return api;
  };

  const api = {
    _node: node,
    id(v) { node.id = v; return api; },
    size(v) { return record("size", v); },
    size_full() { return record("size_full"); },
    w(v) { return record("w", v); },
    w_full() { return record("w_full"); },
    max_w_full() { return record("max_w_full"); },
    min_w(v) { return record("min_w", v); },
    h(v) { return record("h", v); },
    px(v) { return record("px", v); },
    gap(v) { return record("gap", v); },
    flex_none() { return record("flex_none"); },
    flex_1() { return record("flex_1"); },
    items_center() { return record("items_center"); },
    justify_center() { return record("justify_center"); },
    justify_between() { return record("justify_between"); },
    rounded(v) { return record("rounded", v); },
    rounded_full() { return record("rounded_full"); },
    text_size(v) { return record("text_size", v); },
    text_color(v) { return record("text_color", v); },
    truncate() { return record("truncate"); },
    cursor_pointer() { return record("cursor_pointer"); },
    bg(v) { return record("bg", v); },
    border(v) { return record("border", v); },
    border_t(v) { return record("border_t", v); },
    border_b(v) { return record("border_b", v); },
    border_color(v) { return record("border_color", v); },
    tooltip(v) { node.tooltip = v; return api; },
    accessibility_label(v) { node.accessibilityLabel = v; return api; },
    hover(fn) {
      const hoverEl = makeElement("hover");
      fn(hoverEl);
      node.hoverStyles = hoverEl._node.styles;
      return api;
    },
    when(cond, fn) {
      if (cond) fn(api);
      return api;
    },
    child(c) {
      node.children.push(typeof c === "string" ? c : c?._node ?? c);
      return api;
    },
    on_mouse_down(button, fn) {
      node.handlers.mouseDown[button] = fn;
      return api;
    },
    on_click(fn) {
      node.handlers.click = fn;
      return api;
    },
  };
  return api;
}

class MockView {}

globalThis.__tabNamerTestHost = {
  View: MockView,
  div: () => makeElement("div"),
  h_flex: () => makeElement("h_flex"),
  herdr: {
    spaces: () => fixture.spaces,
    panes: () => fixture.panes,
    terminals: () => fixture.terminals,
    theme: () => fixture.theme,
    checking: () => fixture.checking,
    exec: async () => ({ code: 1, stdout: "", stderr: "" }),
    run: (cmd, args) => { fixture.runs.push({ cmd, args }); return null; },
    shared: (key) => fixture.shared.get(key),
    setShared: (key, value) => { fixture.shared.set(key, value); return null; },
    props: () => fixture.props,
    readTextFile: async () => null,
    home: () => "/Users/test",
    layout: () => fixture.layout,
    settings: () => fixture.settings,
  },
};

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "herdr" || specifier === "gpui-kit" || specifier === "gpui-base") {
      return { shortCircuit: true, url: `mock:${specifier}` };
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === "mock:gpui-kit") {
      return {
        shortCircuit: true,
        format: "module",
        source: "export const View = globalThis.__tabNamerTestHost.View; export const div = globalThis.__tabNamerTestHost.div;",
      };
    }
    if (url === "mock:gpui-base") {
      return {
        shortCircuit: true,
        format: "module",
        source: "export const h_flex = globalThis.__tabNamerTestHost.h_flex;",
      };
    }
    if (url === "mock:herdr") {
      return {
        shortCircuit: true,
        format: "module",
        source: `
          const h = globalThis.__tabNamerTestHost.herdr;
          export const spaces = (...a) => h.spaces(...a);
          export const panes = (...a) => h.panes(...a);
          export const terminals = (...a) => h.terminals(...a);
          export const theme = (...a) => h.theme(...a);
          export const checking = (...a) => h.checking(...a);
          export const exec = (...a) => h.exec(...a);
          export const run = (...a) => h.run(...a);
          export const shared = (...a) => h.shared(...a);
          export const setShared = (...a) => h.setShared(...a);
          export const props = (...a) => h.props(...a);
          export const readTextFile = (...a) => h.readTextFile(...a);
          export const home = (...a) => h.home(...a);
          export const layout = (...a) => h.layout(...a);
          export const settings = (...a) => h.settings(...a);
        `,
      };
    }
    return nextLoad(url, context);
  },
});

let TabNamer;

before(async () => {
  ({ default: TabNamer } = await import("../mods/herdr-tab-namer/main.js"));
});

function resetFixture({ props = {}, shared = {}, layout = null, zoom = 1 } = {}) {
  const claude = { key: "claude", name: "Claude Code", agent: true, shell: false };
  fixture.spaces = [
    {
      id: "s1",
      tabs: [
        { id: "t1", name: "auth · login", named: true },
        { id: "t2", name: "api · cache", named: true },
        { id: "t3", name: "3", named: false },
      ],
    },
  ];
  fixture.panes = [
    { pane: "p1", tab: "t1", terminal: "term1", status: "idle", program: claude, title: "auth" },
    { pane: "p2", tab: "t2", terminal: "term2", status: "working", program: claude, title: "cache" },
    { pane: "p3", tab: "t3", terminal: "term3", status: "working", program: claude, title: "Fix sidebar" },
  ];
  fixture.terminals = [
    { address: "term1", labels: {}, title: "auth" },
    { address: "term2", labels: {}, title: "cache" },
    { address: "term3", labels: {}, title: "Fix sidebar" },
  ];
  fixture.shared = new Map(Object.entries(shared));
  fixture.props = props;
  fixture.layout = layout;
  fixture.settings = { zoom };
  fixture.checking = true;
  fixture.runs = [];
}

function makeCx() {
  return {
    notifications: 0,
    stopped: 0,
    notify() { this.notifications++; },
    stop_propagation() { this.stopped++; },
    timer: { every() {} },
    spawn() {},
  };
}

function findById(node, id) {
  if (!node || typeof node === "string") return null;
  if (node.id === id) return node;
  for (const child of node.children) {
    const found = findById(child, id);
    if (found) return found;
  }
  return null;
}

function textContent(node) {
  if (typeof node === "string") return node;
  if (!node) return "";
  return node.children.map(textContent).join(" ").replace(/\s+/g, " ").trim();
}

function collectNodes(node, out = []) {
  if (!node || typeof node === "string") return out;
  out.push(node);
  for (const child of node.children) collectNodes(child, out);
  return out;
}

describe("TabNamer view presentations and interactions", () => {
  test("default (no placement prop) keeps top-bar pill button and counts", () => {
    resetFixture({ props: {} });
    const view = new TabNamer();
    view.init({}, makeCx());
    const root = view.render()._node;

    assert.equal(root.id, "root");
    assert.equal(root.styles.border_b, 1);
    assert.equal(root.styles.border_t, undefined);
    assert.equal(root.styles.bg, fixture.theme.chrome);

    const button = findById(root, "tab-namer");
    assert.ok(button);
    assert.equal(button.styles.h, 26);
    assert.equal(button.styles.border, 1);
    assert.equal(button.styles.bg, fixture.theme.raised);
    assert.equal(button.styles.text_color, fixture.theme.foreground);
    assert.equal(textContent(button), "Tabs 2/3");
    assert.match(button.tooltip, /Tab namer is on: 2 of 3 agent tabs named\./);
    assert.equal(button.accessibilityLabel, null);

    const dot = collectNodes(button).find((n) => n !== button && n.styles.size === 7);
    assert.ok(dot);
    assert.equal(dot.styles.bg, fixture.theme.done);
    assert.equal(dot.styles.border, undefined);
  });

  test("top-bar off state keeps blocked visuals", () => {
    resetFixture({ props: { placement: "top" }, shared: { "herdr-tab-namer.enabled": false } });
    const view = new TabNamer();
    view.init({}, makeCx());
    const root = view.render()._node;
    const button = findById(root, "tab-namer");

    assert.equal(button.styles.bg, fixture.theme.chrome);
    assert.equal(button.styles.border_color, fixture.theme.blocked);
    assert.equal(button.styles.text_color, fixture.theme.blocked);
    assert.equal(textContent(button), "Tabs 2/3");
    assert.match(button.tooltip, /Tab namer is off/);
    assert.equal(button.accessibilityLabel, null);

    const dot = collectNodes(button).find((n) => n !== button && n.styles.size === 7);
    assert.equal(dot.styles.bg, undefined);
    assert.equal(dot.styles.border, 1);
    assert.equal(dot.styles.border_color, fixture.theme.blocked);
  });

  test("sidebar placement (expanded) renders 0.1.20 sheet-side row with counts and on/off visuals", () => {
    resetFixture({ props: { placement: "sidebar" } });
    const view = new TabNamer();
    view.init({}, makeCx());

    const rootOn = view.render()._node;
    assert.equal(rootOn.id, "root");
    assert.equal(rootOn.styles.bg, fixture.theme.chrome);
    assert.equal(rootOn.styles.border_t, 1);
    assert.equal(rootOn.styles.border_color, fixture.theme.border);
    assert.equal(rootOn.styles.px, 8);

    const buttonOn = findById(rootOn, "tab-namer");
    assert.ok(buttonOn);
    assert.equal(buttonOn.styles.w_full, true);
    assert.equal(buttonOn.styles.rounded, 7);
    assert.equal(buttonOn.styles.text_color, fixture.theme.muted);
    assert.equal(buttonOn.hoverStyles?.bg, fixture.theme.hover);
    assert.equal(buttonOn.hoverStyles?.text_color, fixture.theme.foreground);
    assert.equal(textContent(buttonOn), "Tab namer 2/3");
    assert.match(buttonOn.tooltip, /Tab namer is on: 2 of 3 agent tabs named\./);
    assert.equal(buttonOn.accessibilityLabel, "Tab namer on, 2 of 3 agent tabs named");

    const dotOn = collectNodes(buttonOn).find((n) => n.styles.rounded_full);
    assert.ok(dotOn);
    assert.equal(dotOn.styles.bg, fixture.theme.done);
    assert.equal(dotOn.styles.border, undefined);

    fixture.shared.set("herdr-tab-namer.enabled", false);
    const rootOff = view.render()._node;
    const buttonOff = findById(rootOff, "tab-namer");
    assert.equal(buttonOff.styles.text_color, fixture.theme.blocked);
    assert.equal(textContent(buttonOff), "Tab namer 2/3");
    assert.match(buttonOff.tooltip, /Tab namer is off/);
    assert.equal(buttonOff.accessibilityLabel, "Tab namer off, 2 of 3 agent tabs named");

    const dotOff = collectNodes(buttonOff).find((n) => n.styles.rounded_full);
    assert.ok(dotOff);
    assert.equal(dotOff.styles.bg, undefined);
    assert.equal(dotOff.styles.border_color, fixture.theme.blocked);
  });

  test("sidebar placement folds with the sheet-side sidebar width at any zoom", () => {
    // Oracle: Herdr 0.1.20 sheet-side folds its sidebar when the layout's `sidebar` node
    // `size.px` (268 when unset) is below 160, independent of `settings().zoom`.
    const sidebarLayout = (px) => ({ id: "root", children: [{ id: "body", children: [{ id: "sidebar", size: { px } }] }] });
    resetFixture({ props: { placement: "sidebar" }, layout: sidebarLayout(76) });
    const view = new TabNamer();
    const cx = makeCx();
    view.init({}, cx);

    const rail = view.render()._node;
    assert.equal(rail.styles.border_t, undefined);
    assert.equal(rail.styles.justify_center, true);
    const railButton = findById(rail, "tab-namer");
    assert.equal(textContent(railButton), "2/3");
    assert.equal(railButton.styles.rounded, 6);
    assert.equal(railButton.accessibilityLabel, "Tab namer on, 2 of 3 agent tabs named");
    assert.ok(collectNodes(railButton).find((n) => n.styles.rounded_full && n.styles.bg === fixture.theme.done));

    // Rail right-click turns the namer off and the rail shows the off state.
    railButton.handlers.mouseDown.right({}, cx);
    assert.equal(fixture.shared.get("herdr-tab-namer.enabled"), false);
    const railOff = findById(view.render()._node, "tab-namer");
    assert.equal(textContent(railOff), "2/3");
    assert.equal(railOff.styles.text_color, fixture.theme.blocked);
    assert.equal(railOff.accessibilityLabel, "Tab namer off, 2 of 3 agent tabs named");
    assert.ok(collectNodes(railOff).find((n) => n.styles.rounded_full && n.styles.border_color === fixture.theme.blocked));

    // Rail left-click turns it back on and applies names.
    railOff.handlers.click({}, cx);
    assert.equal(fixture.shared.get("herdr-tab-namer.enabled"), true);
    assert.deepEqual(fixture.runs, [{ cmd: "tab.rename", args: { id: "t3", name: "Fix sidebar" } }]);

    // Expanding the sidebar in the layout switches to the expanded row, also at zoom 2.
    fixture.layout = sidebarLayout(268);
    fixture.settings.zoom = 2;
    const expanded = view.render()._node;
    assert.equal(expanded.styles.border_t, 1);
    assert.equal(textContent(findById(expanded, "tab-namer")), "Tab namer 2/3");

    // The 160 px boundary is expanded; one below folds back to the rail.
    fixture.layout = sidebarLayout(160);
    assert.equal(view.render()._node.styles.border_t, 1);
    fixture.layout = sidebarLayout(159);
    const folded = view.render()._node;
    assert.equal(folded.styles.border_t, undefined);
    assert.equal(textContent(findById(folded, "tab-namer")), "2/3");

    // A layout without a sizable sidebar uses sheet-side's 268 px default (expanded).
    fixture.layout = { id: "root", children: [{ id: "sidebar" }] };
    assert.equal(view.render()._node.styles.border_t, 1);
  });

  test("sidebar control preserves left-click refresh/enable and right-click toggle actions", () => {
    resetFixture({ props: { placement: "sidebar" } });
    const view = new TabNamer();
    const cx = makeCx();
    view.init({}, cx);

    // Left mouse down stops propagation (no window drag).
    let btn = findById(view.render()._node, "tab-namer");
    btn.handlers.mouseDown.left({}, cx);
    assert.equal(cx.stopped, 1);

    // Right click turns off without triggering renames.
    btn.handlers.mouseDown.right({}, cx);
    assert.equal(cx.stopped, 2);
    assert.equal(fixture.shared.get("herdr-tab-namer.enabled"), false);
    assert.equal(cx.notifications, 1);
    assert.equal(fixture.runs.length, 0);

    // Left click while off turns on, applies renames, and notifies.
    btn = findById(view.render()._node, "tab-namer");
    btn.handlers.click({}, cx);
    assert.equal(fixture.shared.get("herdr-tab-namer.enabled"), true);
    assert.equal(cx.notifications, 2);
    assert.deepEqual(fixture.runs, [{ cmd: "tab.rename", args: { id: "t3", name: "Fix sidebar" } }]);

    // Left click while on re-applies renames and notifies.
    fixture.runs = [];
    fixture.shared.delete("herdr-tab-namer.owned");
    btn = findById(view.render()._node, "tab-namer");
    btn.handlers.click({}, cx);
    assert.equal(cx.notifications, 3);
    assert.deepEqual(fixture.runs, [{ cmd: "tab.rename", args: { id: "t3", name: "Fix sidebar" } }]);
  });
});
