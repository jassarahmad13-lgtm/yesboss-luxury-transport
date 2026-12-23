import { build } from "esbuild";

await build({
  entryPoints: ["src/push-notifications.js"],
  bundle: true,
  format: "iife",
  globalName: "YesbossPush",
  platform: "browser",
  target: ["es2020"],
  outfile: "public/push-notifications.bundle.js",
  minify: true,
});
