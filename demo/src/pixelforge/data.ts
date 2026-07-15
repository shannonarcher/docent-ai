import type { Capability, GuidableAction } from "ai-joyride";

export const capabilities: Capability[] = [
  {
    id: "image.exposure",
    name: "Adjust exposure of the active layer",
    description: "Open Image → Adjustments → Exposure and change stops/offset/gamma.",
    intents: [
      "increase exposure",
      "brighten the image",
      "make it darker",
      "adjust exposure",
      "fix underexposed photo",
    ],
  },
  {
    id: "image.levels",
    name: "Apply a Levels adjustment",
    description: "Open the Levels dialog to rebalance shadows/midtones/highlights.",
    intents: ["adjust levels", "fix contrast", "reset black point", "expand tonal range"],
  },
  {
    id: "image.curves",
    name: "Apply a Curves adjustment",
    description: "Open Curves to adjust the tone curve.",
    intents: ["curves adjustment", "s-curve for contrast", "lift the shadows"],
  },
  {
    id: "image.hue_saturation",
    name: "Adjust hue and saturation",
    description: "Open Hue/Saturation to shift color or desaturate.",
    intents: [
      "desaturate",
      "make it black and white",
      "boost the saturation",
      "shift the hue",
      "recolor the image",
    ],
  },
  {
    id: "image.color_balance",
    name: "Adjust color balance",
    description: "Warm or cool the image via shadow/midtone/highlight balance.",
    intents: ["warm the image up", "cool it down", "adjust color balance", "add teal to shadows"],
  },
  {
    id: "layer.add_mask",
    name: "Add a mask to the active layer",
    description: "Add a raster mask so parts of the layer can be hidden non-destructively.",
    intents: ["mask this layer", "add a layer mask", "hide part of this layer", "non-destructively hide"],
  },
  {
    id: "layer.duplicate",
    name: "Duplicate the active layer",
    description: "Make a copy of the active layer.",
    intents: ["duplicate the layer", "copy this layer", "make a copy of the layer"],
  },
  {
    id: "layer.delete",
    name: "Delete the active layer",
    description: "Remove the active layer from the document.",
    intents: ["delete the layer", "remove this layer", "get rid of this layer"],
  },
  {
    id: "layer.blend_mode.multiply",
    name: "Set blend mode to Multiply",
    description: "Change the active layer's blend mode to Multiply.",
    intents: ["set blend mode to multiply", "darken via blend", "multiply this layer"],
  },
  {
    id: "layer.blend_mode.screen",
    name: "Set blend mode to Screen",
    description: "Change the active layer's blend mode to Screen.",
    intents: ["set blend mode to screen", "lighten via blend", "screen this layer"],
  },
  {
    id: "layer.opacity",
    name: "Change layer opacity",
    description: "Adjust the opacity slider on the active layer.",
    intents: ["fade this layer", "reduce layer opacity", "make it more transparent"],
  },
  {
    id: "filter.gaussian_blur",
    name: "Apply Gaussian Blur",
    description: "Open Filter → Blur → Gaussian Blur.",
    intents: ["blur this", "gaussian blur", "soften the image", "add blur"],
  },
  {
    id: "filter.unsharp_mask",
    name: "Sharpen with Unsharp Mask",
    description: "Open Filter → Sharpen → Unsharp Mask.",
    intents: ["sharpen this", "unsharp mask", "make it sharper"],
  },
  {
    id: "filter.noise_reduction",
    name: "Reduce noise",
    description: "Open Filter → Noise → Reduce Noise.",
    intents: ["reduce grain", "denoise", "clean up the noise"],
  },
  {
    id: "select.subject",
    name: "Select the subject",
    description: "Auto-detect and select the subject of the image.",
    intents: ["select the subject", "auto-select", "mask out the subject"],
  },
  {
    id: "select.color_range",
    name: "Select by color range",
    description: "Open Select → Color Range to pick pixels by color.",
    intents: ["select by color", "color range", "pick all the red pixels"],
  },
  {
    id: "transform.crop",
    name: "Crop the image",
    description: "Use the Crop tool to crop the canvas.",
    intents: ["crop this", "trim the edges", "cut off the border"],
  },
  {
    id: "transform.rotate",
    name: "Rotate the canvas",
    description: "Rotate the canvas 90° clockwise / counter-clockwise / 180°.",
    intents: ["rotate 90", "turn it sideways", "flip landscape"],
  },
  {
    id: "export.png",
    name: "Export as PNG",
    description: "Export the current document as a PNG.",
    intents: ["save as png", "export png", "download as png"],
  },
  {
    id: "export.jpg",
    name: "Export as JPEG",
    description: "Export the current document as a JPEG with a quality slider.",
    intents: ["save as jpg", "export jpeg", "download as jpg"],
  },
];

export const guidableActions: GuidableAction[] = [
  // Top menu bar
  { id: "menu.image", description: "The Image menu in the top menu bar.", kind: "click", completionEvent: "menu.image.opened", placement: "bottom" },
  { id: "menu.image.adjustments", capabilityId: "image.exposure", description: "The Adjustments submenu inside the Image menu.", kind: "click", completionEvent: "menu.image.adjustments.opened" },
  { id: "menu.image.adjustments.exposure", capabilityId: "image.exposure", description: "Exposure menu item, opens Exposure dialog.", kind: "click", completionEvent: "dialog.exposure.opened" },
  { id: "menu.image.adjustments.levels", capabilityId: "image.levels", description: "Levels menu item, opens Levels dialog.", kind: "click", completionEvent: "dialog.levels.opened" },
  { id: "menu.image.adjustments.curves", capabilityId: "image.curves", description: "Curves menu item, opens Curves dialog.", kind: "click", completionEvent: "dialog.curves.opened" },
  { id: "menu.image.adjustments.hue_saturation", capabilityId: "image.hue_saturation", description: "Hue/Saturation menu item, opens Hue/Saturation dialog.", kind: "click", completionEvent: "dialog.hue_saturation.opened" },
  { id: "menu.image.adjustments.color_balance", capabilityId: "image.color_balance", description: "Color Balance menu item, opens Color Balance dialog.", kind: "click", completionEvent: "dialog.color_balance.opened" },
  { id: "menu.layer", description: "The Layer menu in the top menu bar.", kind: "click", completionEvent: "menu.layer.opened", placement: "bottom" },
  { id: "menu.layer.duplicate", capabilityId: "layer.duplicate", description: "Duplicate Layer menu item.", kind: "click", completionEvent: "layer.duplicated" },
  { id: "menu.layer.delete", capabilityId: "layer.delete", description: "Delete Layer menu item.", kind: "click", completionEvent: "layer.deleted" },
  { id: "menu.layer.mask", capabilityId: "layer.add_mask", description: "Layer Mask submenu.", kind: "click", completionEvent: "menu.layer.mask.opened" },
  { id: "menu.layer.mask.reveal_all", capabilityId: "layer.add_mask", description: "Reveal All — add a white mask to the layer.", kind: "click", completionEvent: "layer.mask.added" },
  { id: "menu.select", description: "The Select menu in the top menu bar.", kind: "click", completionEvent: "menu.select.opened", placement: "bottom" },
  { id: "menu.select.subject", capabilityId: "select.subject", description: "Select Subject menu item.", kind: "click", completionEvent: "select.subject.done" },
  { id: "menu.select.color_range", capabilityId: "select.color_range", description: "Color Range menu item, opens Color Range dialog.", kind: "click", completionEvent: "dialog.color_range.opened" },
  { id: "menu.filter", description: "The Filter menu in the top menu bar.", kind: "click", completionEvent: "menu.filter.opened", placement: "bottom" },
  { id: "menu.filter.blur", capabilityId: "filter.gaussian_blur", description: "Blur submenu.", kind: "click", completionEvent: "menu.filter.blur.opened" },
  { id: "menu.filter.blur.gaussian", capabilityId: "filter.gaussian_blur", description: "Gaussian Blur menu item.", kind: "click", completionEvent: "dialog.gaussian_blur.opened" },
  { id: "menu.filter.sharpen", capabilityId: "filter.unsharp_mask", description: "Sharpen submenu.", kind: "click", completionEvent: "menu.filter.sharpen.opened" },
  { id: "menu.filter.sharpen.unsharp_mask", capabilityId: "filter.unsharp_mask", description: "Unsharp Mask menu item.", kind: "click", completionEvent: "dialog.unsharp_mask.opened" },
  { id: "menu.filter.noise", capabilityId: "filter.noise_reduction", description: "Noise submenu.", kind: "click", completionEvent: "menu.filter.noise.opened" },
  { id: "menu.filter.noise.reduce", capabilityId: "filter.noise_reduction", description: "Reduce Noise menu item.", kind: "click", completionEvent: "dialog.reduce_noise.opened" },
  { id: "menu.image.rotate", capabilityId: "transform.rotate", description: "Image Rotation submenu.", kind: "click", completionEvent: "menu.image.rotate.opened" },
  { id: "menu.image.rotate.90cw", capabilityId: "transform.rotate", description: "Rotate 90° clockwise.", kind: "click", completionEvent: "rotated.90cw" },
  { id: "menu.file", description: "The File menu.", kind: "click", completionEvent: "menu.file.opened", placement: "bottom" },
  { id: "menu.file.export", description: "Export submenu.", kind: "click", completionEvent: "menu.file.export.opened" },
  { id: "menu.file.export.png", capabilityId: "export.png", description: "Export as PNG…", kind: "click", completionEvent: "export.png.done" },
  { id: "menu.file.export.jpg", capabilityId: "export.jpg", description: "Export as JPEG…", kind: "click", completionEvent: "export.jpg.done" },

  // Left toolbar
  { id: "tool.crop", capabilityId: "transform.crop", description: "Crop tool in the left toolbar.", kind: "click", completionEvent: "tool.selected.crop" },

  // Right panel — layer properties
  { id: "layer.panel.blend_mode", description: "Blend mode dropdown at the top of the Layers panel.", kind: "select", completionEvent: "layer.panel.blend_mode.opened" },
  { id: "layer.panel.blend_mode.multiply", capabilityId: "layer.blend_mode.multiply", description: "Multiply option in the blend mode dropdown.", kind: "click", completionEvent: "layer.blend_mode.set" },
  { id: "layer.panel.blend_mode.screen", capabilityId: "layer.blend_mode.screen", description: "Screen option in the blend mode dropdown.", kind: "click", completionEvent: "layer.blend_mode.set" },
  { id: "layer.panel.opacity", capabilityId: "layer.opacity", description: "Opacity slider in the Layers panel.", kind: "type", completionEvent: "layer.opacity.changed" },
  { id: "layer.panel.mask_button", capabilityId: "layer.add_mask", description: "Add Mask button at the bottom of the Layers panel.", kind: "click", completionEvent: "layer.mask.added" },

  // Dialog controls (generic — used by many adjustment dialogs)
  { id: "dialog.apply", description: "The 'Apply' button on any open adjustment/filter dialog.", kind: "click", completionEvent: "dialog.applied" },
  { id: "dialog.cancel", description: "The 'Cancel' button on any open adjustment/filter dialog.", kind: "click", completionEvent: "dialog.cancelled" },

  // Exposure dialog specific
  { id: "dialog.exposure.stops", capabilityId: "image.exposure", description: "Exposure (stops) slider in the Exposure dialog.", kind: "type", completionEvent: "dialog.exposure.stops.changed" },

  // Hue/Sat specific
  { id: "dialog.hue_saturation.saturation", capabilityId: "image.hue_saturation", description: "Saturation slider in the Hue/Saturation dialog.", kind: "type", completionEvent: "dialog.hue_saturation.saturation.changed" },
];
