#!/usr/bin/env node
import { chromium } from "playwright";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const FIGMA_URL =
  "https://www.figma.com/design/7PiD81xNdC4qxcTLUrl7hf/Lakshya-Bhambhani-s-team-library?node-id=3317-2&p=f&t=BqbQk4gCmgZcp7Eb-0";

const profileDir = resolve(process.cwd(), "exports", "figma-playwright-profile");
const pluginCodePath = resolve(process.cwd(), "scripts", "figma-plugin-add-labels.js");
const pluginCode = await readFile(pluginCodePath, "utf-8");

const browser = await chromium.launchPersistentContext(profileDir, {
  headless: false,
  viewport: { width: 1440, height: 1000 },
  deviceScaleFactor: 1
});

const page = browser.pages()[0] || await browser.newPage();

try {
  console.log("Opening Figma file...");
  await page.goto(FIGMA_URL, { waitUntil: "domcontentloaded", timeout: 60000 });

  console.log("Waiting for Figma editor canvas...");
  await page.waitForFunction(
    () => Boolean(document.querySelector("canvas")) &&
         !/log in|sign in|continue with google/i.test(document.body?.innerText || ""),
    undefined,
    { timeout: 180000 }
  );
  await page.waitForTimeout(8000);
  console.log("Canvas loaded. Locating figma plugin API frame...");

  // The first frame contains the figma global based on previous discovery
  const frames = page.frames();
  let figmaFrame = null;
  for (const frame of frames) {
    try {
      const hasFigma = await frame.evaluate(() => typeof figma !== "undefined");
      if (hasFigma) {
        figmaFrame = frame;
        break;
      }
    } catch {}
  }

  if (!figmaFrame) {
    throw new Error("Could not find a frame with the figma plugin API");
  }

  console.log("Running plugin code via the figma API frame...");
  await figmaFrame.evaluate(pluginCode);
  console.log("Plugin executed. Waiting for Figma to render...");
  await page.waitForTimeout(15000);
  console.log("Done. Check Figma — the board should be polished now.");
} finally {
  await browser.close();
}
