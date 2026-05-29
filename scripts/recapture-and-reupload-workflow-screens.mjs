#!/usr/bin/env node
import { chromium } from "playwright";
import { mkdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { resizedHeightForImageAspect } from "./figma-image-sizing.mjs";

const appBaseUrl = process.env.CAPTURE_BASE_URL || "http://127.0.0.1:5173";
const figmaUrl =
  process.env.FIGMA_URL ||
  "https://www.figma.com/design/7PiD81xNdC4qxcTLUrl7hf/Lakshya-Bhambhani-s-team-library?node-id=3507-2&t=gB1NxADedsIqUiUE-0";
const screensDir = resolve(process.cwd(), "exports", "workflow-screens");
const profileDir = resolve(process.cwd(), "exports", "figma-playwright-profile");

const screens = [
  ["00-profile-photo", "/?step=0&fullcapture=1"],
  ["01-selfie-camera", "/?step=1&fullcapture=1"],
  ["02-dob-profile-info", "/?step=2&fullcapture=1"],
  ["03-w2-onboarding-prompt", "/?step=3&fullcapture=1"],
  ["04-w2-intro", "/?step=4&fullcapture=1"],
  ["05-identity-consent", "/?step=5&fullcapture=1"],
  ["06-government-id-upload-empty", "/?step=6&fullcapture=1"],
  ["06a-government-id-pass", "/?step=6&simid=pass&fullcapture=1"],
  ["06b-government-id-wrong-document", "/?step=6&simid=wrong_doc&fullcapture=1"],
  ["06c-government-id-image-quality-fail", "/?step=6&simid=quality_fail&fullcapture=1"],
  ["06d-government-id-name-mismatch", "/?step=6&simid=name_mismatch&fullcapture=1"],
  ["06e-government-id-dob-mismatch", "/?step=6&simid=dob_mismatch&fullcapture=1"],
  ["06f-government-id-expired", "/?step=6&simid=expired&fullcapture=1"],
  ["07-w2-profile-form", "/?step=7&fullcapture=1"],
  ["08-i9-simulation-intro", "/?step=8&fullcapture=1"],
  ["09a-workbright-personal-info", "/?step=9&wbstep=0&fullcapture=1"],
  ["09b-i9-citizenship-us-citizen", "/?step=9&wbstep=1&citizenship=us_citizen&fullcapture=1"],
  ["09c-i9-citizenship-noncitizen-national", "/?step=9&wbstep=1&citizenship=noncitizen_national&fullcapture=1"],
  ["09d-i9-citizenship-lawful-permanent-resident", "/?step=9&wbstep=1&citizenship=lawful_permanent_resident&fullcapture=1"],
  ["09e-i9-citizenship-authorized-to-work", "/?step=9&wbstep=1&citizenship=noncitizen_authorized&fullcapture=1"],
  ["09f-i9-document-selection-us-passport", "/?step=9&wbstep=2&citizenship=us_citizen&docpath=list_a&doca=us_passport&fullcapture=1"],
  ["09g-i9-document-selection-green-card", "/?step=9&wbstep=2&citizenship=lawful_permanent_resident&docpath=list_a&doca=permanent_resident_card&fullcapture=1"],
  ["09h-i9-document-selection-ead", "/?step=9&wbstep=2&citizenship=noncitizen_authorized&docpath=list_a&doca=employment_authorization_document&fullcapture=1"],
  ["09i-i9-upload-pass", "/?step=9&wbstep=3&citizenship=us_citizen&docpath=list_a&doca=us_passport&simi9=pass&fullcapture=1"],
  ["09j-i9-upload-wrong-document", "/?step=9&wbstep=3&citizenship=us_citizen&docpath=list_a&doca=us_passport&simi9=wrong_doc&fullcapture=1"],
  ["09k-i9-upload-image-quality-fail", "/?step=9&wbstep=3&citizenship=us_citizen&docpath=list_a&doca=us_passport&simi9=quality_fail&fullcapture=1"],
  ["09l-i9-upload-expired", "/?step=9&wbstep=3&citizenship=us_citizen&docpath=list_a&doca=us_passport&simi9=expired&fullcapture=1"],
  ["09m-workbright-review-sign", "/?step=9&wbstep=4&citizenship=us_citizen&docpath=list_a&doca=us_passport&simi9=pass&fullcapture=1"],
  ["09n-workbright-pre-app-reminders", "/?step=9&wbstep=5&fullcapture=1"],
  ["09o-workbright-feedback", "/?step=9&wbstep=6&fullcapture=1"]
];

const addCacheBust = (path) => {
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}__hardRefresh=${Date.now()}`;
};

await mkdir(screensDir, { recursive: true });

console.log("Hard-refresh recapturing workflow screenshots...");
{
  const browser = await chromium.launch();
  // Mobile-width viewport so .app-phone fills the screenshot edge-to-edge with
  // no extra background padding; full-capture CSS removes height clipping.
  const page = await browser.newPage({
    viewport: { width: 375, height: 900 },
    deviceScaleFactor: 2
  });
  const client = await page.context().newCDPSession(page);
  await client.send("Network.enable");
  await client.send("Network.setCacheDisabled", { cacheDisabled: true });
  await client.send("Network.clearBrowserCache");

  try {
    for (const [name, path] of screens) {
      const url = `${appBaseUrl}${addCacheBust(path)}`;
      await page.goto(url, { waitUntil: "networkidle", timeout: 30000 });
      await page.reload({ waitUntil: "networkidle", timeout: 30000 });
      await page.waitForSelector(".app-phone", { state: "visible", timeout: 15000 });
      await page.evaluate(() => document.fonts && document.fonts.ready);
      await page.waitForTimeout(300);

      // Capture only the .app-phone element bounds — in full-capture mode this
      // expands to fit all content, so we get exact content area with no empty
      // padding above/below and no extra background.
      const phone = page.locator(".app-phone").first();
      await phone.scrollIntoViewIfNeeded();
      await phone.screenshot({
        path: join(screensDir, `${name}.png`),
        omitBackground: false
      });
      console.log(`captured ${name}`);
    }
  } finally {
    await browser.close();
  }
}

console.log("Reading PNGs for Figma replacement...");
const payload = [];
for (const [name] of screens) {
  const bytes = await readFile(join(screensDir, `${name}.png`));
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  payload.push({
    key: name,
    b64: bytes.toString("base64"),
    width,
    height,
    previewHeightAt375: resizedHeightForImageAspect({ nodeWidth: 375, imageWidth: width, imageHeight: height })
  });
}

console.log("Opening Figma and hard refreshing target file...");
const figmaBrowser = await chromium.launchPersistentContext(profileDir, {
  headless: false,
  viewport: { width: 1440, height: 1000 },
  deviceScaleFactor: 1
});
const figmaPage = figmaBrowser.pages()[0] || await figmaBrowser.newPage();

try {
  const client = await figmaPage.context().newCDPSession(figmaPage);
  await client.send("Network.enable");
  await client.send("Network.clearBrowserCache");
  await client.send("Network.setCacheDisabled", { cacheDisabled: true });

  await figmaPage.goto(figmaUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
  await figmaPage.reload({ waitUntil: "domcontentloaded", timeout: 60000 });
  await figmaPage.waitForFunction(
    () => Boolean(document.querySelector("canvas")) &&
      !/log in|sign in|continue with google/i.test(document.body?.innerText || ""),
    undefined,
    { timeout: 180000 }
  );
  await figmaPage.waitForTimeout(8000);

  let figmaFrame = null;
  for (const frame of figmaPage.frames()) {
    try {
      if (await frame.evaluate(() => typeof figma !== "undefined")) {
        figmaFrame = frame;
        break;
      }
    } catch {}
  }
  if (!figmaFrame) throw new Error("Could not find figma plugin API frame");

  const result = await figmaFrame.evaluate(async ({ images }) => {
    const output = [];
    function walk(node, key, matches) {
      if (!node) return;
      const name = (node.name || "").toLowerCase().replace(/\s+/g, "-");
      if (name.includes(key) && ("fills" in node)) matches.push(node);
      if ("children" in node) for (const child of node.children) walk(child, key, matches);
    }

    for (const image of images) {
      try {
        const binary = atob(image.b64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        const figmaImage = figma.createImage(bytes);
        const matches = [];
        for (const child of figma.currentPage.children) walk(child, image.key, matches);
        const resizedDims = [];
        for (const node of matches) {
          // Detach from any parent auto-layout sizing so resize actually applies.
          try { if ("layoutSizingHorizontal" in node) node.layoutSizingHorizontal = "FIXED"; } catch {}
          try { if ("layoutSizingVertical" in node) node.layoutSizingVertical = "FIXED"; } catch {}
          try { if ("layoutGrow" in node) node.layoutGrow = 0; } catch {}
          try { if ("layoutAlign" in node) node.layoutAlign = "INHERIT"; } catch {}
          const originalWidth = node.width;
          const nextHeight = originalWidth * (image.height / image.width);
          if (typeof node.resizeWithoutConstraints === "function") {
            node.resizeWithoutConstraints(originalWidth, nextHeight);
          } else {
            node.resize(originalWidth, nextHeight);
          }
          // FIT guarantees the whole screenshot is visible inside the Figma
          // node even if the parent's auto-layout constrains the final size.
          node.fills = [{ type: "IMAGE", scaleMode: "FIT", imageHash: figmaImage.hash }];
          resizedDims.push(`${Math.round(node.width)}x${Math.round(node.height)}`);
        }
        output.push({
          key: image.key,
          replaced: matches.length,
          imageSize: `${image.width}x${image.height}`,
          nodeSizes: resizedDims.join(",")
        });
      } catch (error) {
        output.push({ key: image.key, replaced: 0, error: error.message });
      }
    }
    try {
      const total = output.reduce((sum, item) => sum + item.replaced, 0);
      figma.notify(`Reuploaded ${total} refreshed screenshot frame(s)`);
    } catch {}
    return output;
  }, { images: payload });

  console.log("Figma replacement result:");
  for (const item of result) {
    if (item.error) {
      console.log(`${item.key}: ERROR ${item.error}`);
    } else {
      console.log(`${item.key}: replaced=${item.replaced} png=${item.imageSize} node=${item.nodeSizes}`);
    }
  }
  await figmaPage.waitForTimeout(8000);
} finally {
  await figmaBrowser.close();
}
