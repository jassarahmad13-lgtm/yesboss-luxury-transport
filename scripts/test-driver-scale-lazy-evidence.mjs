import fs from "node:fs";
import assert from "node:assert/strict";

const source = fs.readFileSync("app.js", "utf8");
const published = fs.readFileSync("public/app.js", "utf8");

assert.equal(source, published, "Root and public app.js must remain byte-for-byte identical.");
assert.match(source, /const loadAllAssignedBookings = async \(\) =>/);
assert.match(source, /\.range\(offset, offset \+ pageSize - 1\)/);
assert.match(source, /\.order\("id", \{ ascending: true \}\)/);
assert.match(source, /const maxRows = 10000/);
assert.match(source, /\.range\(maxRows, maxRows\)/);
assert.match(source, /data-lazy-kind="activity"/);
assert.match(source, /data-lazy-kind="photos"/);
assert.match(source, /panel\.addEventListener\("toggle"/);
assert.match(source, /panel\.dataset\.loaded === "true"/);
assert.doesNotMatch(source, /await Promise\.all\(data\.flatMap\(booking => \[/);

assert.match(source, /panel\\.dataset\\.loaded = "false"/);\nassert.match(source, /Close and reopen this panel to retry/);\nassert.match(source, /return false;/);\nassert.match(source, /return true;/);\n\nconsole.log("YESBOSS driver scale/lazy-evidence contract passed.");
