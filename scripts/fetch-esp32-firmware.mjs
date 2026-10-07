// Downloads the FULL-ESP32-*.bin of the latest thymio3-firmware-esp32 release
// into public/firmware/ and points the "esp32" entry of manifest.json to it.
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const REPO = "Mobsya/thymio3-firmware-esp32";
const FIRMWARE_DIR = join(import.meta.dirname, "..", "public", "firmware");
const MANIFEST = join(FIRMWARE_DIR, "manifest.json");
const ASSET_PATTERN = /^FULL-ESP32-.*\.bin$/i;

async function main() {
  const headers = { Accept: "application/vnd.github+json" };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers });
  if (!res.ok) {
    throw new Error(`GitHub API ${res.status} ${res.statusText}`);
  }
  const release = await res.json();
  const asset = release.assets.find((a) => ASSET_PATTERN.test(a.name));
  if (!asset) {
    throw new Error(`No FULL-ESP32-*.bin asset in release ${release.tag_name}`);
  }

  const target = join(FIRMWARE_DIR, asset.name);
  if (existsSync(target)) {
    console.log(`[esp32] ${asset.name} (${release.tag_name}) already present`);
  } else {
    console.log(`[esp32] Downloading ${asset.name} (${release.tag_name})…`);
    const bin = await fetch(asset.browser_download_url);
    if (!bin.ok) {
      throw new Error(`Download failed (${bin.status} ${bin.statusText})`);
    }
    await writeFile(target, Buffer.from(await bin.arrayBuffer()));
  }

  const manifest = JSON.parse(await readFile(MANIFEST, "utf8"));
  manifest.esp32 = [{ name: asset.name, url: `./firmware/${asset.name}` }];
  await writeFile(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);
}

main().catch((err) => {
  console.error(`[esp32] Cannot fetch latest firmware: ${err.message}`);
  // Fail CI builds so a stale firmware is never deployed; keep local dev usable offline.
  if (process.env.CI) {
    process.exit(1);
  }
  console.error("[esp32] Keeping the current manifest.json");
});
