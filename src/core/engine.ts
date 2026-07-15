import type { CompletionEventBus, TourEventEmitter } from "./events";
import { waitForElement } from "./dom";
import type { Registry } from "./registry";
import type { EngineState, GuidableAction, GuidedStep, TourPlan } from "./types";

export type EngineRendererStep = {
  index: number;
  step: GuidedStep;
  target: Element;
  action: GuidableAction;
};

export interface EngineRenderer {
  onStep(step: EngineRendererStep | null): void;
  onFinish(): void;
}

export type CreateEngineArgs = {
  registry: Registry;
  bus: CompletionEventBus;
  renderer: EngineRenderer;
  emit: TourEventEmitter;
  waitForStepTimeoutMs?: number;
  getCurrentRoute?: () => string | undefined;
};

export type EngineController = {
  run(plan: TourPlan, opts?: { signal?: AbortSignal }): Promise<void>;
  cancel(reason?: string): void;
  advance(): void;
  getState(): EngineState;
};

export function createEngine({
  registry,
  bus,
  renderer,
  emit,
  waitForStepTimeoutMs = 15_000,
  getCurrentRoute,
}: CreateEngineArgs): EngineController {
  let state: EngineState = { name: "idle" };
  let abort: AbortController | undefined;
  let manualAdvance: (() => void) | undefined;

  const setState = (s: EngineState) => {
    state = s;
  };

  return {
    getState: () => state,
    advance() {
      manualAdvance?.();
    },
    cancel(reason) {
      if (abort && !abort.signal.aborted) abort.abort();
      renderer.onFinish();
      setState({ name: "cancelled" });
      emit({ kind: "tour_cancelled", reason });
    },
    async run(plan, opts) {
      abort?.abort();
      abort = new AbortController();
      const outer = opts?.signal;
      if (outer) {
        if (outer.aborted) abort.abort();
        else outer.addEventListener("abort", () => abort?.abort(), { once: true });
      }
      const signal = abort.signal;

      setState({ name: "running", index: 0, plan });

      for (let i = 0; i < plan.steps.length; i++) {
        const step = plan.steps[i]!;
        setState({ name: "running", index: i, plan });
        emit({ kind: "step_started", index: i, step });

        const action = registry.getAction(step.actionId);
        if (!action) {
          renderer.onFinish();
          setState({ name: "failed", plan, reason: `unknown_action:${step.actionId}` });
          emit({ kind: "step_failed", index: i, step, reason: "unknown" });
          return;
        }

        if (action.route && getCurrentRoute && action.route !== getCurrentRoute()) {
          renderer.onFinish();
          setState({ name: "failed", plan, reason: "route_mismatch" });
          emit({ kind: "step_failed", index: i, step, reason: "route_mismatch" });
          return;
        }

        let target: Element;
        try {
          target = await waitForElement(
            () => registry.resolveElement(step.actionId),
            { timeoutMs: waitForStepTimeoutMs, signal },
          );
        } catch (err) {
          renderer.onFinish();
          if (signal.aborted) {
            setState({ name: "cancelled" });
            emit({ kind: "step_failed", index: i, step, reason: "aborted" });
            return;
          }
          setState({ name: "failed", plan, reason: "target_not_found" });
          emit({ kind: "step_failed", index: i, step, reason: "target_not_found" });
          return;
        }

        const startedAt = performance.now();
        renderer.onStep({ index: i, step, target, action });

        try {
          await new Promise<void>((resolve, reject) => {
            let done = false;
            const finish = () => {
              if (done) return;
              done = true;
              cleanup();
              resolve();
            };
            const abortHandler = () => {
              if (done) return;
              done = true;
              cleanup();
              reject(new DOMException("Aborted", "AbortError"));
            };
            const cleanup = () => {
              manualAdvance = undefined;
              signal.removeEventListener("abort", abortHandler);
              busCleanup?.();
            };
            manualAdvance = finish;
            signal.addEventListener("abort", abortHandler, { once: true });

            let busCleanup: (() => void) | undefined;
            if (action.completionEvent) {
              const p = bus.waitFor(action.completionEvent, { signal });
              p.then(finish).catch((err) => {
                if (done) return;
                if ((err as Error)?.name === "AbortError") abortHandler();
                else finish();
              });
              busCleanup = () => {};
            }
          });
        } catch {
          renderer.onFinish();
          setState({ name: "cancelled" });
          emit({ kind: "step_failed", index: i, step, reason: "aborted" });
          return;
        }

        emit({
          kind: "step_completed",
          index: i,
          step,
          durationMs: performance.now() - startedAt,
        });
      }

      renderer.onFinish();
      setState({ name: "completed", plan });
      emit({ kind: "tour_completed" });
    },
  };
}
