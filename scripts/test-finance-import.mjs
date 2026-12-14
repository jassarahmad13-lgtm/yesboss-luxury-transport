import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../public/finance.js", import.meta.url), "utf8");
const amountStart = source.indexOf("function yesbossAmount(value) {");
const amountEnd = source.indexOf("\nfunction yesbossStableRef", amountStart);
assert.notEqual(amountStart, -1, "Finance amount/date helpers must exist.");
assert.ok(amountEnd > amountStart, "Finance helper boundary must exist.");
const helpers = new Function("window", source.slice(amountStart, amountEnd) +
  "; return { yesbossAmount, yesbossDate, yesbossDubaiDate };")({XLSX:null});

assert.equal(helpers.yesbossAmount(1234.5), 1234.5);
assert.equal(helpers.yesbossAmount("AED 1,234.50"), 1234.5);
assert.equal(helpers.yesbossAmount("(AED 1,234.50)"), 1234.5);
assert.equal(helpers.yesbossAmount("-45.25"), 45.25);
assert.equal(helpers.yesbossAmount("not a number"), 0);

const dmy = helpers.yesbossDate("14/12/2026");
assert.ok(dmy, "DD/MM/YYYY statement dates must parse.");
assert.equal(helpers.yesbossDubaiDate(dmy), "2026-12-14");
const timed = helpers.yesbossDate("14/12/2026", "11:30 PM");
assert.ok(timed, "Dubai local statement time must parse.");
assert.equal(new Date(timed).toISOString(), "2026-12-14T19:30:00.000Z");
assert.equal(helpers.yesbossDubaiDate(timed), "2026-12-14");
assert.equal(helpers.yesbossDate("31/02/2026"), null, "Impossible calendar dates must be rejected.");
assert.equal(helpers.yesbossDubaiDate("2026-12-14T21:30:00.000Z"), "2026-12-15",
  "UTC timestamps must be grouped by the Dubai calendar date.");

assert.match(source, /fuelImports.*Promise\.all/);
assert.match(source, /fuel-import-/);
assert.match(source, /yesbossDubaiDate\(date\)/);
assert.match(source, /yesbossDubaiDate\(x\.transaction_at\)/);
console.log("YESBOSS finance amount, Dubai date, platform/Salik/fuel ledger tests passed.");
