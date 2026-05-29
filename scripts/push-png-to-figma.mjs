#!/usr/bin/env node
// Push an already-captured PNG into a matching Figma frame's image fill.
// Usage: node scripts/push-png-to-figma.mjs <match-key>

import { chromium } from "playwright";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";

const matchKey = process.argv[2];
if (!matchKey) {
  console.error("Usage: node scripts/push-png-to-figma.mjs <match-key>");
  process.exit(1);
}

const screensDir = resolve(process.cwd(), "exports", "workflow-screens");
const profileDir = resolve(process.cwd(), "exports", "figma-playwright-profile");
const figmaUrl = "https://www.figma.com/design/7PiD81xNdC4qxcTLUrl7hf/Lakshya-Bhambhani-s-team-library?node-id=3317-2&p=f&t=BqbQk4gCmgZcp7Eb-0";

const pngPath = join(screensDir, `${matchKey}.png`);
console.log(`Reading ${pngPath}`);
const pngBytes = await readFile(pngPath);
const base64 = pngBytes.toString("base64");

const browser = await chromium.launchPersistentContext(profileDir, {
  headless: false,
  viewport: { width: 1440, height: 1000 },
  deviceScaleFactor: 1
});
const page = browser.pages()[0] || await browser.newPage();

try {
  console.log("Opening Figma...");
  await page.goto(figmaUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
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

  const result = await figmaFrame.evaluate(async ({ b64, key }) => {
    const log = [];
    try {
      const binary = atob(b64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const img = figma.createImage(bytes);
      log.push("Created image hash " + img.hash);

      const matches = [];
      function walk(node) {
        if (!node) return;
        const name = (node.name || "").toLowerCase().replace(/\s+/g, "-");
        if (name.includes(key) && ("fills" in node)) matches.push(node);
        if ("children" in node) for (const child of node.children) walk(child);
      }
      for (const child of figma.currentPage.children) walk(child);

      for (const node of matches) {
        try {
          node.fills = [{ type: "IMAGE", scaleMode: "FILL", imageHash: img.hash }];
          log.push("Replaced fill on: " + node.name);
        } catch (e) {
          log.push("Fill failed on " + node.name + ": " + e.message);
        }
      }
      try { figma.notify("Updated " + matches.length + " frame(s)"); } catch {}
      return { ok: true, log, replaced: matches.length };
    } catch (e) {
      return { ok: false, log, error: e.message };
    }
  }, { b64: base64, key: matchKey });

  console.log("Result:", JSON.stringify(result, null, 2));
  await page.waitForTimeout(6000);
} finally {
  await browser.close();
}
