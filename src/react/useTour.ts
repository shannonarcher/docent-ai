import * as React from "react";
import { createEngine, type EngineController, type EngineRenderer } from "../core/engine";
import { planTour, revisePlan, runAgent, type PlannerResult } from "../core/planner";
import { validateSavedTour, type SavedTour, type SavedTourInput } from "../core/store";
import type {
  AgentReplyResult,
  ChatTurn,
  EngineState,
  TourPlan,
} from "../core/types";
import { useAIJoyride } from "./Provider";

export type AskArgs = {
  prompt: string;
  context?: Record<string, unknown>;
};

export type ChatArgs = {
  prompt: string;
  history?: ChatTurn[];
  context?: Record<string, unknown>;
};

export type ReviseArgs = {
  instruction: string;
  focusStepIndex?: number;
};

export type ReplayArgs = {
  saved: SavedTour;
  onDriftReplan?: (missing: string[]) => Promise<PlannerResult | null> | PlannerResult | null;
};

export type UseTourOptions = {
  renderer: EngineRenderer;
  waitForStepTimeoutMs?: number;
};

export type UseTourResult = {
  ask: (args: AskArgs) => Promise<PlannerResult>;
  chat: (args: ChatArgs) => Promise<AgentReplyResult>;
  revise: (args: ReviseArgs) => Promise<PlannerResult>;
  replay: (args: ReplayArgs) => Promise<{ ok: boolean; reason?: string }>;
  saveCurrent: (input: Omit<SavedTourInput, "plan"> & { id?: string; plan?: TourPlan }) => Promise<SavedTour | null>;
  advance: () => void;
  cancel: (reason?: string) => void;
  state: EngineState;
  plan: TourPlan | null;
  lastRejection: string | null;
  isPlanning: boolean;
  isRevising: boolean;
};

export function useTour({ renderer, waitForStepTimeoutMs }: UseTourOptions): UseTourResult {
  const {
    registry,
    bus,
    client,
    store,
    emit,
    getCurrentRoute,
    getCurrentContext,
    getUserRole,
  } = useAIJoyride();

  const [state, setState] = React.useState<EngineState>({ name: "idle" });
  const [plan, setPlan] = React.useState<TourPlan | null>(null);
  const [lastRejection, setLastRejection] = React.useState<string | null>(null);
  const [isPlanning, setPlanning] = React.useState(false);
  const [isRevising, setRevising] = React.useState(false);
  const lastPromptRef = React.useRef<string | null>(null);

  const engineRef = React.useRef<EngineController | null>(null);
  if (!engineRef.current) {
    engineRef.current = createEngine({
      registry,
      bus,
      renderer,
      emit: (e) => {
        emit(e);
        if (
          e.kind === "tour_completed" ||
          e.kind === "tour_cancelled" ||
          e.kind === "step_failed" ||
          e.kind === "step_started"
        ) {
          setState(engineRef.current!.getState());
        }
      },
      waitForStepTimeoutMs,
    });
  }

  const runPlan = React.useCallback(
    (nextPlan: TourPlan) => {
      const engine = engineRef.current!;
      engine.cancel("replan");
      setPlan(nextPlan);
      void engine.run(nextPlan);
    },
    [],
  );

  const ask = React.useCallback<UseTourResult["ask"]>(
    async ({ prompt, context }) => {
      const engine = engineRef.current!;
      engine.cancel("replanning");
      setLastRejection(null);
      setPlan(null);
      setPlanning(true);
      lastPromptRef.current = prompt;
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
          plan: {
            intent: "unknown",
            parameters: {},
            preconditions: [],
            steps: [],
            cannotProceedReason: reason,
          },
        };
      }
    },
    [client, emit, getCurrentContext, getCurrentRoute, getUserRole, registry],
  );

  const chat = React.useCallback<UseTourResult["chat"]>(
    async ({ prompt, history, context }) => {
      setPlanning(true);
      setLastRejection(null);
      lastPromptRef.current = prompt;
      emit({ kind: "planning_started", userMessage: prompt });

      const snapshot = registry.snapshot();
      const plannerActions = registry.plannerActions();

      try {
        const result = await runAgent(
          {
            userMessage: prompt,
            history,
            capabilities: snapshot.capabilities,
            actions: plannerActions,
            currentRoute: getCurrentRoute?.(),
            currentContext: context ?? getCurrentContext?.(),
            userRole: getUserRole?.(),
          },
          client,
        );
        setPlanning(false);

        if (result.kind === "tour") {
          const knownIds = new Set(plannerActions.map((a) => a.id));
          for (const step of result.plan.steps) {
            if (!knownIds.has(step.actionId)) {
              setLastRejection(`unknown_action_id:${step.actionId}`);
              emit({ kind: "plan_rejected", reason: `unknown_action_id:${step.actionId}` });
              return { kind: "chat", reply: result.reply } as AgentReplyResult;
            }
          }
          setPlan(result.plan);
          emit({ kind: "plan_ready", plan: result.plan });
          runPlan(result.plan);
        }
        return result;
      } catch (err) {
        setPlanning(false);
        const reason = (err as Error).message ?? "agent_failed";
        setLastRejection(reason);
        emit({ kind: "plan_rejected", reason });
        return { kind: "chat", reply: `Something went wrong: ${reason}` };
      }
    },
    [client, emit, getCurrentContext, getCurrentRoute, getUserRole, registry, runPlan],
  );

  const revise = React.useCallback<UseTourResult["revise"]>(
    async ({ instruction, focusStepIndex }) => {
      if (!plan) {
        return {
          ok: false,
          reason: "no_current_plan",
          plan: {
            intent: "unknown",
            parameters: {},
            preconditions: [],
            steps: [],
            cannotProceedReason: "There is no current tour to revise. Ask for a tour first.",
          },
        };
      }
      setRevising(true);
      try {
        const snapshot = registry.snapshot();
        const actions = registry.plannerActions();
        const result = await revisePlan(
          {
            instruction,
            currentPlan: plan,
            capabilities: snapshot.capabilities,
            actions,
            focusStepIndex,
            currentRoute: getCurrentRoute?.(),
            currentContext: getCurrentContext?.(),
            userRole: getUserRole?.(),
          },
          client,
        );
        setRevising(false);
        if (!result.ok) {
          setLastRejection(result.reason);
          emit({ kind: "plan_rejected", reason: result.reason });
          setPlan(result.plan);
          return result;
        }
        if (result.plan.cannotProceedReason) {
          emit({ kind: "plan_rejected", reason: result.plan.cannotProceedReason });
          setPlan(result.plan);
          return result;
        }
        emit({ kind: "plan_ready", plan: result.plan });
        runPlan(result.plan);
        return result;
      } catch (err) {
        setRevising(false);
        const reason = (err as Error).message ?? "reviser_failed";
        setLastRejection(reason);
        emit({ kind: "plan_rejected", reason });
        return {
          ok: false,
          reason,
          plan: {
            intent: plan.intent,
            parameters: plan.parameters,
            preconditions: plan.preconditions,
            steps: plan.steps,
            cannotProceedReason: reason,
          },
        };
      }
    },
    [client, emit, getCurrentContext, getCurrentRoute, getUserRole, plan, registry, runPlan],
  );

  const replay = React.useCallback<UseTourResult["replay"]>(
    async ({ saved, onDriftReplan }) => {
      const known = new Set(registry.plannerActions().map((a) => a.id));
      const validation = validateSavedTour(saved, known);
      if (validation.ok) {
        emit({ kind: "plan_ready", plan: saved.plan });
        runPlan(saved.plan);
        return { ok: true };
      }
      if (onDriftReplan) {
        const result = await onDriftReplan(validation.missing);
        if (result?.ok && !result.plan.cannotProceedReason) {
          runPlan(result.plan);
          return { ok: true };
        }
      }
      return {
        ok: false,
        reason: `registry_drift:${validation.missing.join(",")}`,
      };
    },
    [emit, registry, runPlan],
  );

  const saveCurrent = React.useCallback<UseTourResult["saveCurrent"]>(
    async ({ id, name, description, sourcePrompt, plan: overridePlan }) => {
      if (!store) return null;
      const planToSave = overridePlan ?? plan;
      if (!planToSave) return null;
      return store.save({
        id,
        name,
        description,
        sourcePrompt: sourcePrompt ?? lastPromptRef.current ?? undefined,
        plan: planToSave,
      });
    },
    [plan, store],
  );

  const advance = React.useCallback(() => engineRef.current?.advance(), []);
  const cancel = React.useCallback((reason?: string) => engineRef.current?.cancel(reason), []);

  return {
    ask,
    chat,
    revise,
    replay,
    saveCurrent,
    advance,
    cancel,
    state,
    plan,
    lastRejection,
    isPlanning,
    isRevising,
  };
}
