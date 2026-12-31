import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const root = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const served = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../style.css", import.meta.url), "utf8");
const servedCss = readFileSync(new URL("../public/style.css", import.meta.url), "utf8");

assert.equal(root, served, "Root and served app sources must stay synchronized");
assert.equal(css, servedCss, "Root and served styles must stay synchronized");
assert.match(root, /function installPasswordVisibilityToggles\(root = document\)/);
assert.match(root, /input\.type = reveal \? "text" : "password"/);
assert.match(root, /installPasswordVisibilityToggles\(document\);/);
assert.match(css, /\.yb-password-field/);
assert.match(css, /\.yb-password-toggle/);

console.log("YESBOSS login, customer signup and password reset visibility controls are present and mirrored.");
