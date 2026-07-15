# docent-ai

> **do·cent** /ˈdoʊ·sənt/ (noun) — a knowledgeable guide who walks you through an exhibit and explains what you're looking at, adapting to what you ask. From Latin *docent-*, "teaching."

**`docent-ai`** is a library for React apps that turns natural-language questions like *"how do I issue an 8130-3 for this pump?"* or *"brighten this image a bit"* into live, in-app tours that spotlight the actual controls, in the correct order, in the UI the user is looking at.

The LLM doesn't invent selectors. It only references a catalog of capabilities and UI actions that your app registers up front. The runtime waits for each control to appear in the DOM, highlights it with [react-joyride], and advances when your app fires a completion event.

You bring the LLM. You bring the UI. Docent is the guide.

---

## What it looks like

<p align="center">
  <em>The user types <strong>"brighten this a bit"</strong> and gets walked through Image → Adjustments → Exposure → the slider → Apply — with a natural chat reply in front and analytics events behind.</em>
</p>

## What it is

Three cooperating pieces:

1. **A capability + action registry.** You declare what your product can do (`workorder.issue_8130`, `image.exposure`) with a few example user phrasings, and you wrap real controls with `<Guidable id="…">` so the planner knows what to reference by name. The LLM never sees selectors.
2. **A chat-first agent.** Every user message returns either `kind: "chat"` (a normal conversational reply) or `kind: "tour"` (a reply *plus* a structured `TourPlan`). The plan is Zod-validated and cross-checked against the registry before it runs — any hallucinated action id is rejected.
3. **A runtime.** Waits for the target to mount (handles portals and modals via `MutationObserver`), tells [react-joyride] to spotlight it, and advances when your app emits the step's completion event — not when the user clicks "Next".

The library is provider-agnostic. Ships with an OpenAI-compatible adapter that works out of the box with OpenRouter, Groq, Together, OpenAI, and any local endpoint that speaks `chat/completions`.

## Install

```sh
pnpm add docent-ai react-joyride zod
```

Peer deps: `react`, `react-dom`, `react-joyride`.

## 60-second quickstart

```tsx
import {
  DocentProvider, Guidable, useActions, useCapability,
  useJoyrideRenderer, useTour,
} from "docent-ai/react";
import { createOpenAICompatClient } from "docent-ai/openai-compat";

const client = createOpenAICompatClient({
  apiKey: import.meta.env.VITE_OPENROUTER_KEY,   // demo pattern — see BYOK note
  model: "anthropic/claude-sonnet-5",
  referer: window.location.origin,
  title: "My app",
});

export function App() {
  return (
    <DocentProvider client={client} getCurrentRoute={() => location.pathname}>
      <Registry />
      <WorkOrder />
      <Assistant />
    </DocentProvider>
  );
}

function Registry() {
  useCapability({
    id: "workorder.issue_8130",
    name: "Issue an FAA 8130-3 authorized release certificate",
    description: "Generate and sign an 8130-3 for a completed work order.",
    intents: ["issue 8130", "release to service", "certify this"],
  });
  useActions([
    { id: "workorder.actions.open", description: "Opens the Actions menu.",
      kind: "click", completionEvent: "workorder.menu.opened" },
    // …
  ]);
  return null;
}

function WorkOrder() {
  return (
    <Guidable as="span" id="workorder.actions.open"
              description="Opens the Actions menu."
              kind="click" completionEvent="workorder.menu.opened">
      <button onClick={openMenu}>Actions ▾</button>
    </Guidable>
  );
}

function Assistant() {
  const { renderer, element } = useJoyrideRenderer();
  const tour = useTour({ renderer });
  return (
    <>
      <button onClick={() => tour.chat({ prompt: "issue an 8130-3" })}>
        Ask
      </button>
      {element}
    </>
  );
}
```

That's the whole loop: **declare capabilities → wrap real controls → ask a question**.

## API at a glance

| | |
|---|---|
| `<DocentProvider client store onEvent getCurrentRoute getCurrentContext getUserRole>` | Wires the LLM, saved-tour store, and context callbacks into the tree. |
| `useCapability(cap)` | Registers a product capability the LLM can match user intent to. |
| `useAction(a)` / `useActions(as)` | Declares UI actions statically so the planner sees them even before their controls mount. |
| `<Guidable id description kind completionEvent placement>` | Wraps a real control and attaches its DOM ref to the registered action. |
| `useJoyrideRenderer()` | Lazy-loads react-joyride and returns `{ renderer, element }`. |
| `useTour({ renderer })` | Returns `{ chat, ask, revise, replay, saveCurrent, cancel, state, plan, isPlanning, isRevising }`. |
| `useSavedTours()` | List / delete tours in the configured `TourStore`. |
| `createOpenAICompatClient({ apiKey, model, baseUrl?, referer?, title? })` | Any OpenAI-compatible endpoint (OpenRouter, Groq, Together, OpenAI, Ollama). |
| `createLocalStorageTourStore()` | Reference `TourStore` for the demo. Swap in your own backend in real apps. |

## The four verbs

**`chat(prompt)`** is chat-first. The LLM decides whether to answer conversationally or launch a tour. Every response is one of `{ kind: "chat", reply }` or `{ kind: "tour", reply, plan }`.

**`ask(prompt)`** forces the LLM to build a tour directly. Useful for a "Guide me through this" button or a slash-command.

**`revise(instruction, focusStepIndex?)`** takes the current plan back to the LLM with an edit ("also toggle EASA dual release", or "rephrase this step in plainer language"). The reviser is bound by the same registry guardrail.

**`replay(saved)`** runs a `SavedTour` verbatim without hitting the LLM. Instant, deterministic, offline. Falls back to re-planning if the UI has drifted since the tour was saved.

## Bring your own key (BYOK) — demo only

The demo takes the user's OpenRouter key in the browser, stores it in session/localStorage, and calls OpenRouter directly. **Don't do this in production.** Put the key behind a server-side proxy — the `LLMClient` interface is the exact seam that makes that swap a one-line change in your app.

## Run the demos

```sh
pnpm install
pnpm demo
# open http://localhost:5173
```

Two sample apps switchable in the left nav:

- **AeroTag** — an FAA Part-145 repair station work-order screen. Three tour-worthy flows share the same Actions menu: *issue an 8130-3 release*, *log a nonroutine finding*, and *return the work order to the technician*. The planner routes by how you phrase the ask.
- **PixelForge** — a Photoshop-style raster editor mock with 20+ registered capabilities across File / Image / Layer / Select / Filter menus, plus layer blend mode, opacity, and add-mask. Every action just fires a toast — but the tour finds the exact menu path.

Add `?mock` to the URL to run offline against a canned LLM client — handy for screencasts, CI, and playing without a key.

## Roadmap

Docent's core value isn't the tour — it's that your product now has a **structured, machine-readable interface contract**. Everything on this roadmap consumes the same registry.

### Near-term

- **Right-click "ask about this"** — a floating context menu that seeds the assistant with *"How do I use \<control name\>?"* pre-scoped to whatever the user right-clicked on. The registered `description` becomes the LLM's ground truth for the answer.
- **Analytics event bus** — `<DocentProvider onEvent={…}>` already emits a typed stream (`planning_started`, `plan_ready`, `plan_rejected`, `step_started`, `step_completed`, `step_failed`, `tour_completed`, `tour_cancelled`). Ship a first-party sink for GA / PostHog / Segment / a plain webhook, plus a small dashboard component that summarises:
  - Which capabilities users are asking about (and which they *can't* find on their own)
  - Which steps fail most often (a great discoverability / copy problem detector)
  - Time-to-completion per capability
  - Off-topic prompts that returned `cannotProceedReason` — a running list of feature-request candidates the LLM has already pre-labelled
- **Persistent tour store adapters** — Postgres, Firestore, Supabase, and a `zustand`-based adapter for local-only apps.
- **Native provider adapters** — Anthropic's Messages API and Google's Gemini API. Same `LLMClient` shape; consumers switch by replacing one line.
- **Preflight validation** — a CI-friendly script that walks your registry and confirms every declared `completionEvent` is actually emitted somewhere, and every `<Guidable>` id has a matching manifest entry.

### Medium-term

- **Right-click "record a tour"** — an author mode where a product manager clicks through a workflow and Docent records it as a `SavedTour`, complete with LLM-generated instruction text they can edit. Sharable link. No developer time required to add a canned tour.
- **`kind: "execute"` mode** — for steps the app trusts the assistant to perform on the user's behalf (with a confirm step for anything destructive). Same registry, same guardrails, but the runtime clicks the button instead of pointing at it.
- **Semantic search over saved tours** — an embeddings adapter so that *"how did we do this last time?"* surfaces a matching saved tour before hitting the LLM.
- **Multi-surface renderers** — the engine is renderer-agnostic. Ship a native `Popover` renderer for people who want to drop react-joyride, plus a "chat only" renderer that just narrates the tour without spotlights.
- **First-class vector-search intents** — instead of matching user phrases against `intents: string[]` with substring hints in the prompt, embed the intent list once at registry time and let the planner do cheap similarity match before it ever calls the LLM.

### Long-term (the vision from the chat this started as)

- **Wiki generation** — every capability already has `name`, `description`, and a linked step list. That's a documentation article, minus the writing. Ship a `docent-ai/wiki` package that renders it, keeps it linked to the capability id, and flags drift when the workflow changes.
- **In-app courses / practice mode** — string capabilities together into learning modules where the user is asked to complete a real task; the runtime observes application events to know they actually did it. Flight-simulator for your product.
- **Product dashboards keyed by capability** — replace "page views" with "capability adoption": eligible users, discovered, attempted, completed, help-request rate. Analytics stops being about pages and starts being about *what people are trying to do*.

The unifying abstraction isn't "tour" or "help article" — it's a **product capability with explainable, executable, and measurable workflows**.

## How Docent fits with react-joyride

react-joyride is the visual layer (spotlight, tooltip, arrow). Docent owns everything else — the LLM contract, the plan schema, the element-waiting engine, completion events, save/revise/replay, provider adapters. If you ever want a different visual treatment, replace the renderer; the rest of your app is untouched.

## Adding a provider

Anything that speaks `chat/completions` works via the built-in adapter — just point `baseUrl` at it. To add a native provider (Anthropic Messages, Gemini, a proxy):

```ts
import type { LLMClient } from "docent-ai";
import { buildPlannerMessages, tourPlanJsonSchema, tourPlanSchema } from "docent-ai";

export function createAnthropicClient(opts: { apiKey: string; model: string }): LLMClient {
  return {
    async planTour(input, callOpts) {
      const [system, user] = buildPlannerMessages(input);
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
          system: system.content,
          messages: [{ role: "user", content: user.content }],
          tools: [{
            name: "emit_tour_plan",
            description: "Emit the final TourPlan.",
            input_schema: tourPlanJsonSchema,
          }],
          tool_choice: { type: "tool", name: "emit_tour_plan" },
        }),
      });
      const json = await res.json();
      const input_ = json.content.find((b: any) => b.type === "tool_use")?.input;
      return tourPlanSchema.parse(input_);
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
