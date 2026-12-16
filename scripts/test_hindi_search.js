const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const elements = {
  hiRouteForm: { addEventListener(type, handler) { this.submitHandler = handler; } },
  hiFrom: { value: "Bhopal" },
  hiTo: { value: "Delhi" },
  hiSearchResults: { hidden: true, innerHTML: "" }
};
const document = { getElementById: id => elements[id] || null };
const source = fs.readFileSync("assets/hi-search.js", "utf8");
vm.runInNewContext(source, { document });
let prevented = false;
elements.hiRouteForm.submitHandler({ preventDefault() { prevented = true; } });
assert.equal(prevented, true);
assert.match(elements.hiSearchResults.innerHTML, /Bhopal \(BHO\)/);
assert.match(elements.hiSearchResults.innerHTML, /Delhi \(DEL\)/);
assert.match(elements.hiSearchResults.innerHTML, /लाइव फ्लाइट उपलब्धता अभी जुड़ी नहीं है/);
assert.equal(elements.hiSearchResults.hidden, false);
elements.hiFrom.value = "Bhopal";
elements.hiTo.value = "BHO";
elements.hiRouteForm.submitHandler({ preventDefault() {} });
assert.match(elements.hiSearchResults.innerHTML, /अलग-अलग एयरपोर्ट चुनें/);
elements.hiFrom.value = "Made-up city";
elements.hiTo.value = "Delhi";
elements.hiRouteForm.submitHandler({ preventDefault() {} });
assert.match(elements.hiSearchResults.innerHTML, /एयरपोर्ट नहीं मिला/);
console.log("PASS: Hindi route search handles known routes, same-airport input and unknown airports without external search.");
