import type { Capability, GuidableAction, PlannerAction } from "./types";

export type RegistrySnapshot = {
  capabilities: Capability[];
  actions: GuidableAction[];
};

export type Registry = {
  registerCapability(cap: Capability): () => void;
  registerAction(action: GuidableAction, element?: () => Element | null): () => void;
  getAction(id: string): GuidableAction | undefined;
  getCapability(id: string): Capability | undefined;
  resolveElement(actionId: string): Element | null;
  snapshot(): RegistrySnapshot;
  plannerActions(): PlannerAction[];
  subscribe(listener: () => void): () => void;
};

export function createRegistry(): Registry {
  const capabilities = new Map<string, Capability>();
  const actions = new Map<string, GuidableAction>();
  const actionRefCounts = new Map<string, number>();
  const resolvers = new Map<string, () => Element | null>();
  const listeners = new Set<() => void>();

  const notify = () => {
    for (const l of listeners) l();
  };

  return {
    registerCapability(cap) {
      capabilities.set(cap.id, cap);
      notify();
      return () => {
        capabilities.delete(cap.id);
        notify();
      };
    },
    registerAction(action, element) {
      actions.set(action.id, action);
      actionRefCounts.set(action.id, (actionRefCounts.get(action.id) ?? 0) + 1);
      let hadResolver = false;
      if (element) {
        resolvers.set(action.id, element);
        hadResolver = true;
      }
      notify();
      return () => {
        const next = (actionRefCounts.get(action.id) ?? 1) - 1;
        if (next <= 0) {
          actionRefCounts.delete(action.id);
          actions.delete(action.id);
        } else {
          actionRefCounts.set(action.id, next);
        }
        if (hadResolver) resolvers.delete(action.id);
        notify();
      };
    },
    getAction(id) {
      return actions.get(id);
    },
    getCapability(id) {
      return capabilities.get(id);
    },
    resolveElement(actionId) {
      const resolver = resolvers.get(actionId);
      if (resolver) return resolver();
      if (typeof document !== "undefined") {
        return document.querySelector(`[data-guide-id="${cssEscape(actionId)}"]`);
      }
      return null;
    },
    snapshot() {
      return {
        capabilities: [...capabilities.values()],
        actions: [...actions.values()],
      };
    },
    plannerActions() {
      return [...actions.values()].map((a) => ({
        id: a.id,
        description: a.description,
        capabilityId: a.capabilityId,
        kind: a.kind,
        route: a.route,
      }));
    },
    subscribe(l) {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
  };
}

function cssEscape(value: string): string {
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") {
    return CSS.escape(value);
  }
  return value.replace(/["\\]/g, "\\$&");
}
