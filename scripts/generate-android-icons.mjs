import { mkdir, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import sharp from "sharp";

const root = process.cwd();
const res = resolve(root, "android/app/src/main/res");
const densities = [
  ["mdpi", 48],
  ["hdpi", 72],
  ["xhdpi", 96],
  ["xxhdpi", 144],
  ["xxxhdpi", 192]
];
const fullIcon = await sharp(resolve(root, "public/yesboss-icon.svg")).resize(512, 512).png().toBuffer();
const foreground = await sharp(resolve(root, "public/yesboss-foreground.svg")).resize(512, 512).png().toBuffer();

for (const [density, size] of densities) {
  const dir = resolve(res, `mipmap-${density}`);
  await rm(dir + "-v4", { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  await sharp(fullIcon).resize(size, size).png().toFile(resolve(dir, "ic_launcher.png"));
  await sharp(fullIcon).resize(size, size).png().toFile(resolve(dir, "ic_launcher_round.png"));
  await sharp(foreground).resize(size, size).png().toFile(resolve(dir, "ic_launcher_foreground.png"));
}
const adaptive = resolve(res, "mipmap-anydpi-v26");
await mkdir(adaptive, { recursive: true });
await writeFile(resolve(adaptive, "ic_launcher.xml"), `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
  <background android:drawable="@color/yesboss_launcher_background" />
  <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>`);
await writeFile(resolve(adaptive, "ic_launcher_round.xml"), `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
  <background android:drawable="@color/yesboss_launcher_background" />
  <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>`);
const values = resolve(res, "values");
await mkdir(values, { recursive: true });
const colorsPath = resolve(values, "yesboss_launcher_colors.xml");
await writeFile(colorsPath, `<?xml version="1.0" encoding="utf-8"?>
<resources><color name="yesboss_launcher_background">#071522</color></resources>`);
console.log("Generated YESBOSS launcher icons for all Android densities.");
