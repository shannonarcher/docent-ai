import * as React from "react";
import { Guidable } from "ai-joyride/react";
import { workOrder } from "./data";
import { useAeroTagBus } from "./bus";

type ReleaseForm = {
  formType: "8130-3" | "internal" | null;
  dualRelease: "none" | "EASA" | "TCCA";
  block12: string;
  block14aApproved: boolean;
  authNumber: string;
  signed: boolean;
};

const initialForm: ReleaseForm = {
  formType: null,
  dualRelease: "none",
  block12: "",
  block14aApproved: false,
  authNumber: "",
  signed: false,
};

export function WorkOrderView() {
  const bus = useAeroTagBus();
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [form, setForm] = React.useState<ReleaseForm>(initialForm);
  const [issued, setIssued] = React.useState<string | null>(null);

  const update = <K extends keyof ReleaseForm>(k: K, v: ReleaseForm[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
  };

  const openMenu = () => {
    setMenuOpen(true);
    bus.emit("workorder.menu.opened");
  };
  const openDialog = () => {
    setDialogOpen(true);
    setMenuOpen(false);
    bus.emit("workorder.release.dialog.opened");
  };
  const chooseForm = (t: "8130-3" | "internal") => {
    update("formType", t);
    bus.emit("release.form.selected", t);
  };
  const toggleEasa = () => {
    update("dualRelease", form.dualRelease === "EASA" ? "none" : "EASA");
    bus.emit("release.dual.easa.toggled");
  };
  const updateBlock12 = (v: string) => {
    update("block12", v);
    if (v.length > 3) bus.emit("release.block12.filled");
  };
  const approve14a = () => {
    update("block14aApproved", true);
    bus.emit("release.block14a.approved");
  };
  const updateAuth = (v: string) => {
    update("authNumber", v);
    if (v.length >= 3) bus.emit("release.auth.entered");
  };
  const sign = () => {
    if (!form.formType || !form.block14aApproved || !form.authNumber) return;
    update("signed", true);
    bus.emit("release.signed");
  };
  const issue = () => {
    if (!form.signed) return;
    setIssued(`8130-${Math.floor(Math.random() * 9000 + 1000)}`);
    setDialogOpen(false);
    bus.emit("release.issued");
  };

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
            as="button"
            id="workorder.actions.open"
            description="Opens the Actions menu on this work order."
            kind="click"
            completionEvent="workorder.menu.opened"
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            <button onClick={openMenu} className="w-full">Actions ▾</button>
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
                  onClick={openDialog}
                  className="block w-full px-4 py-2 text-left text-sm hover:bg-slate-50"
                >
                  Issue release certificate…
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
        <Card label="Status" value={issued ? `Released · ${issued}` : workOrder.status} tone={issued ? "success" : "warn"} />
        <Card label="Arrival" value={workOrder.arrival} />
        <Card label="Component condition" value="Post-overhaul, bench-tested" />
      </section>

      <section className="mt-8 rounded-lg border border-slate-200 bg-white p-4 text-sm">
        <div className="font-medium">Overhaul summary</div>
        <p className="mt-1 text-slate-600">
          Disassembled, inspected, and reassembled per Hartzell CMM 61-01-25 Rev 6. Flow test within limits.
          Ready for release.
        </p>
      </section>

      {dialogOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-6">
          <div className="w-full max-w-xl rounded-lg bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Issue release certificate</h2>
              <button
                onClick={() => setDialogOpen(false)}
                className="text-sm text-slate-500 hover:text-slate-800"
              >
                Close
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <div className="text-xs font-medium uppercase tracking-wide text-slate-500">Form type</div>
                <Guidable
                  as="div"
                  id="release.form.select"
                  description="Choose between FAA Form 8130-3 and an internal-only release."
                  kind="select"
                  completionEvent="release.form.selected"
                >
                  <div className="mt-2 flex gap-2">
                    <RadioChip
                      selected={form.formType === "8130-3"}
                      onClick={() => chooseForm("8130-3")}
                      label="FAA 8130-3"
                    />
                    <RadioChip
                      selected={form.formType === "internal"}
                      onClick={() => chooseForm("internal")}
                      label="Internal only"
                    />
                  </div>
                </Guidable>
              </div>

              <div>
                <div className="text-xs font-medium uppercase tracking-wide text-slate-500">Dual release</div>
                <Guidable
                  as="div"
                  id="release.dual.easa"
                  description="Toggle EASA dual release. Requires an authorized inspector."
                  kind="click"
                  completionEvent="release.dual.easa.toggled"
                >
                  <button
                    onClick={toggleEasa}
                    className={`mt-2 rounded-md border px-3 py-1.5 text-sm ${
                      form.dualRelease === "EASA"
                        ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                        : "border-slate-300 bg-white"
                    }`}
                  >
                    {form.dualRelease === "EASA" ? "EASA ✓" : "EASA"}
                  </button>
                </Guidable>
              </div>

              <div>
                <label className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Block 12 — remarks
                </label>
                <Guidable
                  as="div"
                  id="release.block12.remarks"
                  description="Free-text remarks. Reference the work-order id."
                  kind="type"
                  completionEvent="release.block12.filled"
                >
                  <textarea
                    value={form.block12}
                    onChange={(e) => updateBlock12(e.target.value)}
                    className="mt-1 h-20 w-full rounded-md border border-slate-300 p-2 text-sm"
                    placeholder={`Ref W/O ${workOrder.id}`}
                  />
                </Guidable>
              </div>

              <div>
                <div className="text-xs font-medium uppercase tracking-wide text-slate-500">Block 14a — status</div>
                <Guidable
                  as="div"
                  id="release.block14a.status"
                  description="Mark the item Approved for Return to Service."
                  kind="click"
                  completionEvent="release.block14a.approved"
                >
                  <button
                    onClick={approve14a}
                    className={`mt-2 rounded-md border px-3 py-1.5 text-sm ${
                      form.block14aApproved
                        ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                        : "border-slate-300 bg-white"
                    }`}
                  >
                    {form.block14aApproved ? "Approved for Return to Service ✓" : "Approved for Return to Service"}
                  </button>
                </Guidable>
              </div>

              <div>
                <label className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Inspector authorization number (Block 13)
                </label>
                <Guidable
                  as="div"
                  id="release.auth.number"
                  description="The inspector's authorization number, e.g. IA-12345."
                  kind="type"
                  completionEvent="release.auth.entered"
                >
                  <input
                    value={form.authNumber}
                    onChange={(e) => updateAuth(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 p-2 text-sm"
                    placeholder="e.g. IA-12345"
                  />
                </Guidable>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Guidable
                  as="span"
                  id="release.sign"
                  description="Sign the certificate. Requires form type, 14a approval, and authorization number."
                  kind="click"
                  completionEvent="release.signed"
                >
                  <button
                    onClick={sign}
                    disabled={!form.formType || !form.block14aApproved || !form.authNumber}
                    className="rounded-md border border-slate-300 px-3 py-2 text-sm disabled:opacity-40"
                  >
                    {form.signed ? "Signed ✓" : "Sign"}
                  </button>
                </Guidable>
                <Guidable
                  as="span"
                  id="release.confirm"
                  description="Finalise and issue the certificate."
                  kind="click"
                  completionEvent="release.issued"
                >
                  <button
                    onClick={issue}
                    disabled={!form.signed}
                    className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
                  >
                    Issue certificate
                  </button>
                </Guidable>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Card({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "success" | "warn";
}) {
  const toneCls =
    tone === "success"
      ? "border-emerald-300 bg-emerald-50 text-emerald-900"
      : tone === "warn"
        ? "border-amber-300 bg-amber-50 text-amber-900"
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
      className={`rounded-md border px-3 py-1.5 text-sm ${
        selected ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white"
      }`}
    >
      {label}
    </button>
  );
}
