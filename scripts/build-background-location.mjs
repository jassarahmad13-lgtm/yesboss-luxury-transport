import { build } from "esbuild";

await build({
  entryPoints: ["src/background-location.js"],
  bundle: true,
  format: "iife",
  platform: "browser",
  target: ["es2020"],
  outfile: "public/background-location.bundle.js",
  minify: true,
});
