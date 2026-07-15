import * as React from "react";

export type ByokConfig = {
  apiKey: string;
  model: string;
  persist: boolean;
};

const MODELS = [
  "anthropic/claude-sonnet-5",
  "anthropic/claude-opus-4",
  "anthropic/claude-3.5-sonnet",
  "openai/gpt-4o",
  "google/gemini-2.0-flash-001",
];

const STORAGE_KEY = "aerotag.byok";

export function loadByok(): ByokConfig | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ByokConfig;
    if (!parsed.apiKey || !parsed.model) return null;
    return parsed;
  } catch {
    return null;
  }
}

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

export function clearByok() {
  localStorage.removeItem(STORAGE_KEY);
  sessionStorage.removeItem(STORAGE_KEY);
}

export function ByokModal({
  initial,
  onSave,
  onCancel,
}: {
  initial?: ByokConfig | null;
  onSave: (c: ByokConfig) => void;
  onCancel?: () => void;
}) {
  const [apiKey, setApiKey] = React.useState(initial?.apiKey ?? "");
  const [model, setModel] = React.useState(initial?.model ?? MODELS[0]!);
  const [persist, setPersist] = React.useState(initial?.persist ?? false);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-6">
      <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
        <h2 className="text-lg font-semibold">Bring your own OpenRouter key</h2>
        <p className="mt-1 text-sm text-slate-600">
          Your key is stored in <em>this browser only</em> and sent directly to OpenRouter. Don't use this pattern in
          production; put the key behind a server-side proxy instead.
        </p>

        <label className="mt-4 block text-xs font-medium uppercase tracking-wide text-slate-500">
          OpenRouter API key
        </label>
        <input
          type="password"
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          placeholder="sk-or-..."
          className="mt-1 w-full rounded-md border border-slate-300 p-2 text-sm"
        />

        <label className="mt-4 block text-xs font-medium uppercase tracking-wide text-slate-500">
          Model (via OpenRouter)
        </label>
        <select
          value={model}
          onChange={(e) => setModel(e.target.value)}
          className="mt-1 w-full rounded-md border border-slate-300 p-2 text-sm"
        >
          {MODELS.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>

        <label className="mt-4 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={persist}
            onChange={(e) => setPersist(e.target.checked)}
          />
          Remember the key on this device (localStorage). Unchecked = session only.
        </label>

        <div className="mt-6 flex items-center justify-end gap-2">
          {onCancel && (
            <button
              onClick={onCancel}
              className="rounded-md border border-slate-300 px-3 py-2 text-sm"
            >
              Cancel
            </button>
          )}
          <button
            onClick={() => onSave({ apiKey: apiKey.trim(), model, persist })}
            disabled={!apiKey.trim()}
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
          >
            Use this key
          </button>
        </div>
      </div>
    </div>
  );
}
