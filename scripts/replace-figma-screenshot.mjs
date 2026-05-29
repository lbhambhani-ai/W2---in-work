#!/usr/bin/env node
// Recapture a single workflow screen and replace its image inside the
// existing Figma frame (so we don't create duplicates).
//
// Usage:
//   node scripts/replace-figma-screenshot.mjs <match-key> <step-url>
// Example:
//   node scripts/replace-figma-screenshot.mjs 03-w2-onboarding-prompt "/?step=3&fullcapture=1"

import { chromium } from "playwright";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

const matchKey = process.argv[2] || "03-w2-onboarding-prompt";
const appPath = process.argv[3] || "/?step=3&fullcapture=1";

const appBaseUrl = process.env.CAPTURE_BASE_URL || "http://127.0.0.1:5173";
const screensDir = resolve(process.cwd(), "exports", "workflow-screens");
const profileDir = resolve(process.cwd(), "exports", "figma-playwright-profile");
const figmaUrl = "https://www.figma.com/design/7PiD81xNdC4qxcTLUrl7hf/Lakshya-Bhambhani-s-team-library?node-id=3317-2&p=f&t=BqbQk4gCmgZcp7Eb-0";

await mkdir(screensDir, { recursive: true });

// ── 1. Re-capture the screen via a fresh Chromium ──────────────────────────────
console.log(`Re-capturing ${matchKey} from ${appBaseUrl}${appPath}`);
{
  const captureBrowser = await chromium.launch();
  try {
    const page = await captureBrowser.newPage({
      viewport: { width: 1200, height: 2600 },
      deviceScaleFactor: 2
    });
    await page.goto(`${appBaseUrl}${appPath}`, { waitUntil: "networkidle", timeout: 30000 });
    await page.waitForSelector(".app-phone", { state: "visible", timeout: 15000 });
    await page.locator(".app-phone").screenshot({
      path: join(screensDir, `${matchKey}.png`)
    });
    console.log(`Saved exports/workflow-screens/${matchKey}.png`);
  } finally {
    await captureBrowser.close();
  }
}

// ── 2. Open Figma and replace the matching node's image fill ──────────────────
const pngBytes = await readFile(join(screensDir, `${matchKey}.png`));
const base64 = pngBytes.toString("base64");

const figmaBrowser = await chromium.launchPersistentContext(profileDir, {
  headless: false,
  viewport: { width: 1440, height: 1000 },
  deviceScaleFactor: 1
});

const page = figmaBrowser.pages()[0] || await figmaBrowser.newPage();

try {
  console.log("Opening Figma...");
  await page.goto(figmaUrl, { waitUntil: "domcontentloaded", timeout: 60000 });

  console.log("Waiting for Figma editor canvas...");
  await page.waitForFunction(
    () => Boolean(document.querySelector("canvas")) &&
         !/log in|sign in|continue with google/i.test(document.body?.innerText || ""),
    undefined,
    { timeout: 180000 }
  );
  await page.waitForTimeout(6000);

  const frames = page.frames();
  let figmaFrame = null;
  for (const frame of frames) {
    try {
      const hasFigma = await frame.evaluate(() => typeof figma !== "undefined");
      if (hasFigma) { figmaFrame = frame; break; }
    } catch {}
  }
  if (!figmaFrame) throw new Error("Could not find figma plugin API frame");

  console.log(`Replacing image fill for any node whose name includes "${matchKey}"...`);

  const result = await figmaFrame.evaluate(async ({ b64, key }) => {
    const log = [];
    try {
      const binary = atob(b64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

      const img = figma.createImage(bytes);
      log.push("Created image with hash " + img.hash);

      const matches = [];
      function walk(node) {
        if (!node) return;
        const name = (node.name || "").toLowerCase().replace(/\s+/g, "-");
        if (name.includes(key) && ("fills" in node)) {
          matches.push(node);
        }
        if ("children" in node) {
          for (const child of node.children) walk(child);
        }
      }
      for (const child of figma.currentPage.children) walk(child);
      log.push("Found " + matches.length + " matching node(s)");

      for (const node of matches) {
        try {
          node.fills = [{ type: "IMAGE", scaleMode: "FILL", imageHash: img.hash }];
          log.push("Replaced fill on: " + node.name);
        } catch (e) {
          log.push("Failed to replace fill on " + node.name + ": " + e.message);
        }
      }
      try { figma.notify("✅ Replaced " + matches.length + " image fill(s) for " + key); } catch {}
      return { ok: true, log, replaced: matches.length };
    } catch (e) {
      return { ok: false, log, error: e.message };
    }
  }, { b64: base64, key: matchKey });

  console.log("Result:", JSON.stringify(result, null, 2));
  await page.waitForTimeout(8000);
  console.log("Done.");
} finally {
  await figmaBrowser.close();
}
