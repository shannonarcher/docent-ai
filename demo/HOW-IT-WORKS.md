# How AeroTag wires up ai-joyride

This walkthrough follows the code in this `demo/` folder end to end. It's the shortest path from "the user types a question" to "a real control in the DOM gets a spotlight." Read it with the source open — every section names the file and function.

The wiring has five moving parts:

1. **Declare capabilities and actions** — the things a user can do in this product, and the UI controls they map to (`src/data.ts`). Capabilities go through `useCapability` and actions through `useActions` — both at the app root, so the planner always sees the full manifest even when a control is behind a closed dialog.
2. **Wrap real controls with `<Guidable>`** — attach a DOM ref for each registered action id, so the engine can locate and highlight it when its turn comes (`src/WorkOrder.tsx`).
3. **Configure the provider** — hand ai-joyride an `LLMClient` and a `TourStore` (`src/App.tsx`).
4. **Drive the tour from the assistant** — ask, revise, save, replay (`src/AssistantPanel.tsx`).
5. **BYOK** — collect the API key in the browser and never route it through a server (`src/ByokModal.tsx`).

## 1. Declare capabilities

A **capability** is a product-level action the user might want to perform, described in the terms *they* would use. It is not a UI control. It's the intent the LLM matches against.

```ts
// src/data.ts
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
      "release to service",
      "issue authorized release certificate",
      "return this to service",
    ],
    requiredPermission: "inspector.authorized",
    prerequisites: ["workorder.opened"],
  },
];
```

The `intents` array is the small handful of natural-language phrases you'd expect users to type. The planner sees the capability list plus these intents when it decides what the user is asking for.

Capabilities are registered into the tree with `useCapability(cap)`:

```tsx
// src/App.tsx
function CapabilityRegistrar() {
  for (const cap of capabilities) {
    useCapability(cap);
  }
  return null;
}
```

If you add a new capability, that's the entire product-side change — you don't touch the LLM prompt.

## 2. Wrap real controls with `<Guidable>`

The chat that inspired this library called out the guardrail: **the LLM must never invent selectors**. Instead, the app exposes a catalog of UI actions, each with a stable id and a short description. The planner can only reference ids from that catalog; any other id causes the plan to be rejected before a tooltip is drawn.

`<Guidable>` is how you register a real control:

```tsx
// src/WorkOrder.tsx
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
```

Three things happen here:

- The wrapper registers `workorder.actions.open` in the registry with its description and the `kind` of interaction — the LLM sees the description when it plans.
- A ref is stored so the engine can locate the actual DOM node when it's time to highlight.
- `completionEvent="workorder.menu.opened"` tells the engine to wait for the app to emit that event on the completion bus before advancing. That's the mechanism the chat's "wait for element and app state, not next-click" idea relies on.

The app emits the completion event from its handler:

```ts
// src/WorkOrder.tsx
const openMenu = () => {
  setMenuOpen(true);
  bus.emit("workorder.menu.opened");
};
```

`bus` comes from `useAeroTagBus()` (thin wrapper over `useAIJoyride().bus` in `src/bus.ts`). The engine `waitFor`s on the same string and moves on the moment it fires.

The three flows share the Actions menu and each has its own dialog: **Issue an 8130-3** (nine steps, form type / dual release / Block 12 / Block 14a / auth / sign / issue), **Log a nonroutine finding** (six steps, ATA chapter / severity / description / save), and **Return to technician** (four steps, reason / send back). Same registry, same engine — the planner routes to the right one based on how the user phrases the ask.

## 3. Configure the provider

`AIJoyrideProvider` glues an `LLMClient` (planner), a `TourStore` (saved tours), and some context callbacks together. It also creates the internal registry and completion event bus.

```tsx
// src/App.tsx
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

const store = React.useMemo<TourStore>(() => createLocalStorageTourStore(), []);

return (
  <AIJoyrideProvider
    client={client}
    store={store}
    getCurrentRoute={() => "/workorders/WO-3391"}
    getCurrentContext={() => ({
      workOrderId: workOrder.id,
      component: workOrder.component,
      userAuthorized: true,
    })}
    getUserRole={() => "inspector.authorized"}
  >
    …
  </AIJoyrideProvider>
);
```

A few things worth flagging:

- **`client`** is the only piece that talks to the LLM. Swap it for a native Anthropic adapter, an OpenAI-native adapter, a server-side proxy — anything that implements `LLMClient` — and the rest of the app is unchanged.
- **`store`** is optional. Pass one and `useTour().saveCurrent(...)` starts working; leave it off and the save/replay buttons in the panel gracefully no-op.
- **`getCurrentRoute` / `getCurrentContext` / `getUserRole`** are the hooks that let the planner adapt. Their return values are shipped along with the user's message and let the model make context-aware decisions ("the user is on a work order, they're authorized, they have permission").

## 4. Drive the tour from the assistant

The assistant panel is where the full loop lives. Every affordance in the panel maps to a single `useTour(...)` method.

```tsx
// src/AssistantPanel.tsx
const { renderer, element } = useJoyrideRenderer();
const tour = useTour({ renderer });
const savedTours = useSavedTours();
```

`useJoyrideRenderer()` lazy-loads react-joyride and returns `{ renderer, element }`. The `renderer` object is what the engine drives (advance to step N, highlight this element, finish). The `element` is the JSX you drop into the tree once — that's the actual react-joyride overlay.

### Ask

```tsx
const result = await tour.ask({ prompt: message });
```

Internally:

1. Any in-flight tour is cancelled.
2. The registry snapshot (capabilities + actions) is captured.
3. The planner sends a system prompt plus a compact table of capability ids/intents and action ids/descriptions to the LLM, requesting JSON matching the `TourPlan` schema.
4. The response is Zod-validated, then every `actionId` in every step is cross-checked against the registry.
5. If it passes, the engine starts running the plan: wait for element → highlight via joyride → wait for the step's completion event → advance.

Any failure at step 4 sets `cannotProceedReason` and no highlights are drawn. Off-story prompts like *"delete this work order"* land here — the model correctly returns a refusal because no `workorder.delete` capability exists.

### Revise

Two flavors, same function:

```tsx
await tour.revise({ instruction: "Also toggle TCCA dual release before signing." });
// or
await tour.revise({ instruction: "Rephrase this in plainer language.", focusStepIndex: 2 });
```

The whole-plan revise sends the current `TourPlan` back to the LLM with the change instruction. The per-step revise adds a hard constraint: "return every other step exactly as-is; only modify step N". Both go through the same schema check and the same registry-id guardrail — the reviser is not allowed to introduce a new action id that isn't registered.

Under the hood this is `revisePlan()` on the adapter; not every provider adapter has to support it, and consumers should feature-detect. `createOpenAICompatClient` does.

### Save

```tsx
await tour.saveCurrent({ name, description });
```

Writes the current plan to the `TourStore`. The store implementation in this demo is `createLocalStorageTourStore()`, which serialises a `SavedTour[]` to `localStorage`. A real app implements `TourStore` against its own database — the interface is `list / get / save / delete / subscribe?`.

### Replay

```tsx
const result = await tour.replay({ saved });
```

Replay skips the LLM entirely. It validates the saved plan's `actionId`s against the *current* registry:

- If everything still exists, the plan runs verbatim — the fast, cheap, deterministic path.
- If a control has been renamed or removed since save time, the promise resolves with `{ ok: false, reason: "registry_drift:..." }`. The demo tells the user *"the UI has changed since you saved it"* and offers to re-plan; the API also accepts an `onDriftReplan` callback if you want to do it silently.

That's the loop: **ask → run → save**, then **replay → (drift?) → revise → save again**.

## 5. BYOK

The BYOK modal is the *demo's* pattern for getting an OpenRouter key without a backend. It exists to make the demo self-service; it is not the shape of a real production integration.

```ts
// src/ByokModal.tsx
export function saveByok(config: ByokConfig) {
  const value = JSON.stringify(config);
  if (config.persist) {
    localStorage.setItem(STORAGE_KEY, value);
    sessionStorage.removeItem(STORAGE_KEY);
  } else {
    sessionStorage.setItem(STORAGE_KEY, value);
    localStorage.removeItem(STORAGE_KEY);
  }
}
```

Two storage modes: `sessionStorage` by default (cleared when the tab closes), `localStorage` if the user opts in. The key is loaded in `App.tsx`, passed to `createOpenAICompatClient`, and used as an `Authorization: Bearer` header on requests going browser → OpenRouter directly.

The clear-key button at the top-right of the assistant panel calls `clearByok()`, which wipes both storages and remounts the modal.

**Do not ship this pattern.** In production, put the key behind a server-side proxy so the browser never sees it. `LLMClient` is the seam that makes that swap trivial — replace `createOpenAICompatClient` with an adapter that hits your proxy, and no consumer code changes.

## Where things live

| Concern | File | What it does |
| --- | --- | --- |
| Capability registry | `src/data.ts`, `src/App.tsx` (`CapabilityRegistrar`) | Declares & registers `workorder.issue_8130` |
| Guidable controls | `src/WorkOrder.tsx` | Nine `<Guidable>` wrappers for the release-certificate flow |
| Completion events | `src/bus.ts`, `src/WorkOrder.tsx` | App emits, engine waits |
| LLM adapter | `src/App.tsx` (via `createOpenAICompatClient`) | Any OpenAI-compatible endpoint |
| Saved tours | `src/App.tsx` (`createLocalStorageTourStore`), `src/AssistantPanel.tsx` | List, replay, delete |
| Assistant loop | `src/AssistantPanel.tsx` | `ask` / `revise` / `save` / `replay` UI |
| BYOK | `src/ByokModal.tsx`, `src/App.tsx` | Demo-only key entry |

## Adding a new tour to the demo

Say you want to also support "add a technician to this work order":

1. Add a `Capability` in `src/data.ts` with `intents` like `["add technician", "assign a tech"]`.
2. Register the relevant real controls in the UI with `<Guidable>` — button to open the picker, the picker itself, the confirm button.
3. Emit completion events (`bus.emit("workorder.tech.added")`) from your handlers where appropriate.
4. That's it. No prompt changes, no adapter changes. The next time the user asks *"add another technician"* the planner sees the new capability and the new actions, and returns a tour that uses them.

This is the payoff of the semantic layer: the LLM is doing pattern matching over your registered capabilities, not scraping the DOM.
