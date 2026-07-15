import { tourPlanSchema } from "./schema";
import type {
  LLMClient,
  PlannerInput,
  TourPlan,
} from "./types";

export type PlannerResult =
  | { ok: true; plan: TourPlan }
  | { ok: false; reason: string; plan: TourPlan };

export async function planTour(
  input: PlannerInput,
  client: LLMClient,
  opts?: { signal?: AbortSignal },
): Promise<PlannerResult> {
  const raw = await client.planTour(input, opts);
  const parsed = tourPlanSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      reason: `plan_schema_invalid: ${parsed.error.issues.map((i) => i.message).join("; ")}`,
      plan: emptyPlan("unknown", "The model returned a plan that did not match the required shape."),
    };
  }

  const plan = parsed.data;
  const knownActionIds = new Set(input.actions.map((a) => a.id));

  if (plan.cannotProceedReason && plan.cannotProceedReason.length > 0) {
    return { ok: true, plan: { ...plan, steps: [] } };
  }

  for (const step of plan.steps) {
    if (!knownActionIds.has(step.actionId)) {
      return {
        ok: false,
        reason: `unknown_action_id:${step.actionId}`,
        plan: {
          ...plan,
          steps: [],
          cannotProceedReason: `The planner referenced an unknown action id: "${step.actionId}". Ask again or extend the action registry.`,
        },
      };
    }
    if (step.fallbackActionId && !knownActionIds.has(step.fallbackActionId)) {
      return {
        ok: false,
        reason: `unknown_fallback_action_id:${step.fallbackActionId}`,
        plan: {
          ...plan,
          steps: [],
          cannotProceedReason: `The planner referenced an unknown fallback action id: "${step.fallbackActionId}".`,
        },
      };
    }
  }

  return { ok: true, plan };
}

export function emptyPlan(intent: string, reason?: string): TourPlan {
  return {
    intent,
    parameters: {},
    preconditions: [],
    steps: [],
    ...(reason ? { cannotProceedReason: reason } : {}),
  };
}

const PLANNER_SYSTEM_PROMPT = `You are the tour planner for a React application. You produce STEP-BY-STEP plans that highlight real UI controls to help a user perform a task.

Rules:
- You may only reference UI controls whose ids appear in the provided ACTIONS catalog. Never invent selectors, control names, or ids.
- If no combination of provided actions can accomplish the user's request, set "cannotProceedReason" and return an empty "steps" array. Do NOT approximate.
- Prefer the shortest sequence that fully accomplishes the request.
- Each "instruction" must be a short, second-person sentence describing what the user should do with THIS specific control.
- Extract concrete parameters from the user's message into the top-level "parameters" object AND into each step's "parameters" when relevant (e.g. the value to type into a field).
- Preconditions are things the caller should already have true (e.g. "You are viewing an open work order"). List them plainly.

Output must strictly match the provided JSON schema. Return JSON only.`;

export function buildPlannerMessages(input: PlannerInput): Array<{
  role: "system" | "user";
  content: string;
}> {
  const capabilityLines = input.capabilities.map((c) => {
    const perms = c.requiredPermission ? ` requires=${c.requiredPermission}` : "";
    const prereq = c.prerequisites?.length ? ` prerequisites=${c.prerequisites.join(",")}` : "";
    return `- ${c.id} :: ${c.name} — ${c.description}${perms}${prereq} :: intents=${JSON.stringify(c.intents)}`;
  });

  const actionLines = input.actions.map((a) => {
    const parts: string[] = [`- ${a.id}`];
    if (a.kind) parts.push(`kind=${a.kind}`);
    if (a.capabilityId) parts.push(`capability=${a.capabilityId}`);
    if (a.route) parts.push(`route=${a.route}`);
    parts.push(`— ${a.description}`);
    return parts.join(" ");
  });

  const contextBlock = [
    input.currentRoute ? `Current route: ${input.currentRoute}` : null,
    input.userRole ? `User role: ${input.userRole}` : null,
    input.currentContext
      ? `Current context: ${JSON.stringify(input.currentContext)}`
      : null,
  ]
    .filter(Boolean)
    .join("\n");

  const userContent = [
    `USER REQUEST:\n${input.userMessage}`,
    contextBlock,
    `CAPABILITIES:\n${capabilityLines.join("\n")}`,
    `ACTIONS (only these action ids are valid in your response):\n${actionLines.join("\n")}`,
    `Return a TourPlan JSON object.`,
  ]
    .filter(Boolean)
    .join("\n\n");

  return [
    { role: "system", content: PLANNER_SYSTEM_PROMPT },
    { role: "user", content: userContent },
  ];
}
