import * as React from "react";
import {
  useJoyrideRenderer,
  useSavedTours,
  useTour,
} from "ai-joyride/react";
import type { ChatTurn, SavedTour } from "ai-joyride";

type AppName = "aerotag" | "pixelforge";

export function AssistantPanel({
  onClearKey,
  appName,
}: {
  onClearKey: () => void;
  appName: AppName;
}) {
  const [prompt, setPrompt] = React.useState("");
  const [transcript, setTranscript] = React.useState<
    Array<{ role: "user" | "assistant"; text: string }>
  >([]);

  // Reset transcript when the user switches apps — the capabilities changed.
  React.useEffect(() => {
    setTranscript([]);
    setPrompt("");
  }, [appName]);

  const { renderer, element } = useJoyrideRenderer();
  const tour = useTour({ renderer });
  const savedTours = useSavedTours();

  const [saveOpen, setSaveOpen] = React.useState(false);
  const [reviseOpen, setReviseOpen] = React.useState<
    { mode: "whole" } | { mode: "step"; index: number } | null
  >(null);

  const send = async () => {
    const message = prompt.trim();
    if (!message) return;
    const historyBefore: ChatTurn[] = transcript.map((m) => ({
      role: m.role,
      content: m.text,
    }));
    setTranscript((t) => [...t, { role: "user", text: message }]);
    setPrompt("");
    const result = await tour.chat({ prompt: message, history: historyBefore });
    setTranscript((t) => [...t, { role: "assistant", text: result.reply }]);
  };

  const replayFromLibrary = async (saved: SavedTour) => {
    setTranscript((t) => [...t, { role: "user", text: `▶ Replay "${saved.name}"` }]);
    const result = await tour.replay({ saved });
    if (result.ok) {
      setTranscript((t) => [
        ...t,
        { role: "assistant", text: `Replaying "${saved.name}" (${saved.plan.steps.length} steps).` },
      ]);
    } else {
      setTranscript((t) => [
        ...t,
        {
          role: "assistant",
          text: `Couldn't replay "${saved.name}": the UI has changed since you saved it (${result.reason}). Ask me to plan a new one.`,
        },
      ]);
    }
  };

  return (
    <aside className="flex h-screen w-[420px] flex-col border-l border-slate-200 bg-white">
      <header className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <div>
          <div className="text-xs uppercase tracking-widest text-slate-500">Assistant</div>
          <div className="text-sm font-semibold">
            {appName === "aerotag" ? "AeroTag AI" : "PixelForge AI"}
          </div>
        </div>
        <button
          onClick={onClearKey}
          className="text-xs text-slate-500 underline hover:text-slate-900"
        >
          Clear key
        </button>
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto p-4 text-sm">
        <StoryPanel appName={appName} onTry={(t) => setPrompt(t)} />

        <SavedToursList
          tours={savedTours.tours}
          onReplay={replayFromLibrary}
          onDelete={(id) => void savedTours.remove(id)}
        />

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

        {(tour.isPlanning || tour.isRevising) && (
          <div className="rounded-md border border-slate-200 bg-white p-2 text-slate-500">
            {tour.isRevising ? "Revising tour…" : "Planning tour…"}
          </div>
        )}

        {tour.plan && tour.plan.steps.length > 0 && (
          <PlanEditor
            plan={tour.plan}
            currentIndex={tour.state.name === "running" ? tour.state.index : null}
            onReviseWhole={() => setReviseOpen({ mode: "whole" })}
            onReviseStep={(i) => setReviseOpen({ mode: "step", index: i })}
            onSave={() => setSaveOpen(true)}
          />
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
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send();
            }
          }}
          className="h-24 w-full rounded-md border border-slate-300 p-2 text-sm"
          placeholder="Ask the assistant… (Enter to send, Shift+Enter for newline)"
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

      {saveOpen && tour.plan && (
        <SaveDialog
          defaultName={suggestName(tour.plan.intent)}
          onCancel={() => setSaveOpen(false)}
          onSave={async ({ name, description }) => {
            await tour.saveCurrent({ name, description });
            setSaveOpen(false);
          }}
        />
      )}

      {reviseOpen && (
        <ReviseDialog
          mode={reviseOpen.mode}
          stepIndex={reviseOpen.mode === "step" ? reviseOpen.index : undefined}
          onCancel={() => setReviseOpen(null)}
          onRevise={async (instruction) => {
            const focusStepIndex = reviseOpen.mode === "step" ? reviseOpen.index : undefined;
            const result = await tour.revise({ instruction, focusStepIndex });
            setReviseOpen(null);
            if (!result.ok) {
              setTranscript((t) => [
                ...t,
                {
                  role: "assistant",
                  text: `Couldn't revise: ${result.plan.cannotProceedReason ?? result.reason}`,
                },
              ]);
            } else {
              setTranscript((t) => [
                ...t,
                {
                  role: "assistant",
                  text: `Revised. New tour has ${result.plan.steps.length} steps.`,
                },
              ]);
            }
          }}
        />
      )}

      {element}
    </aside>
  );
}

function suggestName(intent: string) {
  return intent
    .split(/[._]/g)
    .filter(Boolean)
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join(" ");
}

function StoryPanel({
  appName,
  onTry,
}: {
  appName: AppName;
  onTry: (text: string) => void;
}) {
  const aeroSuggestions = [
    "Show me how to file the FAA 8130-3 for this pump with EASA dual release, my authorization is IA-12345.",
    "I found corrosion pitting on the impeller housing — log a finding for ATA 29-11.",
    "Kick this back to the tech, the torque values aren't on the traveller.",
  ];
  const pixelSuggestions = [
    "Brighten this image a bit.",
    "Add a mask to the active layer.",
    "Set the blend mode to Multiply.",
    "Sharpen the image using Unsharp Mask.",
    "Export this as a JPEG.",
    "What can you help me with here?",
  ];
  const scenario =
    appName === "aerotag" ? (
      <>
        You are <strong>James Whitaker</strong>, a newly authorized inspector at <em>Precision Rotors</em>, an FAA
        Part-145 repair station. A technician has just completed an overhaul of a Hartzell HC-C2YR fuel pump.
        Depending on what you find, you may need to release it, log a nonroutine finding, or send it back for rework.
      </>
    ) : (
      <>
        You just opened a photo in <strong>PixelForge</strong> and you know what you want the result to look like, but
        not where the controls live. Ask the assistant in plain language — it will walk you through the actual menus.
      </>
    );
  const suggestions = appName === "aerotag" ? aeroSuggestions : pixelSuggestions;
  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
      <div className="mb-1 font-semibold text-slate-900">Scenario</div>
      {scenario}
      <div className="mt-2 text-slate-500">Try one:</div>
      <ul className="mt-1 space-y-1">
        {suggestions.map((s) => (
          <li key={s}>
            <button
              onClick={() => onTry(s)}
              className="w-full rounded-md border border-slate-200 bg-white p-1.5 text-left text-slate-700 hover:bg-slate-100"
            >
              {s}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SavedToursList({
  tours,
  onReplay,
  onDelete,
}: {
  tours: SavedTour[];
  onReplay: (t: SavedTour) => void;
  onDelete: (id: string) => void;
}) {
  if (tours.length === 0) {
    return (
      <div className="rounded-md border border-dashed border-slate-300 p-2 text-xs text-slate-500">
        No saved tours yet. Save a planned tour to see it here.
      </div>
    );
  }
  return (
    <div>
      <div className="mb-1 text-xs font-semibold uppercase tracking-widest text-slate-500">
        Saved tours
      </div>
      <ul className="space-y-1">
        {tours.map((t) => (
          <li
            key={t.id}
            className="flex items-center justify-between rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs"
          >
            <div>
              <div className="font-medium text-slate-900">{t.name}</div>
              <div className="text-[10px] text-slate-500">
                {t.plan.steps.length} steps · v{t.version} · {new Date(t.updatedAt).toLocaleDateString()}
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => onReplay(t)}
                className="rounded-md bg-slate-900 px-2 py-1 text-[10px] font-medium text-white"
              >
                Replay
              </button>
              <button
                onClick={() => onDelete(t.id)}
                className="text-[10px] text-slate-500 underline"
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function PlanEditor({
  plan,
  currentIndex,
  onReviseWhole,
  onReviseStep,
  onSave,
}: {
  plan: import("ai-joyride").TourPlan;
  currentIndex: number | null;
  onReviseWhole: () => void;
  onReviseStep: (index: number) => void;
  onSave: () => void;
}) {
  return (
    <div className="rounded-md border border-slate-200 bg-white p-2">
      <div className="flex items-center justify-between">
        <div className="text-xs font-semibold uppercase tracking-widest text-slate-500">
          Current tour
        </div>
        <div className="flex gap-2">
          <button
            onClick={onReviseWhole}
            className="rounded-md border border-slate-300 px-2 py-1 text-[10px]"
          >
            Revise with AI
          </button>
          <button
            onClick={onSave}
            className="rounded-md bg-slate-900 px-2 py-1 text-[10px] font-medium text-white"
          >
            Save
          </button>
        </div>
      </div>
      <ol className="mt-2 space-y-1">
        {plan.steps.map((s, i) => (
          <li
            key={i}
            className={`flex items-start justify-between gap-2 rounded-md px-2 py-1 text-xs ${
              i === currentIndex ? "bg-amber-50 ring-1 ring-amber-300" : "bg-slate-50"
            }`}
          >
            <div>
              <div className="font-mono text-[10px] text-slate-500">{s.actionId}</div>
              <div>{s.instruction}</div>
            </div>
            <button
              onClick={() => onReviseStep(i)}
              className="rounded-md border border-slate-300 px-2 py-0.5 text-[10px]"
            >
              Edit
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

function SaveDialog({
  defaultName,
  onSave,
  onCancel,
}: {
  defaultName: string;
  onSave: (v: { name: string; description?: string }) => void;
  onCancel: () => void;
}) {
  const [name, setName] = React.useState(defaultName);
  const [description, setDescription] = React.useState("");
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-6">
      <div className="w-full max-w-md rounded-lg bg-white p-5 shadow-xl">
        <h2 className="text-base font-semibold">Save this tour</h2>
        <label className="mt-3 block text-xs font-medium uppercase tracking-wide text-slate-500">
          Name
        </label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="mt-1 w-full rounded-md border border-slate-300 p-2 text-sm"
        />
        <label className="mt-3 block text-xs font-medium uppercase tracking-wide text-slate-500">
          Description (optional)
        </label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="mt-1 h-20 w-full rounded-md border border-slate-300 p-2 text-sm"
        />
        <div className="mt-4 flex justify-end gap-2">
          <button
            onClick={onCancel}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
          >
            Cancel
          </button>
          <button
            onClick={() => onSave({ name: name.trim(), description: description.trim() || undefined })}
            disabled={!name.trim()}
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

function ReviseDialog({
  mode,
  stepIndex,
  onRevise,
  onCancel,
}: {
  mode: "whole" | "step";
  stepIndex?: number;
  onRevise: (instruction: string) => void;
  onCancel: () => void;
}) {
  const [text, setText] = React.useState(
    mode === "whole"
      ? "Also toggle TCCA dual release before signing."
      : "Rephrase this step in plainer language.",
  );
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-6">
      <div className="w-full max-w-md rounded-lg bg-white p-5 shadow-xl">
        <h2 className="text-base font-semibold">
          {mode === "whole" ? "Revise the whole tour" : `Revise step ${(stepIndex ?? 0) + 1}`}
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          {mode === "whole"
            ? "Describe how the plan should change. The reviser stays within the same UI actions."
            : "The reviser will change ONLY this step. Every other step is kept as-is."}
        </p>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="mt-3 h-28 w-full rounded-md border border-slate-300 p-2 text-sm"
        />
        <div className="mt-4 flex justify-end gap-2">
          <button
            onClick={onCancel}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm"
          >
            Cancel
          </button>
          <button
            onClick={() => onRevise(text.trim())}
            disabled={!text.trim()}
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
          >
            Revise
          </button>
        </div>
      </div>
    </div>
  );
}
