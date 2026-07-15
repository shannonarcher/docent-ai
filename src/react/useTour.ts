import * as React from "react";
import { createEngine, type EngineController, type EngineRenderer } from "../core/engine";
import { planTour, type PlannerResult } from "../core/planner";
import type { EngineState, TourPlan } from "../core/types";
import { useAIJoyride } from "./Provider";

export type AskArgs = {
  prompt: string;
  context?: Record<string, unknown>;
};

export type UseTourOptions = {
  renderer: EngineRenderer;
  waitForStepTimeoutMs?: number;
};

export type UseTourResult = {
  ask: (args: AskArgs) => Promise<PlannerResult>;
  advance: () => void;
  cancel: (reason?: string) => void;
  state: EngineState;
  plan: TourPlan | null;
  lastRejection: string | null;
  isPlanning: boolean;
};

export function useTour({ renderer, waitForStepTimeoutMs }: UseTourOptions): UseTourResult {
  const {
    registry,
    bus,
    client,
    emit,
    getCurrentRoute,
    getCurrentContext,
    getUserRole,
  } = useAIJoyride();

  const [state, setState] = React.useState<EngineState>({ name: "idle" });
  const [plan, setPlan] = React.useState<TourPlan | null>(null);
  const [lastRejection, setLastRejection] = React.useState<string | null>(null);
  const [isPlanning, setPlanning] = React.useState(false);

  const engineRef = React.useRef<EngineController | null>(null);
  if (!engineRef.current) {
    engineRef.current = createEngine({
      registry,
      bus,
      renderer,
      emit: (e) => {
        emit(e);
        if (e.kind === "tour_completed" || e.kind === "tour_cancelled" || e.kind === "step_failed") {
          setState(engineRef.current!.getState());
        } else if (e.kind === "step_started") {
          setState(engineRef.current!.getState());
        }
      },
      waitForStepTimeoutMs,
    });
  }

  const ask = React.useCallback<UseTourResult["ask"]>(
    async ({ prompt, context }) => {
      const engine = engineRef.current!;
      engine.cancel("replanning");
      setLastRejection(null);
      setPlan(null);
      setPlanning(true);
      emit({ kind: "planning_started", userMessage: prompt });

      const snapshot = registry.snapshot();
      const plannerActions = registry.plannerActions();

      try {
        const result = await planTour(
          {
            userMessage: prompt,
            capabilities: snapshot.capabilities,
            actions: plannerActions,
            currentRoute: getCurrentRoute?.(),
            currentContext: context ?? getCurrentContext?.(),
            userRole: getUserRole?.(),
          },
          client,
        );

        setPlanning(false);
        setPlan(result.plan);
        if (!result.ok) {
          setLastRejection(result.reason);
          emit({ kind: "plan_rejected", reason: result.reason });
          return result;
        }
        if (result.plan.cannotProceedReason) {
          emit({ kind: "plan_rejected", reason: result.plan.cannotProceedReason });
          return result;
        }
        emit({ kind: "plan_ready", plan: result.plan });
        void engine.run(result.plan);
        return result;
      } catch (err) {
        setPlanning(false);
        const reason = (err as Error).message ?? "planner_failed";
        setLastRejection(reason);
        emit({ kind: "plan_rejected", reason });
        return {
          ok: false,
          reason,
          plan: { intent: "unknown", parameters: {}, preconditions: [], steps: [], cannotProceedReason: reason },
        };
      }
    },
    [client, emit, getCurrentContext, getCurrentRoute, getUserRole, registry],
  );

  const advance = React.useCallback(() => engineRef.current?.advance(), []);
  const cancel = React.useCallback((reason?: string) => engineRef.current?.cancel(reason), []);

  return { ask, advance, cancel, state, plan, lastRejection, isPlanning };
}
