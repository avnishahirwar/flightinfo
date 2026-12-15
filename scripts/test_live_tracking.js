const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const script = fs.readFileSync(
  path.join(__dirname, "..", "assets", "live-tracking.js"),
  "utf8"
);

function harness({ fetchImpl, region = "23.2875,77.3374", triggerTimeout = false }) {
  const nodes = {
    loadAircraft: {
      textContent: "Load aircraft positions ↗",
      disabled: false,
      attributes: {},
      listeners: {},
      addEventListener(name, callback) { this.listeners[name] = callback; },
      setAttribute(name, value) { this.attributes[name] = value; },
      removeAttribute(name) { delete this.attributes[name]; }
    },
    status: { textContent: "" },
    map: { textContent: "" },
    region: { value: region },
    aircraftRows: { innerHTML: "" },
    aircraftCount: { textContent: "—" },
    updatedAt: { textContent: "—" }
  };
  const dataPanel = {
    attributes: {},
    setAttribute(name, value) { this.attributes[name] = value; }
  };
  const clearedTimers = [];
  const window = {
    L: undefined,
    setTimeout(callback, milliseconds) {
      assert.equal(milliseconds, 15000, "request timeout must be 15 seconds");
      if (triggerTimeout) callback();
      return 41;
    },
    clearTimeout(id) { clearedTimers.push(id); }
  };
  const document = {
    getElementById(id) { return nodes[id]; },
    querySelector(selector) {
      return selector === ".tracker-data" ? dataPanel : null;
    }
  };
  vm.runInNewContext(script, {
    document,
    window,
    fetch: fetchImpl,
    AbortController,
    Date,
    Number,
    Math,
    String,
    Array,
    Object,
    Promise,
    Error
  });
  return { nodes, dataPanel, clearedTimers, click: nodes.loadAircraft.listeners.click };
}

async function testSuccessFiltersInvalidCoordinates() {
  const state = harness({
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        total: 900,
        now: 1797460000,
        ac: [
          { flight: "AI 101", hex: "ABC123", lat: 23.2, lon: 77.4, alt_baro: 12000, gs: 240, seen_pos: 8 },
          { flight: "BAD", hex: "BAD999", lat: 999, lon: 77.4, alt_baro: 5000, gs: 100, seen_pos: 3 }
        ]
      })
    })
  });
  await state.click();
  assert.equal(state.nodes.aircraftCount.textContent, "1");
  assert.match(state.nodes.aircraftRows.innerHTML, /AI 101/);
  assert.doesNotMatch(state.nodes.aircraftRows.innerHTML, /BAD999/);
  assert.match(state.nodes.status.textContent, /Received 1 mappable aircraft position/);
  assert.equal(state.nodes.loadAircraft.disabled, false);
  assert.equal(state.nodes.loadAircraft.attributes["aria-busy"], undefined);
  assert.equal(state.dataPanel.attributes["aria-busy"], "false");
  assert.deepEqual(state.clearedTimers, [41]);
}

async function testRateLimitMessage() {
  const state = harness({
    fetchImpl: async () => ({ ok: false, status: 429 })
  });
  await state.click();
  assert.match(state.nodes.status.textContent, /free API request limit/);
  assert.equal(state.nodes.loadAircraft.disabled, false);
  assert.equal(state.dataPanel.attributes["aria-busy"], "false");
}

async function testTimeoutRecovery() {
  const state = harness({
    triggerTimeout: true,
    fetchImpl: async (_url, options) => {
      if (options.signal.aborted) {
        const error = new Error("aborted");
        error.name = "AbortError";
        throw error;
      }
      throw new Error("Expected the test timeout to abort the request.");
    }
  });
  await state.click();
  assert.match(state.nodes.status.textContent, /timed out after 15 seconds/);
  assert.equal(state.nodes.loadAircraft.disabled, false);
  assert.equal(state.nodes.loadAircraft.textContent, "Load aircraft positions ↗");
  assert.equal(state.dataPanel.attributes["aria-busy"], "false");
  assert.deepEqual(state.clearedTimers, [41]);
}

async function testInvalidRegionStopsRequest() {
  let requested = false;
  const state = harness({
    region: "999,77",
    fetchImpl: async () => { requested = true; throw new Error("Fetch should not run."); }
  });
  await state.click();
  assert.equal(requested, false);
  assert.match(state.nodes.status.textContent, /valid airport region/);
  assert.equal(state.nodes.loadAircraft.disabled, false);
}

(async () => {
  await testSuccessFiltersInvalidCoordinates();
  await testRateLimitMessage();
  await testTimeoutRecovery();
  await testInvalidRegionStopsRequest();
  process.stdout.write("PASS: live tracker success, invalid coordinates, rate-limit and timeout recovery tests.\n");
})().catch(error => {
  process.stderr.write((error.stack || String(error)) + "\n");
  process.exitCode = 1;
});
