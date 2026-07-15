# ai-joyride

**AI-planned, capability-scoped guided tours for React apps, rendered with [react-joyride].**

A user asks *"how do I issue an 8130-3 for this pump with EASA dual release?"* and your app runs a live tour that highlights the actual controls, in the actual order, in the actual UI they're looking at. The model never invents CSS selectors — it can only reference UI capabilities you've registered.

Provider-agnostic. Any OpenAI-compatible endpoint works out of the box (Anthropic and OpenAI models via [OpenRouter], plus Groq / Together / local Ollama). Native adapters can be added without changing consumer code.

## The idea

The library is three cooperating pieces:

1. **A capability registry** — each product capability (e.g. `workorder.issue_8130`) is declared with its natural-language intents, prerequisites, and permissions.
2. **`<Guidable>` semantic UI actions** — components wrap the real controls with a stable id and a short description, so the planner can reference them by name instead of by selector.
3. **A tour engine** — takes the LLM's plan, waits for each element to mount (handles portals/modals), drives react-joyride to highlight it, and advances when the app fires the completion event.

The LLM's job is to map the user's message onto the registry it's given. If it references an id that's not in the registry, the plan is rejected before a single tooltip appears.

## Install

```sh
pnpm add ai-joyride react-joyride zod
```

## Quickstart

```tsx
import { AIJoyrideProvider, Guidable, useCapability, useJoyrideRenderer, useTour } from "ai-joyride/react";
import { createOpenAICompatClient } from "ai-joyride/openai-compat";

const client = createOpenAICompatClient({
  apiKey: import.meta.env.VITE_OPENROUTER_KEY, // demo pattern only — see BYOK note
  model: "anthropic/claude-sonnet-5",
  referer: window.location.origin,
  title: "My app",
});

export function App() {
  return (
    <AIJoyrideProvider client={client} getCurrentRoute={() => location.pathname}>
      <Capabilities />
      <WorkOrder />
      <Assistant />
    </AIJoyrideProvider>
  );
}

function Capabilities() {
  useCapability({
    id: "workorder.issue_8130",
    name: "Issue an FAA 8130-3 authorized release certificate",
    description: "Generate and sign an 8130-3 for a completed work order.",
    intents: ["issue 8130", "8130-3 dual release", "release to service"],
    requiredPermission: "inspector.authorized",
  });
  return null;
}

function WorkOrder() {
  return (
    <Guidable
      as="button"
      id="workorder.actions.open"
      description="Opens the Actions menu on the work order."
      kind="click"
      completionEvent="workorder.menu.opened"
    >
      <button onClick={openMenu}>Actions ▾</button>
    </Guidable>
  );
}

function Assistant() {
  const { renderer, element } = useJoyrideRenderer();
  const tour = useTour({ renderer });
  return (
    <>
      <button onClick={() => tour.ask({ prompt: "issue an 8130-3 with EASA dual release" })}>
        Ask
      </button>
      {element}
    </>
  );
}
```

## API

### `<AIJoyrideProvider client onEvent getCurrentRoute getCurrentContext getUserRole>`

Wires an `LLMClient`, a capability/action registry, and a completion event bus into the tree.

### `useCapability(cap: Capability)`

Registers a product capability with the planner. Include `intents` (short natural-language phrases), optional `requiredPermission`, and `prerequisites` (other capability ids).

### `<Guidable id description kind route completionEvent>`

Wraps a real control with a stable id. The engine resolves it via a ref (preferred) and falls back to `[data-guide-id="..."]`. If you provide `completionEvent`, the engine waits for `bus.emit(completionEvent)` before advancing.

### `useJoyrideRenderer()`

Lazy-loads react-joyride and returns `{ renderer, element }`. The renderer is driven by the engine; you place `{element}` once in the tree.

### `useTour({ renderer })`

Returns `{ ask, cancel, advance, state, plan, lastRejection, isPlanning }`. Call `ask({ prompt, context? })` to plan + start the tour.

### `LLMClient`

```ts
interface LLMClient {
  planTour(input: PlannerInput, opts?: { signal?: AbortSignal }): Promise<TourPlan>;
}
```

The library ships one adapter (`ai-joyride/openai-compat`) and any other adapter is a thin object with a single method. Anthropic-native, OpenAI-native, and Gemini-native adapters can be added without touching consumers.

## BYOK is a demo affordance

The `AeroTag` demo takes the user's OpenRouter key in the browser, stores it in `sessionStorage` (or `localStorage` if they opt in), and calls OpenRouter directly. **Don't ship that in production.** In real apps, put the key behind a server-side proxy and give the client either a short-lived token or the ability to call your proxy.

## Running the demo

```sh
pnpm install
pnpm demo
# open http://localhost:5173
```

You'll be asked for an OpenRouter key on first load. The demo scenario:

> You are **James Whitaker**, a newly authorized inspector at *Precision Rotors*, an FAA Part-145 repair station. A technician has finished an overhaul on a Hartzell HC-C2YR fuel pump. Issue an FAA Form 8130-3 with EASA dual release, referencing the work order in Block 12, signed with your inspector authorization number.

Ask the assistant panel: *"Issue an 8130-3 for this pump with EASA dual release. My inspector authorization is IA-12345."* — the tour highlights each control in order.

Try an off-story request (*"delete this work order"*) and the planner returns `cannotProceedReason` instead of starting anything, because no delete capability is registered.

## Adding a provider

Implement `LLMClient` for the wire format you need. The planner's job is done by `buildPlannerMessages(input)` — feed those messages into your provider's `chat.completions` (or equivalent), request JSON that conforms to `tourPlanJsonSchema`, and validate with `tourPlanSchema`.

```ts
import type { LLMClient } from "ai-joyride";
import { buildPlannerMessages, tourPlanJsonSchema, tourPlanSchema } from "ai-joyride";

export function createAnthropicClient(opts: { apiKey: string; model: string }): LLMClient {
  return {
    async planTour(input, callOpts) {
      const messages = buildPlannerMessages(input);
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        signal: callOpts?.signal,
        headers: {
          "x-api-key": opts.apiKey,
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          model: opts.model,
          max_tokens: 2048,
          system: messages[0]!.content,
          messages: [{ role: "user", content: messages[1]!.content }],
          tools: [
            {
              name: "emit_tour_plan",
              description: "Emit the final TourPlan.",
              input_schema: tourPlanJsonSchema,
            },
          ],
          tool_choice: { type: "tool", name: "emit_tour_plan" },
        }),
      });
      const json = await res.json();
      const raw = json.content.find((b: any) => b.type === "tool_use")?.input;
      return tourPlanSchema.parse(raw);
    },
  };
}
```

## Development

```sh
pnpm install
pnpm typecheck
pnpm build
pnpm demo
```

## License

MIT.

[react-joyride]: https://react-joyride.com
[OpenRouter]: https://openrouter.ai
