import type { Capability, GuidableAction } from "ai-joyride";

export const guidableActions: GuidableAction[] = [
  {
    id: "workorder.actions.open",
    capabilityId: "workorder.issue_8130",
    description: "Opens the Actions menu on this work order.",
    kind: "click",
    completionEvent: "workorder.menu.opened",
  },
  {
    id: "workorder.release.open",
    capabilityId: "workorder.issue_8130",
    description: "Menu item that opens the Issue Release Certificate dialog. Only visible after the Actions menu is open.",
    kind: "click",
    completionEvent: "workorder.release.dialog.opened",
  },
  {
    id: "release.form.select",
    capabilityId: "workorder.issue_8130",
    description: "Radio buttons to select between FAA Form 8130-3 and an internal-only release.",
    kind: "select",
    completionEvent: "release.form.selected",
  },
  {
    id: "release.dual.easa",
    capabilityId: "workorder.issue_8130",
    description: "Toggle EASA dual release. Requires an authorized inspector.",
    kind: "click",
    completionEvent: "release.dual.easa.toggled",
  },
  {
    id: "release.block12.remarks",
    capabilityId: "workorder.issue_8130",
    description: "Block 12 remarks textarea. Reference the work-order id here.",
    kind: "type",
    completionEvent: "release.block12.filled",
  },
  {
    id: "release.block14a.status",
    capabilityId: "workorder.issue_8130",
    description: "Block 14a status. Mark the item Approved for Return to Service.",
    kind: "click",
    completionEvent: "release.block14a.approved",
  },
  {
    id: "release.auth.number",
    capabilityId: "workorder.issue_8130",
    description: "Inspector authorization number (Block 13).",
    kind: "type",
    completionEvent: "release.auth.entered",
  },
  {
    id: "release.sign",
    capabilityId: "workorder.issue_8130",
    description: "Sign the certificate. Requires form type, 14a approval, and authorization number.",
    kind: "click",
    completionEvent: "release.signed",
  },
  {
    id: "release.confirm",
    capabilityId: "workorder.issue_8130",
    description: "Finalise and issue the certificate.",
    kind: "click",
    completionEvent: "release.issued",
  },

  // Log-a-finding flow
  {
    id: "workorder.finding.open",
    capabilityId: "workorder.log_finding",
    description: "Menu item that opens the Log Finding dialog. Only visible after the Actions menu is open.",
    kind: "click",
    completionEvent: "workorder.finding.dialog.opened",
  },
  {
    id: "finding.ata.chapter",
    capabilityId: "workorder.log_finding",
    description: "ATA chapter for the finding (e.g. 29-11 for hydraulic system).",
    kind: "type",
    completionEvent: "finding.ata.entered",
  },
  {
    id: "finding.severity",
    capabilityId: "workorder.log_finding",
    description: "Severity of the finding: minor, major, or critical.",
    kind: "select",
    completionEvent: "finding.severity.selected",
  },
  {
    id: "finding.description",
    capabilityId: "workorder.log_finding",
    description: "Free-text description of what was found.",
    kind: "type",
    completionEvent: "finding.description.filled",
  },
  {
    id: "finding.save",
    capabilityId: "workorder.log_finding",
    description: "Save the finding against this work order.",
    kind: "click",
    completionEvent: "finding.saved",
  },

  // Return-to-technician flow
  {
    id: "workorder.return.open",
    capabilityId: "workorder.return_to_technician",
    description: "Menu item that opens the Return to Technician dialog. Only visible after the Actions menu is open.",
    kind: "click",
    completionEvent: "workorder.return.dialog.opened",
  },
  {
    id: "return.reason",
    capabilityId: "workorder.return_to_technician",
    description: "Reason the work is being returned to the technician.",
    kind: "type",
    completionEvent: "return.reason.filled",
  },
  {
    id: "return.confirm",
    capabilityId: "workorder.return_to_technician",
    description: "Confirm and send the work order back to the technician.",
    kind: "click",
    completionEvent: "return.sent",
  },
];

export const workOrder = {
  id: "WO-3391",
  component: "Hartzell HC-C2YR fuel pump",
  partNumber: "025-24471",
  serial: "4471",
  arrival: "2026-07-10",
  technician: "M. Osgood",
  status: "Awaiting release",
};

export const capabilities: Capability[] = [
  {
    id: "workorder.issue_8130",
    name: "Issue an FAA Form 8130-3 authorized release certificate",
    description:
      "Generate and sign an 8130-3 for a completed work order, optionally with dual release (EASA/TCCA).",
    intents: [
      "issue 8130",
      "issue an 8130-3",
      "8130-3 dual release",
      "issue authorized release certificate",
      "certify this for return to service",
      "file the release paperwork",
    ],
    requiredPermission: "inspector.authorized",
    prerequisites: ["workorder.opened"],
    parameters: {
      dualRelease: { type: "string", description: "Dual release target (EASA, TCCA, or none)" },
      inspectorAuthNumber: { type: "string", description: "Inspector authorization number for Block 13" },
    },
  },
  {
    id: "workorder.log_finding",
    name: "Log a nonroutine finding (squawk) against this work order",
    description:
      "Record a nonroutine finding discovered during inspection: ATA chapter, severity, and description. Does not release the item.",
    intents: [
      "log a squawk",
      "log a nonroutine finding",
      "record a finding",
      "add a discrepancy",
      "note damage on this component",
      "found corrosion, add a finding",
    ],
    requiredPermission: "inspector.authorized",
    prerequisites: ["workorder.opened"],
    parameters: {
      ataChapter: { type: "string", description: "ATA chapter (e.g. '29-11')" },
      severity: { type: "string", description: "minor | major | critical" },
      description: { type: "string", description: "Free-text description of the finding" },
    },
  },
  {
    id: "workorder.return_to_technician",
    name: "Return the work order to the technician for rework",
    description:
      "Reject the work as presented and send it back to the technician with a reason. Does not issue any release.",
    intents: [
      "return to technician",
      "send back for rework",
      "reject this and send it back",
      "kick this back to the tech",
      "not ready, needs rework",
    ],
    requiredPermission: "inspector.authorized",
    prerequisites: ["workorder.opened"],
    parameters: {
      reason: { type: "string", description: "Free-text reason for return" },
    },
  },
];
