import type {
  AgentInput,
  AgentReplyResult,
  LLMClient,
  PlannerInput,
  TourPlan,
} from "ai-joyride";

// ─── AeroTag plans ──────────────────────────────────────────────────────────

const aeroReleasePlan: TourPlan = {
  intent: "workorder.issue_8130",
  parameters: { dualRelease: "EASA", inspectorAuthNumber: "IA-12345" },
  preconditions: ["You are viewing an open work order."],
  steps: [
    { actionId: "workorder.actions.open", instruction: "Open the Actions menu on this work order." },
    { actionId: "workorder.release.open", instruction: "Choose Issue release certificate." },
    { actionId: "release.form.select", instruction: "Select FAA 8130-3 as the form type." },
    { actionId: "release.dual.easa", instruction: "Toggle EASA dual release on." },
    { actionId: "release.block12.remarks", instruction: "Enter Block 12 remarks referencing WO-3391." },
    { actionId: "release.block14a.status", instruction: "Mark Block 14a Approved for Return to Service." },
    { actionId: "release.auth.number", instruction: "Enter your inspector authorization number IA-12345." },
    { actionId: "release.sign", instruction: "Sign the certificate." },
    { actionId: "release.confirm", instruction: "Issue the certificate." },
  ],
};

const aeroFindingPlan: TourPlan = {
  intent: "workorder.log_finding",
  parameters: { severity: "major" },
  preconditions: ["You are viewing an open work order."],
  steps: [
    { actionId: "workorder.actions.open", instruction: "Open the Actions menu." },
    { actionId: "workorder.finding.open", instruction: "Choose Log nonroutine finding." },
    { actionId: "finding.ata.chapter", instruction: "Enter the ATA chapter for the affected system." },
    { actionId: "finding.severity", instruction: "Select the severity of the finding." },
    { actionId: "finding.description", instruction: "Describe what you found." },
    { actionId: "finding.save", instruction: "Save the finding." },
  ],
};

const aeroReturnPlan: TourPlan = {
  intent: "workorder.return_to_technician",
  parameters: {},
  preconditions: ["You are viewing an open work order."],
  steps: [
    { actionId: "workorder.actions.open", instruction: "Open the Actions menu." },
    { actionId: "workorder.return.open", instruction: "Choose Return to technician." },
    { actionId: "return.reason", instruction: "Explain why you're sending it back." },
    { actionId: "return.confirm", instruction: "Send the work order back to the technician." },
  ],
};

// ─── PixelForge plans ───────────────────────────────────────────────────────

const px = (
  intent: string,
  steps: Array<{ actionId: string; instruction: string }>,
): TourPlan => ({
  intent,
  parameters: {},
  preconditions: [],
  steps,
});

const pixelExposure = px("image.exposure", [
  { actionId: "menu.image", instruction: "Open the Image menu at the top." },
  { actionId: "menu.image.adjustments", instruction: "Hover Adjustments to open the submenu." },
  { actionId: "menu.image.adjustments.exposure", instruction: "Choose Exposure…" },
  { actionId: "dialog.exposure.stops", instruction: "Drag the Exposure (stops) slider to brighten." },
  { actionId: "dialog.apply", instruction: "Apply the adjustment." },
]);

const pixelLevels = px("image.levels", [
  { actionId: "menu.image", instruction: "Open the Image menu." },
  { actionId: "menu.image.adjustments", instruction: "Hover Adjustments." },
  { actionId: "menu.image.adjustments.levels", instruction: "Choose Levels…" },
  { actionId: "dialog.apply", instruction: "Adjust the sliders and Apply." },
]);

const pixelCurves = px("image.curves", [
  { actionId: "menu.image", instruction: "Open the Image menu." },
  { actionId: "menu.image.adjustments", instruction: "Hover Adjustments." },
  { actionId: "menu.image.adjustments.curves", instruction: "Choose Curves…" },
  { actionId: "dialog.apply", instruction: "Shape the curve and Apply." },
]);

const pixelHueSat = px("image.hue_saturation", [
  { actionId: "menu.image", instruction: "Open the Image menu." },
  { actionId: "menu.image.adjustments", instruction: "Hover Adjustments." },
  { actionId: "menu.image.adjustments.hue_saturation", instruction: "Choose Hue/Saturation…" },
  { actionId: "dialog.hue_saturation.saturation", instruction: "Drag the Saturation slider." },
  { actionId: "dialog.apply", instruction: "Apply the adjustment." },
]);

const pixelDesaturate = px("image.hue_saturation", [
  { actionId: "menu.image", instruction: "Open the Image menu." },
  { actionId: "menu.image.adjustments", instruction: "Hover Adjustments." },
  { actionId: "menu.image.adjustments.hue_saturation", instruction: "Choose Hue/Saturation…" },
  { actionId: "dialog.hue_saturation.saturation", instruction: "Drag Saturation all the way down." },
  { actionId: "dialog.apply", instruction: "Apply — the image is now grayscale." },
]);

const pixelColorBalance = px("image.color_balance", [
  { actionId: "menu.image", instruction: "Open the Image menu." },
  { actionId: "menu.image.adjustments", instruction: "Hover Adjustments." },
  { actionId: "menu.image.adjustments.color_balance", instruction: "Choose Color Balance…" },
  { actionId: "dialog.apply", instruction: "Warm or cool the image, then Apply." },
]);

const pixelMaskMenu = px("layer.add_mask", [
  { actionId: "menu.layer", instruction: "Open the Layer menu." },
  { actionId: "menu.layer.mask", instruction: "Hover Layer Mask." },
  { actionId: "menu.layer.mask.reveal_all", instruction: "Choose Reveal All to add a white mask." },
]);

const pixelMaskButton = px("layer.add_mask", [
  { actionId: "layer.panel.mask_button", instruction: "Click Add Mask at the bottom of the Layers panel." },
]);

const pixelDuplicate = px("layer.duplicate", [
  { actionId: "menu.layer", instruction: "Open the Layer menu." },
  { actionId: "menu.layer.duplicate", instruction: "Choose Duplicate Layer." },
]);

const pixelDeleteLayer = px("layer.delete", [
  { actionId: "menu.layer", instruction: "Open the Layer menu." },
  { actionId: "menu.layer.delete", instruction: "Choose Delete Layer." },
]);

const pixelBlendMultiply = px("layer.blend_mode.multiply", [
  { actionId: "layer.panel.blend_mode", instruction: "Open the blend mode dropdown at the top of the Layers panel." },
  { actionId: "layer.panel.blend_mode.multiply", instruction: "Choose Multiply." },
]);

const pixelBlendScreen = px("layer.blend_mode.screen", [
  { actionId: "layer.panel.blend_mode", instruction: "Open the blend mode dropdown." },
  { actionId: "layer.panel.blend_mode.screen", instruction: "Choose Screen." },
]);

const pixelOpacity = px("layer.opacity", [
  { actionId: "layer.panel.opacity", instruction: "Drag the Opacity slider to fade the layer." },
]);

const pixelGaussian = px("filter.gaussian_blur", [
  { actionId: "menu.filter", instruction: "Open the Filter menu." },
  { actionId: "menu.filter.blur", instruction: "Hover Blur." },
  { actionId: "menu.filter.blur.gaussian", instruction: "Choose Gaussian Blur…" },
  { actionId: "dialog.apply", instruction: "Set a radius and Apply." },
]);

const pixelUnsharp = px("filter.unsharp_mask", [
  { actionId: "menu.filter", instruction: "Open the Filter menu." },
  { actionId: "menu.filter.sharpen", instruction: "Hover Sharpen." },
  { actionId: "menu.filter.sharpen.unsharp_mask", instruction: "Choose Unsharp Mask…" },
  { actionId: "dialog.apply", instruction: "Set the amount and Apply." },
]);

const pixelDenoise = px("filter.noise_reduction", [
  { actionId: "menu.filter", instruction: "Open the Filter menu." },
  { actionId: "menu.filter.noise", instruction: "Hover Noise." },
  { actionId: "menu.filter.noise.reduce", instruction: "Choose Reduce Noise…" },
  { actionId: "dialog.apply", instruction: "Set the strength and Apply." },
]);

const pixelSelectSubject = px("select.subject", [
  { actionId: "menu.select", instruction: "Open the Select menu." },
  { actionId: "menu.select.subject", instruction: "Choose Subject — the app auto-detects it." },
]);

const pixelColorRange = px("select.color_range", [
  { actionId: "menu.select", instruction: "Open the Select menu." },
  { actionId: "menu.select.color_range", instruction: "Choose Color Range…" },
  { actionId: "dialog.apply", instruction: "Pick your color and Apply." },
]);

const pixelCrop = px("transform.crop", [
  { actionId: "tool.crop", instruction: "Pick the Crop tool from the left toolbar." },
]);

const pixelRotate = px("transform.rotate", [
  { actionId: "menu.image", instruction: "Open the Image menu." },
  { actionId: "menu.image.rotate", instruction: "Hover Image Rotation." },
  { actionId: "menu.image.rotate.90cw", instruction: "Choose 90° Clockwise." },
]);

const pixelPng = px("export.png", [
  { actionId: "menu.file", instruction: "Open the File menu." },
  { actionId: "menu.file.export", instruction: "Hover Export." },
  { actionId: "menu.file.export.png", instruction: "Choose Export as PNG…" },
]);

const pixelJpg = px("export.jpg", [
  { actionId: "menu.file", instruction: "Open the File menu." },
  { actionId: "menu.file.export", instruction: "Hover Export." },
  { actionId: "menu.file.export.jpg", instruction: "Choose Export as JPEG…" },
]);

// ─── Routing ────────────────────────────────────────────────────────────────

const unknown: TourPlan = {
  intent: "unknown",
  parameters: {},
  preconditions: [],
  steps: [],
  cannotProceedReason: "I don't have a tour for that on this screen. Try rephrasing your request.",
};

function isPixelForge(capabilityIds: string[]): boolean {
  return capabilityIds.some((id) => id.startsWith("image.") || id.startsWith("layer.") || id.startsWith("filter.") || id.startsWith("export."));
}

function pickAeroPlan(msg: string): TourPlan {
  const m = msg.toLowerCase();
  if (/(finding|squawk|discrepan|corros|damage|nonroutine)/.test(m)) return aeroFindingPlan;
  if (/(return|reject|send.*back|rework|kick.*back|not ready)/.test(m)) return aeroReturnPlan;
  if (/(8130|release|certif|return.*service|file the (release|paperwork))/.test(m)) return aeroReleasePlan;
  return unknown;
}

function pickPixelPlan(msg: string): TourPlan {
  const m = msg.toLowerCase();
  if (/\b(desaturate|black.and.white|grayscale)\b/.test(m)) return pixelDesaturate;
  if (/\b(saturation|hue|recolor|shift the color)\b/.test(m)) return pixelHueSat;
  if (/\bexposure|brighter|brighten|darker\b/.test(m)) return pixelExposure;
  if (/\blevels\b/.test(m)) return pixelLevels;
  if (/\bcurves?\b/.test(m)) return pixelCurves;
  if (/\bwarm|cool|color balance|teal in shadows\b/.test(m)) return pixelColorBalance;
  if (/\bmask\b/.test(m)) {
    if (/\bbutton|panel|bottom\b/.test(m)) return pixelMaskButton;
    return pixelMaskMenu;
  }
  if (/\bduplicate\b/.test(m)) return pixelDuplicate;
  if (/\bdelete.*layer|remove.*layer\b/.test(m)) return pixelDeleteLayer;
  if (/\bmultiply\b/.test(m)) return pixelBlendMultiply;
  if (/\bscreen\b/.test(m) && /\bblend|mode\b/.test(m)) return pixelBlendScreen;
  if (/\bopacity|fade|transparent\b/.test(m)) return pixelOpacity;
  if (/\bgaussian|blur|soften\b/.test(m)) return pixelGaussian;
  if (/\bsharpen|unsharp\b/.test(m)) return pixelUnsharp;
  if (/\bdenoise|noise|grain\b/.test(m)) return pixelDenoise;
  if (/\bsubject|auto.select\b/.test(m)) return pixelSelectSubject;
  if (/\bcolor.range|select by color\b/.test(m)) return pixelColorRange;
  if (/\bcrop|trim\b/.test(m)) return pixelCrop;
  if (/\brotate|turn/.test(m)) return pixelRotate;
  if (/\bpng\b/.test(m)) return pixelPng;
  if (/\bjpe?g\b/.test(m)) return pixelJpg;
  if (/\bexport|save as\b/.test(m)) return pixelPng;
  return unknown;
}

function looksLikeTourRequest(msg: string): boolean {
  const m = msg.toLowerCase();
  return /\b(show me|walk me|walk through|how do i|how to|guide me|take me through|step by step)\b/.test(m)
    || /\b(issue|file|log|record|add|send|return|kick|release|certify|reject|brighten|darken|desaturate|export|save|apply|blur|sharpen|denoise|mask|duplicate|delete|crop|rotate|change|set|fade)\b/.test(m);
}

function chatAnswer(msg: string, forPixelForge: boolean): string {
  const m = msg.toLowerCase();
  if (/\b(hi|hello|hey|hi there)\b/.test(m)) {
    return forPixelForge
      ? "Hi — I'm the PixelForge assistant. Tell me the effect you want and I'll walk you through the menus."
      : "Hi — I'm the AeroTag assistant. I can walk you through issuing an 8130-3, logging a finding, or returning a work order.";
  }
  if (/\bwhat.*(can you|do)\b/.test(m) || /\bhelp\b/.test(m)) {
    return forPixelForge
      ? "Ask me things like:\n • Brighten this image / adjust exposure\n • Desaturate / boost saturation / warm it up\n • Levels, Curves, Color Balance\n • Blur, Sharpen, Reduce Noise\n • Duplicate/delete layer, add a mask, change blend mode\n • Crop, rotate, export as PNG or JPEG\n\nI'll highlight the exact menu path each time."
      : "I can guide you through issuing an 8130-3 release, logging a nonroutine finding, or returning this work order to the technician.";
  }
  return forPixelForge
    ? "Not sure what you're after. Try something like 'brighten this image', 'add a mask', or 'export as JPEG'."
    : "I'm not sure what you'd like to do. Try asking me to file the 8130-3, log a finding, or return this to the technician.";
}

// ─── LLMClient ──────────────────────────────────────────────────────────────

export function createMockClient(): LLMClient {
  const wait = () => new Promise((r) => setTimeout(r, 250));

  const planFor = (msg: string, capabilityIds: string[]): TourPlan => {
    return isPixelForge(capabilityIds) ? pickPixelPlan(msg) : pickAeroPlan(msg);
  };

  return {
    async planTour(input: PlannerInput) {
      await wait();
      return planFor(input.userMessage, input.capabilities.map((c) => c.id));
    },
    async revisePlan(input) {
      await wait();
      return input.currentPlan;
    },
    async runAgent(input: AgentInput): Promise<AgentReplyResult> {
      await wait();
      const capIds = input.capabilities.map((c) => c.id);
      const forPixel = isPixelForge(capIds);
      if (looksLikeTourRequest(input.userMessage)) {
        const plan = planFor(input.userMessage, capIds);
        if (plan.steps.length === 0) {
          return {
            kind: "chat",
            reply: plan.cannotProceedReason ?? "I can't do that from this screen.",
          };
        }
        return {
          kind: "tour",
          reply: forPixel
            ? "Sure — highlighting the menu path now."
            : "Sure — walking you through it now.",
          plan,
        };
      }
      return { kind: "chat", reply: chatAnswer(input.userMessage, forPixel) };
    },
  };
}
