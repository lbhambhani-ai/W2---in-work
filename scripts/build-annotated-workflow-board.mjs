#!/usr/bin/env node
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

const root = process.cwd();
const screensDir = resolve(root, "exports", "workflow-screens");
const outputDir = resolve(root, "exports", "workflow-board");
const htmlPath = join(outputDir, "annotated-workflow-board.html");
const pngPath = join(outputDir, "annotated-workflow-board.png");

const sections = [
  {
    title: "Main Worker Journey",
    description: "The primary onboarding path from profile photo through I-9 simulation entry.",
    cards: [
      ["00-profile-photo.png", "Step 0: Profile Photo", "Worker starts by adding a profile photo."],
      ["01-selfie-camera.png", "Step 1: Selfie / Camera", "Worker captures a selfie; camera permission and image capture happen here."],
      ["02-dob-profile-info.png", "Step 2: DOB / Profile Info", "Worker enters date of birth and profile details used later for matching."],
      ["03-w2-onboarding-prompt.png", "Step 3: W-2 Onboarding Prompt", "Worker is introduced to the W-2 onboarding requirement."],
      ["04-w2-intro.png", "Step 4: W-2 Intro", "Worker sees what documents and profile details are needed."],
      ["05-identity-consent.png", "Step 5: Identity Verification Consent", "Worker reviews consent language before document verification."],
      ["06-government-id-upload-empty.png", "Step 6: Government ID Upload", "Worker selects the ID type and uploads or captures the document image."],
      ["07-w2-profile-form.png", "Step 7: W-2 Profile Form", "Worker reviews and completes the W-2 profile data."],
      ["08-i9-simulation-intro.png", "Step 8: I-9 Simulation Intro", "Worker enters the WorkBright / I-9 simulation flow."]
    ]
  },
  {
    title: "Identity Verification Results",
    description: "What the worker sees after the Government ID image is analyzed.",
    cards: [
      ["06a-government-id-pass.png", "Identity Pass", "Document type, name, DOB, expiry, and image quality pass. Worker can continue."],
      ["06b-government-id-wrong-document.png", "Wrong Document", "Uploaded image does not match the selected ID type. Worker is asked to upload the correct document."],
      ["06c-government-id-image-quality-fail.png", "Image Quality Fail", "Image is blurry or no document is detected. Worker retakes or reuploads."],
      ["06d-government-id-name-mismatch.png", "Name Mismatch", "Document name does not match profile. Worker corrects profile or uploads correct ID."],
      ["06e-government-id-dob-mismatch.png", "DOB Mismatch", "Document DOB does not match profile. Worker corrects profile or uploads correct ID."],
      ["06f-government-id-expired.png", "Expired Document", "Document is expired. Worker uploads a valid government ID."]
    ]
  },
  {
    title: "I-9 Citizenship / Immigration Paths",
    description: "Citizenship selection determines which I-9 document options are available.",
    cards: [
      ["09a-workbright-personal-info.png", "WorkBright Personal Info", "Worker reviews personal information carried into the I-9 flow."],
      ["09b-i9-citizenship-us-citizen.png", "U.S. Citizen", "Citizen path enables U.S. Passport or List B + List C options."],
      ["09c-i9-citizenship-noncitizen-national.png", "Noncitizen National", "Noncitizen national path shows citizen-like eligible documents."],
      ["09d-i9-citizenship-lawful-permanent-resident.png", "Lawful Permanent Resident", "LPR path enables Permanent Resident Card and related options."],
      ["09e-i9-citizenship-authorized-to-work.png", "Authorized To Work", "Authorized worker path enables EAD and work authorization options."]
    ]
  },
  {
    title: "I-9 Document Selection And Upload Outcomes",
    description: "The I-9 upload relies on n8n analysis and shows correction guidance for upload failures.",
    cards: [
      ["09f-i9-document-selection-us-passport.png", "Document Selection: U.S. Passport", "List A path for U.S. citizen document selection."],
      ["09g-i9-document-selection-green-card.png", "Document Selection: Green Card", "List A path for lawful permanent resident document selection."],
      ["09h-i9-document-selection-ead.png", "Document Selection: EAD", "List A path for authorized-to-work document selection."],
      ["09i-i9-upload-pass.png", "I-9 Upload Pass", "Uploaded document matches the expected I-9 option and can proceed."],
      ["09j-i9-upload-wrong-document.png", "I-9 Wrong Document", "Worker uploaded the wrong image for the selected I-9 document."],
      ["09k-i9-upload-image-quality-fail.png", "I-9 Image Quality Fail", "Worker retakes the document image because it is unclear."],
      ["09l-i9-upload-expired.png", "I-9 Expired Document", "Worker must provide a valid, unexpired document."]
    ]
  },
  {
    title: "Final WorkBright Steps",
    description: "After document upload, the worker reviews, signs, sees reminders, and can provide feedback.",
    cards: [
      ["09m-workbright-review-sign.png", "Review & Sign", "Worker reviews personal data, citizenship, and selected documents before signing."],
      ["09n-workbright-pre-app-reminders.png", "Pre-App Reminders", "Worker sees reminders before returning to the Instawork app."],
      ["09o-workbright-feedback.png", "Feedback", "Worker can rate the simulation and leave comments."]
    ]
  }
];

const css = `
  * { box-sizing: border-box; }
  body {
    margin: 0;
    background: #f4f7fb;
    color: #172033;
    font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }
  .board {
    width: 4200px;
    padding: 96px;
  }
  .hero {
    background: #0d3b66;
    color: #fff;
    border-radius: 40px;
    padding: 56px 64px;
    margin-bottom: 56px;
    box-shadow: 0 24px 60px rgba(13, 59, 102, 0.18);
  }
  h1 { margin: 0 0 16px; font-size: 72px; letter-spacing: -2px; }
  .hero p { margin: 0; font-size: 32px; line-height: 1.35; opacity: 0.92; max-width: 3300px; }
  section {
    background: #ffffff;
    border: 3px solid #d9e3f2;
    border-radius: 36px;
    padding: 44px;
    margin-bottom: 56px;
    box-shadow: 0 18px 50px rgba(17, 35, 71, 0.10);
  }
  .section-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 40px;
    margin-bottom: 34px;
  }
  h2 { margin: 0 0 10px; font-size: 48px; color: #0d3b66; }
  .section-head p { margin: 0; font-size: 26px; line-height: 1.35; max-width: 2300px; color: #4d5b73; }
  .legend {
    display: flex;
    gap: 18px;
    font-size: 24px;
    white-space: nowrap;
  }
  .pill { border-radius: 999px; padding: 12px 22px; font-weight: 800; }
  .pill.normal { background: #e8f2ff; color: #1155a3; }
  .pill.branch { background: #fff3d4; color: #9a5b00; }
  .pill.fail { background: #ffe4e4; color: #a51f1f; }
  .flow {
    display: flex;
    flex-wrap: wrap;
    align-items: stretch;
    gap: 28px 74px;
  }
  .card {
    position: relative;
    width: 420px;
    border: 3px solid #c7d5ea;
    border-radius: 30px;
    background: #fdfefe;
    padding: 18px;
    box-shadow: 0 14px 30px rgba(17, 35, 71, 0.10);
  }
  .card img {
    width: 100%;
    max-height: 780px;
    object-fit: contain;
    object-position: top center;
    display: block;
    border-radius: 22px;
    border: 2px solid #e2e8f0;
    background: #f8fafc;
  }
  .label {
    margin-top: 16px;
    padding: 18px;
    border-radius: 22px;
    background: #edf5ff;
    border-left: 8px solid #1976d2;
  }
  .label strong { display: block; font-size: 25px; line-height: 1.15; color: #0d3b66; }
  .label span { display: block; margin-top: 8px; font-size: 20px; line-height: 1.25; color: #3d4c63; }
  .card.branch .label { background: #fff7e3; border-left-color: #f59e0b; }
  .card.fail .label { background: #fff0f0; border-left-color: #d93025; }
  .card:not(:last-child)::after {
    content: "→";
    position: absolute;
    right: -58px;
    top: 42%;
    font-size: 48px;
    line-height: 1;
    color: #1976d2;
    font-weight: 900;
  }
  .card.fail::after,
  .card.branch::after {
    color: #f59e0b;
  }
  .note {
    margin-top: 34px;
    padding: 26px 32px;
    background: #f7fbff;
    border: 2px dashed #9ab8e6;
    border-radius: 26px;
    font-size: 24px;
    color: #42526b;
  }
`;

const classify = (file) => {
  if (file.includes("wrong") || file.includes("fail") || file.includes("mismatch") || file.includes("expired")) return "fail";
  if (file.includes("citizenship") || file.includes("document-selection")) return "branch";
  return "normal";
};

const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Annotated Workflow Board</title>
  <style>${css}</style>
</head>
<body>
  <main class="board">
    <div class="hero">
      <h1>Instawork W-2 / I-9 Verification Workflow Screens</h1>
      <p>Stakeholder view of every page, branch, and correction scenario. Arrows show the normal worker journey; yellow cards show branching choices; red cards show failure/correction paths where the worker is told what to fix.</p>
    </div>
    ${sections.map((section) => `
      <section>
        <div class="section-head">
          <div>
            <h2>${section.title}</h2>
            <p>${section.description}</p>
          </div>
          <div class="legend">
            <span class="pill normal">Normal step</span>
            <span class="pill branch">Branch / choice</span>
            <span class="pill fail">Correction path</span>
          </div>
        </div>
        <div class="flow">
          ${section.cards.map(([file, label, caption]) => `
            <article class="card ${classify(file)}">
              <img src="../workflow-screens/${file}" />
              <div class="label">
                <strong>${label}</strong>
                <span>${caption}</span>
              </div>
            </article>
          `).join("")}
        </div>
        <div class="note">Stakeholder takeaway: the worker is never left guessing. Each non-pass scenario explains the issue and directs the worker to retake, correct profile details, or upload the right document.</div>
      </section>
    `).join("")}
  </main>
</body>
</html>`;

await mkdir(outputDir, { recursive: true });
await writeFile(htmlPath, html);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 4200, height: 9000 }, deviceScaleFactor: 1 });
try {
  await page.goto(`file://${htmlPath}`, { waitUntil: "networkidle" });
  await page.locator(".board").screenshot({ path: pngPath });
  console.log(`Wrote ${htmlPath}`);
  console.log(`Wrote ${pngPath}`);
} finally {
  await browser.close();
}
