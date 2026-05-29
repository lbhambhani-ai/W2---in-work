#!/usr/bin/env node
// Capture a single workflow screen locally (no Figma push).
// Usage: node scripts/capture-single-screen.mjs <match-key> <step-url>

import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";

const matchKey = process.argv[2] || "03-w2-onboarding-prompt";
const appPath = process.argv[3] || "/?step=3&fullcapture=1";
const appBaseUrl = process.env.CAPTURE_BASE_URL || "http://127.0.0.1:5173";
const screensDir = resolve(process.cwd(), "exports", "workflow-screens");

await mkdir(screensDir, { recursive: true });
console.log(`Capturing ${matchKey} from ${appBaseUrl}${appPath}`);

const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 2600 },
    deviceScaleFactor: 2
  });
  await page.goto(`${appBaseUrl}${appPath}`, { waitUntil: "networkidle", timeout: 30000 });
  await page.waitForSelector(".app-phone", { state: "visible", timeout: 15000 });
  const outPath = join(screensDir, `${matchKey}.png`);
  await page.locator(".app-phone").screenshot({ path: outPath });
  console.log(`Saved: ${outPath}`);
} finally {
  await browser.close();
}
