import * as React from "react";
import { createCompletionEventBus, type CompletionEventBus } from "../core/events";
import { createRegistry, type Registry } from "../core/registry";
import type { TourStore } from "../core/store";
import type { LLMClient, TourEvent } from "../core/types";

export type AIJoyrideProviderProps = {
  client: LLMClient;
  store?: TourStore;
  onEvent?: (event: TourEvent) => void;
  getCurrentRoute?: () => string;
  getCurrentContext?: () => Record<string, unknown> | undefined;
  getUserRole?: () => string | undefined;
  children: React.ReactNode;
};

export type AIJoyrideContextValue = {
  registry: Registry;
  bus: CompletionEventBus;
  client: LLMClient;
  store?: TourStore;
  emit: (event: TourEvent) => void;
  getCurrentRoute?: () => string;
  getCurrentContext?: () => Record<string, unknown> | undefined;
  getUserRole?: () => string | undefined;
};

const AIJoyrideContext = React.createContext<AIJoyrideContextValue | null>(null);

export function AIJoyrideProvider({
  client,
  store,
  onEvent,
  getCurrentRoute,
  getCurrentContext,
  getUserRole,
  children,
}: AIJoyrideProviderProps) {
  const registry = React.useMemo(() => createRegistry(), []);
  const bus = React.useMemo(() => createCompletionEventBus(), []);
  const emitRef = React.useRef(onEvent);
  emitRef.current = onEvent;

  const value = React.useMemo<AIJoyrideContextValue>(
    () => ({
      registry,
      bus,
      client,
      store,
      emit: (e) => emitRef.current?.(e),
      getCurrentRoute,
      getCurrentContext,
      getUserRole,
    }),
    [registry, bus, client, store, getCurrentRoute, getCurrentContext, getUserRole],
  );

  return (
    <AIJoyrideContext.Provider value={value}>{children}</AIJoyrideContext.Provider>
  );
}

export function useAIJoyride(): AIJoyrideContextValue {
  const ctx = React.useContext(AIJoyrideContext);
  if (!ctx) throw new Error("useAIJoyride must be used inside <AIJoyrideProvider>");
  return ctx;
}
