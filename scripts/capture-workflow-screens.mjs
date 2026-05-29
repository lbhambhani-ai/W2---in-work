#!/usr/bin/env node
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";

const baseUrl = process.env.CAPTURE_BASE_URL || "http://127.0.0.1:5173";
const outputDir = join(process.cwd(), "exports", "workflow-screens");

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

await mkdir(outputDir, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1200, height: 2600 },
  deviceScaleFactor: 1
});

try {
  for (const [name, path] of screens) {
    const url = `${baseUrl}${path}`;
    await page.goto(url, { waitUntil: "networkidle" });
    await page.waitForSelector(".app-phone", { state: "visible", timeout: 15000 });
    await page.locator(".app-phone").screenshot({
      path: join(outputDir, `${name}.png`)
    });
    console.log(`captured ${name}`);
  }
} finally {
  await browser.close();
}
