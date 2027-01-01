import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../operations.js", import.meta.url), "utf8");
const start = source.indexOf("  async function fetchAllRows(");
const end = source.indexOf("\n  function labelOf(", start);
assert.ok(start >= 0 && end > start, "Operations pagination helper must exist.");
const helper = new Function(source.slice(start, end) + "; return fetchAllRows;")();

function queryFor(rows, failureAt = -1) {
  return () => ({
    range: async (from, to) => {
      if (from === failureAt) return { data: null, error: new Error("simulated database error") };
      return { data: rows.slice(from, to + 1), error: null };
    }
  });
}

const rows = Array.from({ length: 2307 }, (_, id) => ({ id }));
const result = await helper(queryFor(rows), 500, 10000);
assert.equal(result.error, null);
assert.equal(result.data.length, 2307, "The operations center must read all pages, not truncate at the REST row cap.");
assert.equal(result.data[0].id, 0);
assert.equal(result.data.at(-1).id, 2306);

const empty = await helper(queryFor([]), 500, 10000);
assert.deepEqual(empty, { data: [], error: null });

const failed = await helper(queryFor(rows, 1000), 500, 10000);
assert.equal(failed.data, null);
assert.match(failed.error.message, /simulated database error/);

const exactCap = await helper(queryFor(Array.from({ length: 10000 }, (_, id) => ({ id }))), 500, 10000);
assert.equal(exactCap.error, null, "Exactly 10,000 rows should be accepted when the overflow probe confirms there are no more rows.");
assert.equal(exactCap.data.length, 10000);

const capped = await helper(queryFor(Array.from({ length: 10001 }, (_, id) => ({ id }))), 500, 10000);
assert.equal(capped.data, null, "A hard cap must fail visibly rather than silently report incomplete operational data.");
assert.match(capped.error.message, /10,000-row analysis window/);

assert.match(source, /fetchAllRows\(\(\) => db\.from\("bookings"\)/, "Booking analysis must use paginated reads.");
assert.match(source, /fetchAllRows\(\(\) => db\.from\("fuel_logs"\)/, "Fuel odometer analysis must use paginated reads.");
assert.match(source, /fetchAllRows\(\(\) => db\.from\("fuel_transactions"\)/, "Imported fuel odometer analysis must use paginated reads.");
assert.match(source, /fetchAllRows\(\(\) => db\.from\("maintenance_records"\)/, "Maintenance and service odometer analysis must use paginated reads.");
assert.match(source, /\.order\("id",\{ascending:true\}\)/, "Booking pagination must have a deterministic tie-break order.");
console.log("YESBOSS operations pagination checks passed.");
