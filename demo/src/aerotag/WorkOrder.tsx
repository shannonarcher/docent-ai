import * as React from "react";
import { Guidable } from "ai-joyride/react";
import { workOrder } from "./data";
import { useAeroTagBus } from "../bus";

type ReleaseForm = {
  formType: "8130-3" | "internal" | null;
  dualRelease: "none" | "EASA" | "TCCA";
  block12: string;
  block14aApproved: boolean;
  authNumber: string;
  signed: boolean;
};

type FindingForm = {
  ataChapter: string;
  severity: "" | "minor" | "major" | "critical";
  description: string;
};

type ReturnForm = {
  reason: string;
};

const initialRelease: ReleaseForm = {
  formType: null,
  dualRelease: "none",
  block12: "",
  block14aApproved: false,
  authNumber: "",
  signed: false,
};

const initialFinding: FindingForm = { ataChapter: "", severity: "", description: "" };
const initialReturn: ReturnForm = { reason: "" };

export function WorkOrderView() {
  const bus = useAeroTagBus();
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [dialog, setDialog] = React.useState<"release" | "finding" | "return" | null>(null);
  const [release, setRelease] = React.useState<ReleaseForm>(initialRelease);
  const [finding, setFinding] = React.useState<FindingForm>(initialFinding);
  const [returnForm, setReturnForm] = React.useState<ReturnForm>(initialReturn);
  const [issued, setIssued] = React.useState<string | null>(null);
  const [findings, setFindings] = React.useState<FindingForm[]>([]);
  const [returned, setReturned] = React.useState<string | null>(null);

  const openMenu = () => {
    setMenuOpen(true);
    bus.emit("workorder.menu.opened");
  };
  const openRelease = () => {
    setDialog("release");
    setMenuOpen(false);
    bus.emit("workorder.release.dialog.opened");
  };
  const openFinding = () => {
    setDialog("finding");
    setMenuOpen(false);
    bus.emit("workorder.finding.dialog.opened");
  };
  const openReturn = () => {
    setDialog("return");
    setMenuOpen(false);
    bus.emit("workorder.return.dialog.opened");
  };

  // Release-flow handlers
  const chooseForm = (t: "8130-3" | "internal") => {
    setRelease((f) => ({ ...f, formType: t }));
    bus.emit("release.form.selected", t);
  };
  const toggleEasa = () => {
    setRelease((f) => ({ ...f, dualRelease: f.dualRelease === "EASA" ? "none" : "EASA" }));
    bus.emit("release.dual.easa.toggled");
  };
  const updateBlock12 = (v: string) => {
    setRelease((f) => ({ ...f, block12: v }));
    if (v.length > 3) bus.emit("release.block12.filled");
  };
  const approve14a = () => {
    setRelease((f) => ({ ...f, block14aApproved: true }));
    bus.emit("release.block14a.approved");
  };
  const updateAuth = (v: string) => {
    setRelease((f) => ({ ...f, authNumber: v }));
    if (v.length >= 3) bus.emit("release.auth.entered");
  };
  const sign = () => {
    if (!release.formType || !release.block14aApproved || !release.authNumber) return;
    setRelease((f) => ({ ...f, signed: true }));
    bus.emit("release.signed");
  };
  const issue = () => {
    if (!release.signed) return;
    setIssued(`8130-${Math.floor(Math.random() * 9000 + 1000)}`);
    setDialog(null);
    bus.emit("release.issued");
  };

  // Finding-flow handlers
  const updateAta = (v: string) => {
    setFinding((f) => ({ ...f, ataChapter: v }));
    if (v.length >= 4) bus.emit("finding.ata.entered");
  };
  const chooseSeverity = (s: "minor" | "major" | "critical") => {
    setFinding((f) => ({ ...f, severity: s }));
    bus.emit("finding.severity.selected", s);
  };
  const updateDesc = (v: string) => {
    setFinding((f) => ({ ...f, description: v }));
    if (v.length > 6) bus.emit("finding.description.filled");
  };
  const saveFinding = () => {
    if (!finding.ataChapter || !finding.severity || !finding.description) return;
    setFindings((list) => [...list, finding]);
    setFinding(initialFinding);
    setDialog(null);
    bus.emit("finding.saved");
  };

  // Return-flow handlers
  const updateReason = (v: string) => {
    setReturnForm({ reason: v });
    if (v.length > 4) bus.emit("return.reason.filled");
  };
  const confirmReturn = () => {
    if (!returnForm.reason) return;
    setReturned(returnForm.reason);
    setReturnForm(initialReturn);
    setDialog(null);
    bus.emit("return.sent");
  };

  const status = returned
    ? "Returned to technician"
    : issued
      ? `Released · ${issued}`
      : "Awaiting release";

  return (
    <div className="p-8">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <div className="text-xs uppercase tracking-widest text-slate-500">Work order</div>
          <h1 className="text-2xl font-semibold">{workOrder.id} — {workOrder.component}</h1>
          <div className="mt-1 text-sm text-slate-600">
            P/N {workOrder.partNumber} · S/N {workOrder.serial} · Technician {workOrder.technician}
          </div>
        </div>
        <div className="relative">
          <Guidable
            as="span"
            id="workorder.actions.open"
            description="Opens the Actions menu on this work order."
            kind="click"
            completionEvent="workorder.menu.opened"
          >
            <button
              onClick={openMenu}
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              Actions ▾
            </button>
          </Guidable>
          {menuOpen && (
            <div className="absolute right-0 z-10 mt-2 w-64 overflow-hidden rounded-md border border-slate-200 bg-white shadow-lg">
              <Guidable
                as="div"
                id="workorder.release.open"
                description="Menu item that opens the Issue Release Certificate dialog."
                kind="click"
                completionEvent="workorder.release.dialog.opened"
              >
                <button
                  onClick={openRelease}
                  className="block w-full px-4 py-2 text-left text-sm hover:bg-slate-50"
                >
                  Issue release certificate…
                </button>
              </Guidable>
              <Guidable
                as="div"
                id="workorder.finding.open"
                description="Menu item that opens the Log Finding dialog."
                kind="click"
                completionEvent="workorder.finding.dialog.opened"
              >
                <button
                  onClick={openFinding}
                  className="block w-full px-4 py-2 text-left text-sm hover:bg-slate-50"
                >
                  Log nonroutine finding…
                </button>
              </Guidable>
              <Guidable
                as="div"
                id="workorder.return.open"
                description="Menu item that opens the Return to Technician dialog."
                kind="click"
                completionEvent="workorder.return.dialog.opened"
              >
                <button
                  onClick={openReturn}
                  className="block w-full px-4 py-2 text-left text-sm hover:bg-slate-50"
                >
                  Return to technician…
                </button>
              </Guidable>
              <button
                onClick={() => setMenuOpen(false)}
                className="block w-full border-t border-slate-100 px-4 py-2 text-left text-sm text-slate-500 hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </header>

      <section className="grid grid-cols-3 gap-4">
        <Card
          label="Status"
          value={status}
          tone={issued ? "success" : returned ? "danger" : "warn"}
        />
        <Card label="Arrival" value={workOrder.arrival} />
        <Card label="Findings" value={findings.length ? `${findings.length} logged` : "None"} />
      </section>

      <section className="mt-8 rounded-lg border border-slate-200 bg-white p-4 text-sm">
        <div className="font-medium">Overhaul summary</div>
        <p className="mt-1 text-slate-600">
          Disassembled, inspected, and reassembled per Hartzell CMM 61-01-25 Rev 6. Flow test within limits.
          Ready for release.
        </p>
        {findings.length > 0 && (
          <ul className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-xs">
            {findings.map((f, i) => (
              <li key={i} className="rounded-md bg-slate-50 p-2">
                <span className="font-mono text-slate-500">ATA {f.ataChapter}</span> ·{" "}
                <span className="uppercase text-slate-500">{f.severity}</span> · {f.description}
              </li>
            ))}
          </ul>
        )}
        {returned && (
          <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-2 text-xs text-amber-800">
            Returned to technician: {returned}
          </div>
        )}
      </section>

      {dialog === "release" && (
        <Modal title="Issue release certificate" onClose={() => setDialog(null)}>
          <div className="space-y-4">
            <Field label="Form type">
              <Guidable
                as="div"
                id="release.form.select"
                description="Choose between FAA Form 8130-3 and an internal-only release."
                kind="select"
                completionEvent="release.form.selected"
              >
                <div className="flex gap-2">
                  <RadioChip
                    selected={release.formType === "8130-3"}
                    onClick={() => chooseForm("8130-3")}
                    label="FAA 8130-3"
                  />
                  <RadioChip
                    selected={release.formType === "internal"}
                    onClick={() => chooseForm("internal")}
                    label="Internal only"
                  />
                </div>
              </Guidable>
            </Field>

            <Field label="Dual release">
              <Guidable
                as="span"
                id="release.dual.easa"
                description="Toggle EASA dual release."
                kind="click"
                completionEvent="release.dual.easa.toggled"
              >
                <button
                  onClick={toggleEasa}
                  className={`rounded-md border px-3 py-1.5 text-sm ${
                    release.dualRelease === "EASA"
                      ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                      : "border-slate-300 bg-white"
                  }`}
                >
                  {release.dualRelease === "EASA" ? "EASA ✓" : "EASA"}
                </button>
              </Guidable>
            </Field>

            <Field label="Block 12 — remarks">
              <Guidable
                as="div"
                id="release.block12.remarks"
                description="Free-text remarks. Reference the work-order id."
                kind="type"
                completionEvent="release.block12.filled"
              >
                <textarea
                  value={release.block12}
                  onChange={(e) => updateBlock12(e.target.value)}
                  className="h-20 w-full rounded-md border border-slate-300 p-2 text-sm"
                  placeholder={`Ref W/O ${workOrder.id}`}
                />
              </Guidable>
            </Field>

            <Field label="Block 14a — status">
              <Guidable
                as="span"
                id="release.block14a.status"
                description="Mark the item Approved for Return to Service."
                kind="click"
                completionEvent="release.block14a.approved"
              >
                <button
                  onClick={approve14a}
                  className={`rounded-md border px-3 py-1.5 text-sm ${
                    release.block14aApproved
                      ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                      : "border-slate-300 bg-white"
                  }`}
                >
                  {release.block14aApproved ? "Approved for Return to Service ✓" : "Approved for Return to Service"}
                </button>
              </Guidable>
            </Field>

            <Field label="Inspector authorization number (Block 13)">
              <Guidable
                as="div"
                id="release.auth.number"
                description="The inspector's authorization number, e.g. IA-12345."
                kind="type"
                completionEvent="release.auth.entered"
              >
                <input
                  value={release.authNumber}
                  onChange={(e) => updateAuth(e.target.value)}
                  className="w-full rounded-md border border-slate-300 p-2 text-sm"
                  placeholder="e.g. IA-12345"
                />
              </Guidable>
            </Field>

            <DialogActions>
              <Guidable
                as="span"
                id="release.sign"
                description="Sign the certificate."
                kind="click"
                completionEvent="release.signed"
              >
                <button
                  onClick={sign}
                  disabled={!release.formType || !release.block14aApproved || !release.authNumber}
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm disabled:opacity-40"
                >
                  {release.signed ? "Signed ✓" : "Sign"}
                </button>
              </Guidable>
              <Guidable
                as="span"
                id="release.confirm"
                description="Issue the certificate."
                kind="click"
                completionEvent="release.issued"
              >
                <button
                  onClick={issue}
                  disabled={!release.signed}
                  className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
                >
                  Issue certificate
                </button>
              </Guidable>
            </DialogActions>
          </div>
        </Modal>
      )}

      {dialog === "finding" && (
        <Modal title="Log nonroutine finding" onClose={() => setDialog(null)}>
          <div className="space-y-4">
            <Field label="ATA chapter">
              <Guidable
                as="div"
                id="finding.ata.chapter"
                description="ATA chapter, e.g. 29-11 for hydraulics."
                kind="type"
                completionEvent="finding.ata.entered"
              >
                <input
                  value={finding.ataChapter}
                  onChange={(e) => updateAta(e.target.value)}
                  className="w-full rounded-md border border-slate-300 p-2 text-sm"
                  placeholder="e.g. 29-11"
                />
              </Guidable>
            </Field>

            <Field label="Severity">
              <Guidable
                as="div"
                id="finding.severity"
                description="Severity: minor, major, or critical."
                kind="select"
                completionEvent="finding.severity.selected"
              >
                <div className="flex gap-2">
                  {(["minor", "major", "critical"] as const).map((s) => (
                    <RadioChip
                      key={s}
                      selected={finding.severity === s}
                      onClick={() => chooseSeverity(s)}
                      label={s}
                    />
                  ))}
                </div>
              </Guidable>
            </Field>

            <Field label="Description">
              <Guidable
                as="div"
                id="finding.description"
                description="Free-text description of the finding."
                kind="type"
                completionEvent="finding.description.filled"
              >
                <textarea
                  value={finding.description}
                  onChange={(e) => updateDesc(e.target.value)}
                  className="h-24 w-full rounded-md border border-slate-300 p-2 text-sm"
                  placeholder="Corrosion pitting on impeller housing…"
                />
              </Guidable>
            </Field>

            <DialogActions>
              <Guidable
                as="span"
                id="finding.save"
                description="Save the finding."
                kind="click"
                completionEvent="finding.saved"
              >
                <button
                  onClick={saveFinding}
                  disabled={!finding.ataChapter || !finding.severity || !finding.description}
                  className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
                >
                  Save finding
                </button>
              </Guidable>
            </DialogActions>
          </div>
        </Modal>
      )}

      {dialog === "return" && (
        <Modal title="Return to technician" onClose={() => setDialog(null)}>
          <div className="space-y-4">
            <Field label="Reason for return">
              <Guidable
                as="div"
                id="return.reason"
                description="Reason the work is being returned to the technician."
                kind="type"
                completionEvent="return.reason.filled"
              >
                <textarea
                  value={returnForm.reason}
                  onChange={(e) => updateReason(e.target.value)}
                  className="h-24 w-full rounded-md border border-slate-300 p-2 text-sm"
                  placeholder="Torque values not recorded on the shop traveller…"
                />
              </Guidable>
            </Field>

            <DialogActions>
              <Guidable
                as="span"
                id="return.confirm"
                description="Send it back."
                kind="click"
                completionEvent="return.sent"
              >
                <button
                  onClick={confirmReturn}
                  disabled={!returnForm.reason}
                  className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
                >
                  Send back
                </button>
              </Guidable>
            </DialogActions>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-6">
      <div className="w-full max-w-xl rounded-lg bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button
            onClick={onClose}
            className="text-sm text-slate-500 hover:text-slate-800"
          >
            Close
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-2">{children}</div>
    </div>
  );
}

function DialogActions({ children }: { children: React.ReactNode }) {
  return <div className="flex items-center justify-end gap-2 pt-2">{children}</div>;
}

function Card({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "success" | "warn" | "danger";
}) {
  const toneCls =
    tone === "success"
      ? "border-emerald-300 bg-emerald-50 text-emerald-900"
      : tone === "warn"
        ? "border-amber-300 bg-amber-50 text-amber-900"
        : tone === "danger"
          ? "border-red-300 bg-red-50 text-red-900"
          : "border-slate-200 bg-white text-slate-900";
  return (
    <div className={`rounded-lg border p-4 ${toneCls}`}>
      <div className="text-xs uppercase tracking-widest text-slate-500">{label}</div>
      <div className="mt-1 font-medium">{value}</div>
    </div>
  );
}

function RadioChip({
  selected,
  onClick,
  label,
}: {
  selected: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-md border px-3 py-1.5 text-sm capitalize ${
        selected ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white"
      }`}
    >
      {label}
    </button>
  );
}
