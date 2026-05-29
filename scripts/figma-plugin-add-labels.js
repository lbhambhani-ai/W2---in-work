// Figma Plugin: Build a polished, stakeholder-friendly workflow board
// Uses auto-layout to neatly nest screenshots + labels into rows + sections.

const SECTIONS = [
  {
    title: "1. Main Worker Onboarding",
    subtitle: "Steps 0-5 — Profile capture, identity consent, and verification setup.",
    color: { r: 0.05, g: 0.23, b: 0.4 },
    bg: { r: 0.93, g: 0.96, b: 1 },
    cards: [
      { match: "00-profile-photo", step: "Step 0", title: "Profile Photo", desc: "Worker starts by adding a profile photo." },
      { match: "01-selfie-camera", step: "Step 1", title: "Selfie / Camera", desc: "Worker captures a selfie used for identity matching." },
      { match: "02-dob-profile-info", step: "Step 2", title: "DOB & Profile Info", desc: "Worker enters date of birth and personal details." },
      { match: "03-w2-onboarding-prompt", step: "Step 3", title: "W-2 Onboarding Prompt", desc: "Worker is introduced to the W-2 requirement." },
      { match: "04-w2-intro", step: "Step 4", title: "W-2 Intro", desc: "Worker sees what documents and data are needed." },
      { match: "05-identity-consent", step: "Step 5", title: "Identity Verification Consent", desc: "Worker reviews and accepts consent before verification." }
    ]
  },
  {
    title: "2. Government ID Upload (Step 6)",
    subtitle: "Worker selects ID type and uploads it. The system verifies it against the profile.",
    color: { r: 0.05, g: 0.23, b: 0.4 },
    bg: { r: 0.93, g: 0.96, b: 1 },
    cards: [
      { match: "06-government-id-upload-empty", step: "Step 6", title: "Government ID Upload", desc: "Worker selects the ID type and uploads the document image." }
    ]
  },
  {
    title: "3. Identity Verification Outcomes",
    subtitle: "What the worker sees after AI analysis. Green = pass, Red = correction required.",
    color: { r: 0.68, g: 0.06, b: 0.06 },
    bg: { r: 1, g: 0.95, b: 0.95 },
    cards: [
      { match: "06a-government-id-pass", step: "Pass", title: "Identity Verified", desc: "All checks pass — name, DOB, expiry, image quality. Worker can continue.", color: "pass" },
      { match: "06b-government-id-wrong-document", step: "Fail", title: "Wrong Document", desc: "Uploaded image does not match the selected ID type. Worker uploads the right one.", color: "fail" },
      { match: "06c-government-id-image-quality-fail", step: "Fail", title: "Image Quality Fail", desc: "Image is blurry or no document detected. Worker retakes the photo.", color: "fail" },
      { match: "06d-government-id-name-mismatch", step: "Fail", title: "Name Mismatch", desc: "Document name doesn't match profile. Worker fixes profile or uploads correct ID.", color: "fail" },
      { match: "06e-government-id-dob-mismatch", step: "Fail", title: "DOB Mismatch", desc: "Document DOB doesn't match profile. Worker fixes profile or uploads correct ID.", color: "fail" },
      { match: "06f-government-id-expired", step: "Fail", title: "Expired Document", desc: "Document is expired. Worker uploads a valid government ID.", color: "fail" }
    ]
  },
  {
    title: "4. W-2 & I-9 Entry (Steps 7-9a)",
    subtitle: "Worker completes W-2 profile data and enters the WorkBright/I-9 simulation.",
    color: { r: 0.05, g: 0.23, b: 0.4 },
    bg: { r: 0.93, g: 0.96, b: 1 },
    cards: [
      { match: "07-w2-profile-form", step: "Step 7", title: "W-2 Profile Form", desc: "Worker reviews and completes the W-2 profile data." },
      { match: "08-i9-simulation-intro", step: "Step 8", title: "I-9 Simulation Intro", desc: "Worker enters the WorkBright / I-9 simulation flow." },
      { match: "09a-workbright-personal-info", step: "Step 9a", title: "WorkBright Personal Info", desc: "Worker reviews personal info carried into the I-9 flow." }
    ]
  },
  {
    title: "5. Citizenship Selection (Step 9b)",
    subtitle: "Citizenship choice determines which I-9 documents are available.",
    color: { r: 0.6, g: 0.36, b: 0 },
    bg: { r: 1, g: 0.97, b: 0.88 },
    cards: [
      { match: "09b-i9-citizenship-us-citizen", step: "Path 1", title: "U.S. Citizen", desc: "Enables U.S. Passport or List B + List C options.", color: "branch" },
      { match: "09c-i9-citizenship-noncitizen-national", step: "Path 2", title: "Noncitizen National", desc: "Similar documents to U.S. Citizen.", color: "branch" },
      { match: "09d-i9-citizenship-lawful-permanent", step: "Path 3", title: "Lawful Permanent Resident", desc: "Enables Permanent Resident Card and related options.", color: "branch" },
      { match: "09e-i9-citizenship-authorized-to-wor", step: "Path 4", title: "Authorized to Work", desc: "Enables Employment Authorization Document (EAD) options.", color: "branch" }
    ]
  },
  {
    title: "6. I-9 Document Selection (Step 9c)",
    subtitle: "Worker chooses which List A document to provide, based on their citizenship.",
    color: { r: 0.6, g: 0.36, b: 0 },
    bg: { r: 1, g: 0.97, b: 0.88 },
    cards: [
      { match: "09f-i9-document-selection-us-passp", step: "9f", title: "U.S. Passport (List A)", desc: "Selected by U.S. citizens.", color: "branch" },
      { match: "09g-i9-document-selection-green-ca", step: "9g", title: "Green Card (List A)", desc: "Selected by Lawful Permanent Residents.", color: "branch" },
      { match: "09h-i9-document-selection-ead", step: "9h", title: "EAD (List A)", desc: "Selected by Authorized-to-Work non-citizens.", color: "branch" }
    ]
  },
  {
    title: "7. I-9 Document Upload Outcomes (Step 9d)",
    subtitle: "After document upload, n8n verifies it. Failure paths guide the worker to correct issues.",
    color: { r: 0.68, g: 0.06, b: 0.06 },
    bg: { r: 1, g: 0.95, b: 0.95 },
    cards: [
      { match: "09i-i9-upload-pass", step: "Pass", title: "I-9 Document Verified", desc: "Document matches and is verified. Worker proceeds to review.", color: "pass" },
      { match: "09j-i9-upload-wrong-document", step: "Fail", title: "Wrong I-9 Document", desc: "Wrong image for the selected I-9 document.", color: "fail" },
      { match: "09k-i9-upload-image-quality-fail", step: "Fail", title: "Image Quality Fail", desc: "Image is unclear — worker retakes the photo.", color: "fail" },
      { match: "09l-i9-upload-expired", step: "Fail", title: "Expired I-9 Document", desc: "Document is expired. Worker provides a valid one.", color: "fail" }
    ]
  },
  {
    title: "8. Review, Sign & Submit (Steps 9e-9g)",
    subtitle: "Worker signs the attestation, sees reminders, and provides feedback.",
    color: { r: 0.1, g: 0.5, b: 0.1 },
    bg: { r: 0.92, g: 0.98, b: 0.92 },
    cards: [
      { match: "09m-workbright-review-sign", step: "Step 9e", title: "Review & Sign", desc: "Worker reviews all data and signs the attestation.", color: "pass" },
      { match: "09n-workbright-pre-app-reminders", step: "Step 9f", title: "Pre-App Reminders", desc: "Worker sees reminders before returning to the Instawork app.", color: "pass" },
      { match: "09o-workbright-feedback", step: "Step 9g", title: "Feedback & Rating", desc: "Worker rates the simulation and leaves comments.", color: "pass" }
    ]
  }
];

const SCREEN_WIDTH = 700;
const ROW_GAP = 80;
const SECTION_GAP = 120;
const BOARD_LEFT = -400;
const BOARD_TOP = -800;

function pickColors(colorKey) {
  if (colorKey === "fail") return {
    bg: { r: 1, g: 0.93, b: 0.93 },
    border: { r: 0.85, g: 0.12, b: 0.12 },
    title: { r: 0.68, g: 0.06, b: 0.06 }
  };
  if (colorKey === "branch") return {
    bg: { r: 1, g: 0.96, b: 0.84 },
    border: { r: 0.96, g: 0.62, b: 0.04 },
    title: { r: 0.6, g: 0.36, b: 0 }
  };
  if (colorKey === "pass") return {
    bg: { r: 0.9, g: 0.97, b: 0.9 },
    border: { r: 0.18, g: 0.65, b: 0.18 },
    title: { r: 0.1, g: 0.5, b: 0.1 }
  };
  return {
    bg: { r: 0.94, g: 0.97, b: 1 },
    border: { r: 0.1, g: 0.46, b: 0.82 },
    title: { r: 0.05, g: 0.23, b: 0.4 }
  };
}

async function main() {
  await figma.loadFontAsync({ family: "Inter", style: "Bold" });
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  await figma.loadFontAsync({ family: "Inter", style: "Semi Bold" });

  const currentPage = figma.currentPage;

  // STEP 1: Find each screenshot frame on the page and detach to top level
  const screenshotsByMatch = {};
  function walk(node) {
    if (!node) return;
    const nodeName = (node.name || "").toLowerCase().replace(/\s+/g, "-");
    for (const section of SECTIONS) {
      for (const card of section.cards) {
        if (nodeName.includes(card.match) && !screenshotsByMatch[card.match]) {
          // Only accept image-filled frames or rectangles or frames containing an image
          if (node.type === "FRAME" || node.type === "RECTANGLE" || node.type === "GROUP" || node.type === "COMPONENT" || node.type === "INSTANCE") {
            screenshotsByMatch[card.match] = node;
          }
        }
      }
    }
    if ("children" in node) {
      for (const child of node.children) walk(child);
    }
  }
  for (const child of currentPage.children) walk(child);

  console.log("Found screenshots:", Object.keys(screenshotsByMatch).length);

  // STEP 2: Move every screenshot to top level of the page first
  for (const key in screenshotsByMatch) {
    const node = screenshotsByMatch[key];
    try {
      currentPage.appendChild(node);
    } catch (e) {
      console.log("Could not appendChild for " + key + ": " + e.message);
    }
  }

  // STEP 3: Remove old labels, sections, headers, arrows from previous runs
  const toRemove = currentPage.children.filter(node => {
    const name = node.name || "";
    if (name.startsWith("WB:")) return true;
    if (name.startsWith("Label:")) return true;
    if (name.startsWith("Section:")) return true;
    if (name.startsWith("Arrow:")) return true;
    if (name.startsWith("Board Title")) return true;
    if (name === "Label") return true;
    if (name.startsWith("Row:")) return true;
    if (name.startsWith("Card:")) return true;
    if (name.startsWith("Header:")) return true;
    return false;
  });
  for (const node of toRemove) {
    try { node.remove(); } catch {}
  }

  // STEP 4: Build the master board as a single auto-layout vertical container
  const board = figma.createFrame();
  board.name = "WB: Workflow Board";
  board.x = BOARD_LEFT;
  board.y = BOARD_TOP;
  board.layoutMode = "VERTICAL";
  board.primaryAxisSizingMode = "AUTO";
  board.counterAxisSizingMode = "AUTO";
  board.paddingTop = 120;
  board.paddingBottom = 120;
  board.paddingLeft = 120;
  board.paddingRight = 120;
  board.itemSpacing = SECTION_GAP;
  board.fills = [{ type: "SOLID", color: { r: 0.97, g: 0.98, b: 0.99 } }];
  board.cornerRadius = 48;
  board.strokes = [];
  board.clipsContent = false;

  // Board title
  const titleFrame = figma.createFrame();
  titleFrame.name = "WB: Title";
  titleFrame.layoutMode = "VERTICAL";
  titleFrame.primaryAxisSizingMode = "AUTO";
  titleFrame.counterAxisSizingMode = "AUTO";
  titleFrame.itemSpacing = 16;
  titleFrame.fills = [];

  const t1 = figma.createText();
  t1.characters = "Instawork W-2 / I-9 Verification";
  t1.fontSize = 96;
  t1.fontName = { family: "Inter", style: "Bold" };
  t1.fills = [{ type: "SOLID", color: { r: 0.05, g: 0.23, b: 0.4 } }];

  const t2 = figma.createText();
  t2.characters = "Worker workflow — every page, branch, and correction scenario.";
  t2.fontSize = 36;
  t2.fontName = { family: "Inter", style: "Regular" };
  t2.fills = [{ type: "SOLID", color: { r: 0.4, g: 0.45, b: 0.55 } }];

  const legend = figma.createFrame();
  legend.name = "WB: Legend";
  legend.layoutMode = "HORIZONTAL";
  legend.primaryAxisSizingMode = "AUTO";
  legend.counterAxisSizingMode = "AUTO";
  legend.itemSpacing = 24;
  legend.fills = [];
  legend.paddingTop = 24;

  function pill(label, colorKey) {
    const c = pickColors(colorKey);
    const f = figma.createFrame();
    f.layoutMode = "HORIZONTAL";
    f.primaryAxisSizingMode = "AUTO";
    f.counterAxisSizingMode = "AUTO";
    f.paddingLeft = 24;
    f.paddingRight = 24;
    f.paddingTop = 12;
    f.paddingBottom = 12;
    f.cornerRadius = 999;
    f.fills = [{ type: "SOLID", color: c.bg }];
    f.strokes = [{ type: "SOLID", color: c.border }];
    f.strokeWeight = 2;
    const t = figma.createText();
    t.characters = label;
    t.fontSize = 22;
    t.fontName = { family: "Inter", style: "Bold" };
    t.fills = [{ type: "SOLID", color: c.title }];
    f.appendChild(t);
    return f;
  }
  legend.appendChild(pill("● Normal step", "normal"));
  legend.appendChild(pill("● Pass / verified", "pass"));
  legend.appendChild(pill("● Branch / choice", "branch"));
  legend.appendChild(pill("● Correction path", "fail"));

  titleFrame.appendChild(t1);
  titleFrame.appendChild(t2);
  titleFrame.appendChild(legend);
  board.appendChild(titleFrame);

  let placedCount = 0;

  // STEP 5: Build each section as an auto-layout column
  for (const section of SECTIONS) {
    const visibleCards = section.cards.filter(c => screenshotsByMatch[c.match]);
    if (visibleCards.length === 0) continue;

    const sectionFrame = figma.createFrame();
    sectionFrame.name = "Section: " + section.title;
    sectionFrame.layoutMode = "VERTICAL";
    sectionFrame.primaryAxisSizingMode = "AUTO";
    sectionFrame.counterAxisSizingMode = "AUTO";
    sectionFrame.paddingTop = 64;
    sectionFrame.paddingBottom = 64;
    sectionFrame.paddingLeft = 64;
    sectionFrame.paddingRight = 64;
    sectionFrame.itemSpacing = 48;
    sectionFrame.cornerRadius = 40;
    sectionFrame.fills = [{ type: "SOLID", color: section.bg }];
    sectionFrame.strokes = [{ type: "SOLID", color: section.color, opacity: 0.35 }];
    sectionFrame.strokeWeight = 4;
    sectionFrame.effects = [{
      type: "DROP_SHADOW",
      color: { r: 0, g: 0.1, b: 0.2, a: 0.06 },
      offset: { x: 0, y: 12 },
      radius: 32,
      spread: 0,
      visible: true,
      blendMode: "NORMAL"
    }];

    // Section header
    const headerFrame = figma.createFrame();
    headerFrame.name = "Header: " + section.title;
    headerFrame.layoutMode = "VERTICAL";
    headerFrame.primaryAxisSizingMode = "AUTO";
    headerFrame.counterAxisSizingMode = "AUTO";
    headerFrame.itemSpacing = 12;
    headerFrame.fills = [];

    const ht = figma.createText();
    ht.characters = section.title;
    ht.fontSize = 56;
    ht.fontName = { family: "Inter", style: "Bold" };
    ht.fills = [{ type: "SOLID", color: section.color }];

    const hs = figma.createText();
    hs.characters = section.subtitle;
    hs.fontSize = 28;
    hs.fontName = { family: "Inter", style: "Regular" };
    hs.fills = [{ type: "SOLID", color: { r: 0.35, g: 0.4, b: 0.5 } }];

    headerFrame.appendChild(ht);
    headerFrame.appendChild(hs);
    sectionFrame.appendChild(headerFrame);

    // Row of cards
    const rowFrame = figma.createFrame();
    rowFrame.name = "Row: " + section.title;
    rowFrame.layoutMode = "HORIZONTAL";
    rowFrame.primaryAxisSizingMode = "AUTO";
    rowFrame.counterAxisSizingMode = "AUTO";
    rowFrame.itemSpacing = ROW_GAP;
    rowFrame.fills = [];
    rowFrame.counterAxisAlignItems = "MIN";

    for (let i = 0; i < visibleCards.length; i++) {
      const card = visibleCards[i];
      const screen = screenshotsByMatch[card.match];
      const colors = pickColors(card.color);

      // Resize screenshot to consistent width
      try {
        const aspect = screen.height / screen.width;
        screen.resize(SCREEN_WIDTH, SCREEN_WIDTH * aspect);
      } catch (e) {
        console.log("resize failed for " + card.match + ": " + e.message);
      }

      // Card container holding screenshot + label
      const cardFrame = figma.createFrame();
      cardFrame.name = "Card: " + card.step + " — " + card.title;
      cardFrame.layoutMode = "VERTICAL";
      cardFrame.primaryAxisSizingMode = "AUTO";
      cardFrame.counterAxisSizingMode = "AUTO";
      cardFrame.itemSpacing = 24;
      cardFrame.fills = [];

      // Append the screenshot into the card (this physically moves it inside)
      try {
        cardFrame.appendChild(screen);
        placedCount++;
      } catch (e) {
        console.log("Could not appendChild screen " + card.match + ": " + e.message);
        continue;
      }

      // Label below screenshot
      const labelFrame = figma.createFrame();
      labelFrame.name = "Label: " + card.step + " — " + card.title;
      labelFrame.resize(SCREEN_WIDTH, 100);
      labelFrame.layoutMode = "VERTICAL";
      labelFrame.primaryAxisSizingMode = "AUTO";
      labelFrame.counterAxisSizingMode = "FIXED";
      labelFrame.paddingLeft = 28;
      labelFrame.paddingRight = 28;
      labelFrame.paddingTop = 24;
      labelFrame.paddingBottom = 24;
      labelFrame.itemSpacing = 10;
      labelFrame.cornerRadius = 24;
      labelFrame.fills = [{ type: "SOLID", color: colors.bg }];
      labelFrame.strokes = [{ type: "SOLID", color: colors.border }];
      labelFrame.strokeWeight = 4;
      labelFrame.strokeAlign = "INSIDE";

      const stepBadge = figma.createText();
      stepBadge.characters = card.step.toUpperCase();
      stepBadge.fontSize = 20;
      stepBadge.fontName = { family: "Inter", style: "Bold" };
      stepBadge.fills = [{ type: "SOLID", color: colors.title }];
      stepBadge.opacity = 0.7;
      stepBadge.layoutAlign = "STRETCH";
      stepBadge.textAutoResize = "HEIGHT";

      const titleText = figma.createText();
      titleText.characters = card.title;
      titleText.fontSize = 28;
      titleText.fontName = { family: "Inter", style: "Bold" };
      titleText.fills = [{ type: "SOLID", color: colors.title }];
      titleText.layoutAlign = "STRETCH";
      titleText.textAutoResize = "HEIGHT";

      const descText = figma.createText();
      descText.characters = card.desc;
      descText.fontSize = 20;
      descText.fontName = { family: "Inter", style: "Regular" };
      descText.fills = [{ type: "SOLID", color: { r: 0.28, g: 0.33, b: 0.41 } }];
      descText.layoutAlign = "STRETCH";
      descText.textAutoResize = "HEIGHT";

      labelFrame.appendChild(stepBadge);
      labelFrame.appendChild(titleText);
      labelFrame.appendChild(descText);

      cardFrame.appendChild(labelFrame);
      rowFrame.appendChild(cardFrame);

      // Arrow between cards (visual indicator in the row)
      if (i < visibleCards.length - 1) {
        const arrowFrame = figma.createFrame();
        arrowFrame.name = "Arrow: " + section.title;
        arrowFrame.layoutMode = "VERTICAL";
        arrowFrame.primaryAxisSizingMode = "AUTO";
        arrowFrame.counterAxisSizingMode = "AUTO";
        arrowFrame.itemSpacing = 0;
        arrowFrame.fills = [];
        arrowFrame.paddingTop = 600;
        const arrow = figma.createText();
        arrow.characters = "→";
        arrow.fontSize = 72;
        arrow.fontName = { family: "Inter", style: "Bold" };
        arrow.fills = [{ type: "SOLID", color: section.color }];
        arrowFrame.appendChild(arrow);
        rowFrame.appendChild(arrowFrame);
      }
    }

    sectionFrame.appendChild(rowFrame);
    board.appendChild(sectionFrame);
  }

  try {
    figma.notify("✅ Placed " + placedCount + " screenshots into the polished board!");
  } catch {}
  return placedCount;
}

main().then(count => console.log("Placed " + count + " screens")).catch(e => console.error(e));
