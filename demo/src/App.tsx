import * as React from "react";
import {
  AIJoyrideProvider,
  useCapability,
} from "ai-joyride/react";
import { createOpenAICompatClient } from "ai-joyride/openai-compat";
import type { LLMClient } from "ai-joyride";

import { ByokModal, clearByok, loadByok, saveByok, type ByokConfig } from "./ByokModal";
import { AssistantPanel } from "./AssistantPanel";
import { WorkOrderView } from "./WorkOrder";
import { capabilities, workOrder } from "./data";

export function App() {
  const [byok, setByok] = React.useState<ByokConfig | null>(() => loadByok());

  if (!byok) {
    return (
      <ByokModal
        onSave={(cfg) => {
          saveByok(cfg);
          setByok(cfg);
        }}
      />
    );
  }

  return <ConfiguredApp byok={byok} onClearKey={() => { clearByok(); setByok(null); }} />;
}

function ConfiguredApp({ byok, onClearKey }: { byok: ByokConfig; onClearKey: () => void }) {
  const client = React.useMemo<LLMClient>(
    () =>
      createOpenAICompatClient({
        apiKey: byok.apiKey,
        model: byok.model,
        referer: typeof window !== "undefined" ? window.location.origin : undefined,
        title: "AeroTag demo",
      }),
    [byok.apiKey, byok.model],
  );

  return (
    <AIJoyrideProvider
      client={client}
      getCurrentRoute={() => "/workorders/WO-3391"}
      getCurrentContext={() => ({
        workOrderId: workOrder.id,
        component: workOrder.component,
        userAuthorized: true,
      })}
      getUserRole={() => "inspector.authorized"}
    >
      <CapabilityRegistrar />
      <div className="flex min-h-screen">
        <SideNav />
        <main className="flex-1">
          <WorkOrderView />
        </main>
        <AssistantPanel onClearKey={onClearKey} />
      </div>
    </AIJoyrideProvider>
  );
}

function CapabilityRegistrar() {
  for (const cap of capabilities) {
    // hook per capability — the array is stable
    // eslint-disable-next-line react-hooks/rules-of-hooks
    useCapability(cap);
  }
  return null;
}

function SideNav() {
  return (
    <nav className="w-56 border-r border-slate-200 bg-white p-4 text-sm">
      <div className="mb-4 text-lg font-semibold">AeroTag</div>
      <div className="mb-2 text-xs uppercase tracking-widest text-slate-400">Precision Rotors</div>
      <ul className="space-y-1">
        <NavItem label="Work orders" active count={12} />
        <NavItem label="Components" />
        <NavItem label="Technicians" />
        <NavItem label="Certificates" />
      </ul>
    </nav>
  );
}

function NavItem({ label, active, count }: { label: string; active?: boolean; count?: number }) {
  return (
    <li>
      <div
        className={`flex items-center justify-between rounded-md px-2 py-1.5 ${
          active ? "bg-slate-900 text-white" : "text-slate-700 hover:bg-slate-100"
        }`}
      >
        <span>{label}</span>
        {typeof count === "number" && (
          <span
            className={`rounded-full px-2 text-xs ${
              active ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"
            }`}
          >
            {count}
          </span>
        )}
      </div>
    </li>
  );
}
