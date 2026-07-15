import type { TourEvent } from "./types";

export type CompletionEventBus = {
  emit(name: string, payload?: unknown): void;
  waitFor(name: string, opts?: { signal?: AbortSignal; timeoutMs?: number }): Promise<unknown>;
};

export function createCompletionEventBus(): CompletionEventBus {
  const listeners = new Map<string, Set<(payload: unknown) => void>>();
  return {
    emit(name, payload) {
      const set = listeners.get(name);
      if (!set) return;
      for (const l of [...set]) l(payload);
    },
    waitFor(name, { signal, timeoutMs } = {}) {
      return new Promise((resolve, reject) => {
        if (signal?.aborted) {
          reject(new DOMException("Aborted", "AbortError"));
          return;
        }
        const set = listeners.get(name) ?? new Set();
        listeners.set(name, set);

        let timer: ReturnType<typeof setTimeout> | undefined;
        const onAbort = () => {
          cleanup();
          reject(new DOMException("Aborted", "AbortError"));
        };
        const handler = (payload: unknown) => {
          cleanup();
          resolve(payload);
        };
        const cleanup = () => {
          set.delete(handler);
          if (timer) clearTimeout(timer);
          signal?.removeEventListener("abort", onAbort);
        };

        set.add(handler);
        signal?.addEventListener("abort", onAbort, { once: true });
        if (timeoutMs) {
          timer = setTimeout(() => {
            cleanup();
            reject(new Error("completion_timeout"));
          }, timeoutMs);
        }
      });
    },
  };
}

export type TourEventEmitter = (event: TourEvent) => void;
