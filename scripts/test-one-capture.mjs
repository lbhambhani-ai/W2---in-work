#!/usr/bin/env node
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";

const url = process.argv[2] || "http://127.0.0.1:5173/?step=5&fullcapture=1";
const outDir = resolve(process.cwd(), "exports", "workflow-screens");
await mkdir(outDir, { recursive: true });
const outFile = join(outDir, "_test-fullpage.png");

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 720, height: 900 },
  deviceScaleFactor: 1
});
const cdp = await page.context().newCDPSession(page);
await cdp.send("Network.enable");
await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
await cdp.send("Network.clearBrowserCache");

await page.goto(url, { waitUntil: "networkidle", timeout: 30000 });
await page.reload({ waitUntil: "networkidle", timeout: 30000 });
await page.waitForSelector(".app-phone", { state: "visible", timeout: 15000 });
await page.evaluate(() => document.fonts && document.fonts.ready);
await page.waitForTimeout(500);

const sizes = await page.evaluate(() => {
  const phone = document.querySelector(".app-phone");
  const rect = phone?.getBoundingClientRect();
  const inner = phone?.scrollWidth;
  return {
    viewport: { w: innerWidth, h: innerHeight },
    phone: rect ? { w: rect.width, h: rect.height, x: rect.x, y: rect.y } : null,
    phoneScrollWidth: inner,
    bodyScrollHeight: document.documentElement.scrollHeight,
    bodyScrollWidth: document.documentElement.scrollWidth
  };
});
console.log("sizes:", JSON.stringify(sizes, null, 2));

await page.screenshot({ path: outFile, fullPage: true });
console.log("wrote", outFile);
await browser.close();
