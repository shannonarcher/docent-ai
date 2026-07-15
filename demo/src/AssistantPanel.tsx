import * as React from "react";
import { useJoyrideRenderer, useTour } from "ai-joyride/react";
import type { PlannerResult } from "ai-joyride";

export function AssistantPanel({ onClearKey }: { onClearKey: () => void }) {
  const [prompt, setPrompt] = React.useState(
    "Issue an 8130-3 for this pump with EASA dual release. My inspector authorization is IA-12345.",
  );
  const [transcript, setTranscript] = React.useState<
    Array<{ role: "user" | "assistant"; text: string }>
  >([]);

  const { renderer, element } = useJoyrideRenderer();
  const tour = useTour({ renderer });

  const send = async () => {
    const message = prompt.trim();
    if (!message) return;
    setTranscript((t) => [...t, { role: "user", text: message }]);
    const result: PlannerResult = await tour.ask({ prompt: message });
    if (!result.ok) {
      setTranscript((t) => [
        ...t,
        { role: "assistant", text: `I can't run that tour: ${result.plan.cannotProceedReason ?? result.reason}` },
      ]);
      return;
    }
    if (result.plan.cannotProceedReason) {
      setTranscript((t) => [
        ...t,
        { role: "assistant", text: result.plan.cannotProceedReason! },
      ]);
      return;
    }
    setTranscript((t) => [
      ...t,
      {
        role: "assistant",
        text: `Here's a ${result.plan.steps.length}-step tour for **${result.plan.intent}**. Follow the highlights.`,
      },
    ]);
  };

  return (
    <aside className="flex h-screen w-[380px] flex-col border-l border-slate-200 bg-white">
      <header className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <div>
          <div className="text-xs uppercase tracking-widest text-slate-500">Assistant</div>
          <div className="text-sm font-semibold">AeroTag AI</div>
        </div>
        <button
          onClick={onClearKey}
          className="text-xs text-slate-500 underline hover:text-slate-900"
        >
          Clear key
        </button>
      </header>

      <div className="flex-1 space-y-3 overflow-y-auto p-4 text-sm">
        <StoryPanel />
        {transcript.map((m, i) => (
          <div
            key={i}
            className={`rounded-md p-2 ${
              m.role === "user"
                ? "bg-slate-100"
                : "border border-slate-200 bg-white"
            }`}
          >
            <div className="text-[10px] uppercase tracking-widest text-slate-500">
              {m.role}
            </div>
            <div className="whitespace-pre-wrap">{m.text}</div>
          </div>
        ))}
        {tour.isPlanning && (
          <div className="rounded-md border border-slate-200 bg-white p-2 text-slate-500">
            Planning tour…
          </div>
        )}
        {tour.state.name === "running" && tour.plan && (
          <div className="rounded-md border border-slate-200 bg-white p-2 text-slate-600">
            Step {tour.state.index + 1} of {tour.plan.steps.length}
          </div>
        )}
        {tour.state.name === "completed" && (
          <div className="rounded-md border border-emerald-200 bg-emerald-50 p-2 text-emerald-800">
            Tour complete. Nice work.
          </div>
        )}
        {tour.state.name === "failed" && (
          <div className="rounded-md border border-red-200 bg-red-50 p-2 text-red-800">
            Tour failed: {tour.state.reason}
          </div>
        )}
      </div>

      <div className="border-t border-slate-200 p-3">
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          className="h-24 w-full rounded-md border border-slate-300 p-2 text-sm"
        />
        <div className="mt-2 flex justify-end gap-2">
          <button
            onClick={() => tour.cancel("user")}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-xs"
          >
            Cancel tour
          </button>
          <button
            onClick={send}
            disabled={tour.isPlanning}
            className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-40"
          >
            Ask
          </button>
        </div>
      </div>

      {element}
    </aside>
  );
}

function StoryPanel() {
  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
      <div className="mb-1 font-semibold text-slate-900">Scenario</div>
      You are <strong>James Whitaker</strong>, a newly authorized inspector at <em>Precision Rotors</em>, an FAA
      Part-145 repair station. A technician has just completed an overhaul of a Hartzell HC-C2YR fuel pump. You need
      to issue an <strong>FAA Form 8130-3</strong> with <strong>EASA dual release</strong>, referencing the work
      order in Block 12 and signing with your inspector authorization. You've never done one in this system.
      <div className="mt-2 text-slate-500">
        Ask the assistant to walk you through it — the tour will highlight each real control on the page.
      </div>
    </div>
  );
}
