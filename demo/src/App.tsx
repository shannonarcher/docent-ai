import * as React from "react";
import {
  AIJoyrideProvider,
  useActions,
  useCapability,
} from "ai-joyride/react";
import { createOpenAICompatClient } from "ai-joyride/openai-compat";
import { createLocalStorageTourStore, type LLMClient, type TourStore } from "ai-joyride";

import { ByokModal, clearByok, loadByok, saveByok, type ByokConfig } from "./ByokModal";
import { AssistantPanel } from "./AssistantPanel";
import { WorkOrderView } from "./aerotag/WorkOrder";
import { capabilities as aerotagCapabilities, guidableActions as aerotagActions, workOrder } from "./aerotag/data";
import { PixelForge } from "./pixelforge/PixelForge";
import {
  capabilities as pixelforgeCapabilities,
  guidableActions as pixelforgeActions,
} from "./pixelforge/data";
import { createMockClient } from "./mockClient";

const isMock =
  typeof window !== "undefined" && new URLSearchParams(window.location.search).has("mock");

type Route = "aerotag" | "pixelforge";

export function App() {
  const [byok, setByok] = React.useState<ByokConfig | null>(() => loadByok());
  const [route, setRoute] = React.useState<Route>(() => {
    if (typeof window === "undefined") return "aerotag";
    const initial = new URLSearchParams(window.location.search).get("app");
    return initial === "pixelforge" ? "pixelforge" : "aerotag";
  });

  const changeRoute = (r: Route) => {
    setRoute(r);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("app", r);
      window.history.replaceState(null, "", url.toString());
    }
  };

  if (isMock) {
    return (
      <ConfiguredApp
        byok={{ apiKey: "mock", model: "mock", persist: false }}
        onClearKey={() => {}}
        route={route}
        onRoute={changeRoute}
      />
    );
  }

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

  return (
    <ConfiguredApp
      byok={byok}
      onClearKey={() => { clearByok(); setByok(null); }}
      route={route}
      onRoute={changeRoute}
    />
  );
}

function ConfiguredApp({
  byok,
  onClearKey,
  route,
  onRoute,
}: {
  byok: ByokConfig;
  onClearKey: () => void;
  route: Route;
  onRoute: (r: Route) => void;
}) {
  const client = React.useMemo<LLMClient>(
    () =>
      isMock
        ? createMockClient()
        : createOpenAICompatClient({
            apiKey: byok.apiKey,
            model: byok.model,
            referer: typeof window !== "undefined" ? window.location.origin : undefined,
            title: "ai-joyride demo",
          }),
    [byok.apiKey, byok.model],
  );

  const store = React.useMemo<TourStore>(() => createLocalStorageTourStore(), []);

  return (
    <AIJoyrideProvider
      client={client}
      store={store}
      getCurrentRoute={() => (route === "aerotag" ? "/workorders/WO-3391" : "/pixelforge")}
      getCurrentContext={() =>
        route === "aerotag"
          ? {
              app: "aerotag",
              workOrderId: workOrder.id,
              component: workOrder.component,
              userAuthorized: true,
            }
          : {
              app: "pixelforge",
              hasImage: true,
              activeLayer: "Adjustments",
            }
      }
      getUserRole={() => (route === "aerotag" ? "inspector.authorized" : "editor")}
    >
      {route === "aerotag" ? <AeroTagRegistrar /> : <PixelForgeRegistrar />}
      <div className="flex min-h-screen">
        <SideNav route={route} onRoute={onRoute} />
        <main className="flex-1 overflow-hidden">
          {route === "aerotag" ? <WorkOrderView /> : <PixelForge />}
        </main>
        <AssistantPanel onClearKey={onClearKey} appName={route} />
      </div>
    </AIJoyrideProvider>
  );
}

function AeroTagRegistrar() {
  for (const cap of aerotagCapabilities) {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    useCapability(cap);
  }
  useActions(aerotagActions);
  return null;
}

function PixelForgeRegistrar() {
  for (const cap of pixelforgeCapabilities) {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    useCapability(cap);
  }
  useActions(pixelforgeActions);
  return null;
}

function SideNav({ route, onRoute }: { route: Route; onRoute: (r: Route) => void }) {
  return (
    <nav className="w-56 border-r border-slate-200 bg-white p-4 text-sm">
      <div className="mb-4 text-lg font-semibold">ai-joyride</div>
      <div className="mb-2 text-xs uppercase tracking-widest text-slate-400">Demos</div>
      <ul className="space-y-1">
        <NavItem
          label="AeroTag (Part-145)"
          active={route === "aerotag"}
          onClick={() => onRoute("aerotag")}
        />
        <NavItem
          label="PixelForge (image editor)"
          active={route === "pixelforge"}
          onClick={() => onRoute("pixelforge")}
        />
      </ul>
    </nav>
  );
}

function NavItem({
  label,
  active,
  onClick,
}: {
  label: string;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <li>
      <button
        onClick={onClick}
        className={`w-full rounded-md px-2 py-1.5 text-left ${
          active ? "bg-slate-900 text-white" : "text-slate-700 hover:bg-slate-100"
        }`}
      >
        {label}
      </button>
    </li>
  );
}
