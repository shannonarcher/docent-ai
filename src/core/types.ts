export type ParameterSpec = {
  type: "string" | "number" | "boolean";
  description: string;
};

export type Capability = {
  id: string;
  name: string;
  description: string;
  intents: string[];
  requiredPermission?: string;
  prerequisites?: string[];
  parameters?: Record<string, ParameterSpec>;
};

export type GuidableActionKind = "click" | "type" | "select" | "observe";

export type GuidableAction = {
  id: string;
  capabilityId?: string;
  description: string;
  kind?: GuidableActionKind;
  route?: string;
  completionEvent?: string;
};

export type GuidedStep = {
  actionId: string;
  instruction: string;
  parameters?: Record<string, unknown>;
  fallbackActionId?: string;
};

export type TourPlan = {
  intent: string;
  parameters: Record<string, unknown>;
  preconditions: string[];
  steps: GuidedStep[];
  cannotProceedReason?: string;
};

export type PlannerAction = Pick<
  GuidableAction,
  "id" | "description" | "capabilityId" | "kind" | "route"
>;

export type PlannerInput = {
  userMessage: string;
  capabilities: Capability[];
  actions: PlannerAction[];
  currentRoute?: string;
  currentContext?: Record<string, unknown>;
  userRole?: string;
};

export interface LLMClient {
  planTour(input: PlannerInput, opts?: { signal?: AbortSignal }): Promise<TourPlan>;
}

export type TourEventKind =
  | "planning_started"
  | "plan_ready"
  | "plan_rejected"
  | "step_started"
  | "step_completed"
  | "step_failed"
  | "tour_completed"
  | "tour_cancelled";

export type TourEvent =
  | { kind: "planning_started"; userMessage: string }
  | { kind: "plan_ready"; plan: TourPlan }
  | { kind: "plan_rejected"; reason: string; raw?: unknown }
  | { kind: "step_started"; index: number; step: GuidedStep }
  | { kind: "step_completed"; index: number; step: GuidedStep; durationMs: number }
  | {
      kind: "step_failed";
      index: number;
      step: GuidedStep;
      reason: "target_not_found" | "route_mismatch" | "aborted" | "unknown";
    }
  | { kind: "tour_completed" }
  | { kind: "tour_cancelled"; reason?: string };

export type EngineState =
  | { name: "idle" }
  | { name: "planning" }
  | { name: "running"; index: number; plan: TourPlan }
  | { name: "completed"; plan: TourPlan }
  | { name: "failed"; plan?: TourPlan; reason: string }
  | { name: "cancelled" };
