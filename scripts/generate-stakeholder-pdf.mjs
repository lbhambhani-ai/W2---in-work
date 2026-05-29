#!/usr/bin/env node
/**
 * Generates docs/ONBOARDING_VERIFICATION_DECISION_TREE.pdf from stakeholder HTML.
 * Run: node scripts/generate-stakeholder-pdf.mjs
 */
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const htmlPath = join(root, "docs/stakeholder-decision-tree.html");
const pdfPath = join(root, "docs/ONBOARDING_VERIFICATION_DECISION_TREE.pdf");
const htmlUrl = `file://${htmlPath}`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto(htmlUrl, { waitUntil: "networkidle" });
  await page.pdf({
    path: pdfPath,
    format: "A4",
    printBackground: true,
    margin: { top: "16mm", right: "14mm", bottom: "16mm", left: "14mm" }
  });
  console.log(`PDF written to ${pdfPath}`);
} finally {
  await browser.close();
}
