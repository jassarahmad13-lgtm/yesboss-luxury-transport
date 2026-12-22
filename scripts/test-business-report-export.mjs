import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const served = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const root = readFileSync(new URL("../app.js", import.meta.url), "utf8");
assert.equal(root, served, "Root and served app sources must remain identical.");

assert.match(served, /let yesbossReportLoadedRange = null;/,
  "Report export must track the exact range that was loaded.");
const loaderStart = served.indexOf("async function loadBusinessReports()");
const exportStart = served.indexOf("function exportBusinessReports()", loaderStart);
assert.ok(loaderStart >= 0 && exportStart > loaderStart, "Report loader and exporter must exist.");
const loader = served.slice(loaderStart, exportStart);
assert.match(loader, /yesbossReportLoadedRange = null;[\s\S]*?yesbossReportBookings = \[\];[\s\S]*?Generating report/,
  "A new report request must invalidate previously loaded report data before fetching.");
assert.match(loader, /yesbossReportLoadedRange = \{ start, end \};/,
  "The exact range must be recorded only after the report query succeeds.");
const exporter = served.slice(exportStart, served.indexOf("\nlet yesbossFinanceExpenses", exportStart));
assert.match(exporter, /yesbossReportLoadedRange\.start !== start \|\| yesbossReportLoadedRange\.end !== end/,
  "CSV export must reject data loaded for a different date range.");
assert.match(exporter, /Generate the report for this exact date range before exporting/,
  "The user must be told to regenerate a stale report before exporting.");
console.log("YESBOSS business report CSV freshness checks passed.");
