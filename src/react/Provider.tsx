import * as React from "react";
import { createCompletionEventBus, type CompletionEventBus } from "../core/events";
import { createRegistry, type Registry } from "../core/registry";
import type { TourStore } from "../core/store";
import type { LLMClient, TourEvent } from "../core/types";

export type DocentProviderProps = {
  client: LLMClient;
  store?: TourStore;
  onEvent?: (event: TourEvent) => void;
  getCurrentRoute?: () => string;
  getCurrentContext?: () => Record<string, unknown> | undefined;
  getUserRole?: () => string | undefined;
  children: React.ReactNode;
};

export type DocentContextValue = {
  registry: Registry;
  bus: CompletionEventBus;
  client: LLMClient;
  store?: TourStore;
  emit: (event: TourEvent) => void;
  getCurrentRoute?: () => string;
  getCurrentContext?: () => Record<string, unknown> | undefined;
  getUserRole?: () => string | undefined;
};

const DocentContext = React.createContext<DocentContextValue | null>(null);

export function DocentProvider({
  client,
  store,
  onEvent,
  getCurrentRoute,
  getCurrentContext,
  getUserRole,
  children,
}: DocentProviderProps) {
  const registry = React.useMemo(() => createRegistry(), []);
  const bus = React.useMemo(() => createCompletionEventBus(), []);
  const emitRef = React.useRef(onEvent);
  emitRef.current = onEvent;

  const value = React.useMemo<DocentContextValue>(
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
    <DocentContext.Provider value={value}>{children}</DocentContext.Provider>
  );
}

export function useDocent(): DocentContextValue {
  const ctx = React.useContext(DocentContext);
  if (!ctx) throw new Error("useDocent must be used inside <DocentProvider>");
  return ctx;
}
