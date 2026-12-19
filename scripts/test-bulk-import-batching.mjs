import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const start = source.indexOf("function yesbossChunkBookings(");
const end = source.indexOf("async function importBulkBookings()", start);
assert.notEqual(start, -1, "Large booking batch helper must exist.");
assert.ok(end > start, "Batch helper boundary must exist.");
const chunkBookings = new Function(source.slice(start, end) + "; return yesbossChunkBookings;")();

assert.deepEqual(chunkBookings([]), []);
assert.deepEqual(chunkBookings(Array.from({length: 1}, (_, i) => i)).map(x => x.length), [1]);
assert.deepEqual(chunkBookings(Array.from({length: 100}, (_, i) => i)).map(x => x.length), [100]);
assert.deepEqual(chunkBookings(Array.from({length: 101}, (_, i) => i)).map(x => x.length), [100, 1]);
assert.deepEqual(chunkBookings(Array.from({length: 250}, (_, i) => i)).map(x => x.length), [100, 100, 50]);
assert.deepEqual(chunkBookings(Array.from({length: 1000}, (_, i) => i)).map(x => x.length), [100,100,100,100,100,100,100,100,100,100]);
assert.deepEqual(chunkBookings(Array.from({length: 10001}, (_, i) => i)).map(x => x.length).slice(-1), [1]);
assert.throws(() => chunkBookings("not-an-array"), /array/i);
assert.throws(() => chunkBookings([], 0), /between 1 and 100/i);
assert.throws(() => chunkBookings([], 101), /between 1 and 100/i);

const importStart = source.indexOf("async function importBulkBookings()");
const importEnd = source.indexOf("function yesbossValidCalendarDate(", importStart);
assert.ok(importEnd > importStart, "Bulk import function boundary must exist.");
const importer = source.slice(importStart, importEnd);
assert.match(importer, /yesbossChunkBookings\(payload, 100\)/, "Imports must be sent in server-safe batches.");
assert.match(importer, /for \(let index = 0; index < batches.length; index\+\+\)/, "Batches must be processed sequentially to preserve dispatch fairness.");
assert.match(importer, /Batch .* failed after .* booking/, "A partial failure must report the completed count.");
assert.match(importer, /duplicate protection will skip bookings already created/, "Retry guidance must explain duplicate-safe recovery.");

console.log("YESBOSS large bulk import batching checks passed.");
