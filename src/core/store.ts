import type { TourPlan } from "./types";

export type SavedTour = {
  id: string;
  name: string;
  description?: string;
  intent: string;
  sourcePrompt?: string;
  plan: TourPlan;
  createdAt: string;
  updatedAt: string;
  version: number;
};

export type SavedTourInput = {
  name: string;
  description?: string;
  sourcePrompt?: string;
  plan: TourPlan;
};

export interface TourStore {
  list(): Promise<SavedTour[]>;
  get(id: string): Promise<SavedTour | null>;
  save(input: SavedTourInput & { id?: string }): Promise<SavedTour>;
  delete(id: string): Promise<void>;
  subscribe?(listener: () => void): () => void;
}

export function createLocalStorageTourStore(opts?: {
  key?: string;
  storage?: Storage;
  now?: () => string;
  genId?: () => string;
}): TourStore {
  const key = opts?.key ?? "ai-joyride.tours";
  const storage = opts?.storage ?? (typeof localStorage !== "undefined" ? localStorage : undefined);
  const now = opts?.now ?? (() => new Date().toISOString());
  const genId =
    opts?.genId ??
    (() =>
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `tour_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`);
  const listeners = new Set<() => void>();

  const read = (): SavedTour[] => {
    if (!storage) return [];
    const raw = storage.getItem(key);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw) as SavedTour[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  const write = (tours: SavedTour[]) => {
    if (!storage) return;
    storage.setItem(key, JSON.stringify(tours));
    for (const l of listeners) l();
  };

  return {
    async list() {
      return read().sort((a, b) => (b.updatedAt < a.updatedAt ? -1 : 1));
    },
    async get(id) {
      return read().find((t) => t.id === id) ?? null;
    },
    async save(input) {
      const tours = read();
      const idx = input.id ? tours.findIndex((t) => t.id === input.id) : -1;
      const nowStr = now();
      if (idx >= 0) {
        const prev = tours[idx]!;
        const next: SavedTour = {
          ...prev,
          name: input.name,
          description: input.description,
          sourcePrompt: input.sourcePrompt ?? prev.sourcePrompt,
          plan: input.plan,
          intent: input.plan.intent,
          updatedAt: nowStr,
          version: prev.version + 1,
        };
        tours[idx] = next;
        write(tours);
        return next;
      }
      const created: SavedTour = {
        id: input.id ?? genId(),
        name: input.name,
        description: input.description,
        sourcePrompt: input.sourcePrompt,
        plan: input.plan,
        intent: input.plan.intent,
        createdAt: nowStr,
        updatedAt: nowStr,
        version: 1,
      };
      tours.unshift(created);
      write(tours);
      return created;
    },
    async delete(id) {
      const tours = read().filter((t) => t.id !== id);
      write(tours);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export type ValidateSavedTourResult =
  | { ok: true; missing: [] }
  | { ok: false; missing: string[] };

export function validateSavedTour(
  saved: SavedTour,
  knownActionIds: Set<string>,
): ValidateSavedTourResult {
  const missing: string[] = [];
  for (const step of saved.plan.steps) {
    if (!knownActionIds.has(step.actionId)) missing.push(step.actionId);
    if (step.fallbackActionId && !knownActionIds.has(step.fallbackActionId)) {
      missing.push(step.fallbackActionId);
    }
  }
  return missing.length === 0
    ? { ok: true, missing: [] }
    : { ok: false, missing };
}
