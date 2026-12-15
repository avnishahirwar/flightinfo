const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const script = fs.readFileSync(
  path.join(__dirname, "..", "assets", "site-nav.js"),
  "utf8"
);

function makeClassList() {
  const values = new Set();
  return {
    toggle(name, force) {
      const next = force === undefined ? !values.has(name) : Boolean(force);
      if (next) values.add(name);
      else values.delete(name);
      return next;
    },
    contains(name) { return values.has(name); }
  };
}

function makeHarness({ existingButton = true, navId = "mainNavigation" } = {}) {
  const nav = {
    id: navId,
    listeners: {},
    classList: makeClassList(),
    addEventListener(name, callback) { this.listeners[name] = callback; }
  };
  const actions = {
    children: [],
    appendChild(child) { this.children.push(child); }
  };
  const button = existingButton ? {
    className: "menu-btn",
    attributes: {},
    listeners: {},
    textContent: "☰",
    setAttribute(name, value) { this.attributes[name] = value; },
    getAttribute(name) { return this.attributes[name] ?? null; },
    addEventListener(name, callback) { this.listeners[name] = callback; }
  } : null;
  const header = {
    querySelector(selector) {
      if (selector === ".desktop-nav") return nav;
      if (selector === ".nav-actions") return actions;
      if (selector === ".menu-btn") return button || actions.children.find(item => item.className === "menu-btn") || null;
      return null;
    },
    appendChild(child) { this.child = child; }
  };
  const documentListeners = {};
  const document = {
    querySelector(selector) { return selector === ".topbar" ? header : null; },
    createElement(tag) {
      assert.equal(tag, "button");
      return {
        className: "",
        attributes: {},
        listeners: {},
        textContent: "",
        type: "",
        setAttribute(name, value) { this.attributes[name] = value; },
        getAttribute(name) { return this.attributes[name] ?? null; },
        addEventListener(name, callback) { this.listeners[name] = callback; }
      };
    },
    addEventListener(name, callback) { documentListeners[name] = callback; }
  };

  vm.runInNewContext(script, { document });
  const activeButton = button || actions.children[0];
  return { nav, actions, button: activeButton, documentListeners };
}

function testExistingHomepageButton() {
  const state = makeHarness({ existingButton: true });
  assert.equal(state.button.getAttribute("aria-controls"), "mainNavigation");
  assert.equal(state.button.getAttribute("aria-expanded"), "false");

  state.button.listeners.click();
  assert.equal(state.nav.classList.contains("open"), true);
  assert.equal(state.button.getAttribute("aria-expanded"), "true");

  state.nav.listeners.click({ target: { closest: selector => selector === "a" ? {} : null } });
  assert.equal(state.nav.classList.contains("open"), false);
  assert.equal(state.button.getAttribute("aria-expanded"), "false");

  state.button.listeners.click();
  state.documentListeners.keydown({ key: "Escape" });
  assert.equal(state.nav.classList.contains("open"), false);
  assert.equal(state.button.getAttribute("aria-expanded"), "false");
}

function testCreatesButtonOnSupportingPage() {
  const state = makeHarness({ existingButton: false, navId: "" });
  assert.equal(state.actions.children.length, 1);
  assert.equal(state.nav.id, "siteMainNav");
  assert.equal(state.button.getAttribute("aria-controls"), "siteMainNav");
  state.button.listeners.click();
  assert.equal(state.nav.classList.contains("open"), true);
  assert.equal(state.button.textContent, "×");
}

testExistingHomepageButton();
testCreatesButtonOnSupportingPage();
process.stdout.write("PASS: shared mobile navigation, keyboard Escape, link-close and button creation tests.\n");
