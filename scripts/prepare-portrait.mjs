import { readFile, writeFile, rm } from "node:fs/promises";
import sharp from "sharp";

const { NEXT_PUBLIC_FIREBASE_PROJECT_ID: project, NEXT_PUBLIC_FIREBASE_DATABASE_ID: database,
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: bucket } = process.env;

const variants = [384, 640, 960].map((width) => ({
  width, suffix: width === 960 ? "" : `-${width}`,
}));

async function optimize(bytes, name) {
  for (const { width, suffix } of variants) {
    await writePortrait(bytes, name + suffix, width);
  }
}

async function writePortrait(bytes, name, width) {
  const result = await sharp(bytes, { limitInputPixels: 40000000 })
    .rotate().resize({ width, withoutEnlargement: true }).webp({ quality: 84 })
    .toFile(`public/${name}.webp`);
  console.log(`${name}: ${bytes.length} → ${result.size} bytes`);
}

await optimize(await readFile("public/seoz.jpg"), "portrait-seed");
for (const { suffix } of variants) {
  await rm(`public/portrait-live${suffix}.webp`, { force: true });
}
let avatar = "";
if (project && database && bucket) {
  try {
    const root = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(project)}/databases/${encodeURIComponent(database)}`;
    const options = { signal: AbortSignal.timeout(10000), redirect: "error" };
    const profile = await fetch(`${root}/documents/profile/main?mask.fieldPaths=avatarUrl`, options);
    const src = (await profile.json()).fields?.avatarUrl?.stringValue;
    if (src && src !== "/seoz.jpg") {
      const url = new URL(src);
      // Only read the configured site's public, immutable-by-name Firebase uploads.
      if (url.origin !== "https://firebasestorage.googleapis.com" ||
          !decodeURIComponent(url.pathname).startsWith(`/v0/b/${bucket}/o/portfolio/`)) throw new Error();
      const image = await fetch(url, options);
      const size = Number(image.headers.get("content-length"));
      if (!image.ok || !size || size > 5 * 1024 * 1024 || !/^image\/(jpeg|png|webp|gif)$/.test(image.headers.get("content-type") ?? "")) throw new Error();
      await optimize(Buffer.from(await image.arrayBuffer()), "portrait-live");
      avatar = url.origin + url.pathname;
    }
  } catch {
    console.warn("Portrait optimization unavailable. Using the live URL once Firestore loads.");
  }
}
await writeFile(".portrait.json", JSON.stringify({ avatar }));
