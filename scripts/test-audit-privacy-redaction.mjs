import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const root = readFileSync(new URL("../audit.js", import.meta.url), "utf8");
const published = readFileSync(new URL("../public/audit.js", import.meta.url), "utf8");
assert.equal(root, published, "Root and public audit modules must remain identical.");
assert.match(root, /JSON\.parse\(value\)/, "Serialized JSON audit payloads must be parsed before rendering.");
assert.match(root, /redactAuditObject\(parsed\)/, "Parsed audit objects must pass through the sensitive-field redactor.");
assert.match(root, /password\|secret\|token\|api\.\?key\|authorization\|device\.\?id/, "Sensitive credentials and device identifiers must be redacted.");
assert.match(root, /phone\|mobile\|guest_phone/, "Phone fields must be masked.");
assert.match(root, /email/, "Email fields must be masked.");
console.log("YESBOSS audit privacy redaction contract passed.");
