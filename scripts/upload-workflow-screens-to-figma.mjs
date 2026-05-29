#!/usr/bin/env node
import { chromium } from "playwright";
import { readdir } from "node:fs/promises";
import { join, resolve } from "node:path";

const FIGMA_URL =
  process.env.FIGMA_URL ||
  "https://www.figma.com/design/7PiD81xNdC4qxcTLUrl7hf/Lakshya-Bhambhani-s-team-library?node-id=3317-2&p=f&t=BqbQk4gCmgZcp7Eb-0";

const screensDir = resolve(process.cwd(), "exports", "workflow-screens");
const profileDir = resolve(process.cwd(), "exports", "figma-playwright-profile");

const explicitFiles = process.env.FIGMA_UPLOAD_FILES
  ? process.env.FIGMA_UPLOAD_FILES.split(",").map((file) => resolve(process.cwd(), file.trim())).filter(Boolean)
  : null;

const files = explicitFiles ?? (await readdir(screensDir))
  .filter((file) => file.endsWith(".png"))
  .sort()
  .map((file) => join(screensDir, file));

if (files.length === 0) {
  throw new Error(`No PNG screenshots found in ${screensDir}`);
}

const browser = await chromium.launchPersistentContext(profileDir, {
  headless: false,
  viewport: { width: 1440, height: 1000 },
  deviceScaleFactor: 1
});

const page = browser.pages()[0] || await browser.newPage();

try {
  console.log(`Opening Figma: ${FIGMA_URL}`);
  await page.goto(FIGMA_URL, { waitUntil: "domcontentloaded", timeout: 60000 });

  console.log("If Figma asks you to sign in, complete sign-in in the opened browser.");
  console.log("Waiting for the Figma editor canvas...");

  await page.waitForFunction(
    () => {
      const text = document.body?.innerText || "";
      const hasCanvas = Boolean(document.querySelector("canvas"));
      const looksLoggedOut = /log in|sign in|continue with google/i.test(text);
      return hasCanvas && !looksLoggedOut;
    },
    undefined,
    { timeout: 180000 }
  );

  await page.waitForTimeout(5000);

  const client = await page.context().newCDPSession(page);
  const viewport = page.viewportSize() || { width: 1440, height: 1000 };
  const x = Math.round(viewport.width / 2);
  const y = Math.round(viewport.height / 2);

  console.log(`Dropping ${files.length} screenshots onto the Figma canvas...`);
  await client.send("Input.dispatchDragEvent", {
    type: "dragEnter",
    x,
    y,
    data: {
      items: [],
      files,
      dragOperationsMask: 1
    }
  });
  await client.send("Input.dispatchDragEvent", {
    type: "dragOver",
    x,
    y,
    data: {
      items: [],
      files,
      dragOperationsMask: 1
    }
  });
  await client.send("Input.dispatchDragEvent", {
    type: "drop",
    x,
    y,
    data: {
      items: [],
      files,
      dragOperationsMask: 1
    }
  });

  console.log("Drop event sent. Waiting for Figma to process the images...");
  await page.waitForTimeout(30000);
  console.log("Done. Please check the Figma page and save/arrange if needed.");
} finally {
  await browser.close();
}
