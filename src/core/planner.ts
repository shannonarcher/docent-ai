import { agentReplySchema, tourPlanSchema } from "./schema";
import type {
  AgentInput,
  AgentReplyResult,
  LLMClient,
  PlannerInput,
  ReviseInput,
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

export async function revisePlan(
  input: ReviseInput,
  client: LLMClient,
  opts?: { signal?: AbortSignal },
): Promise<PlannerResult> {
  if (!client.revisePlan) {
    return {
      ok: false,
      reason: "adapter_does_not_support_revise",
      plan: emptyPlan(input.currentPlan.intent, "This provider adapter does not support tour revision."),
    };
  }
  const raw = await client.revisePlan(input, opts);
  const parsed = tourPlanSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      reason: `plan_schema_invalid: ${parsed.error.issues.map((i) => i.message).join("; ")}`,
      plan: emptyPlan(input.currentPlan.intent, "The revised plan did not match the required shape."),
    };
  }
  const plan = parsed.data;
  const knownActionIds = new Set(input.actions.map((a) => a.id));
  for (const step of plan.steps) {
    if (!knownActionIds.has(step.actionId)) {
      return {
        ok: false,
        reason: `unknown_action_id:${step.actionId}`,
        plan: {
          ...plan,
          steps: [],
          cannotProceedReason: `The revised plan referenced an unknown action id: "${step.actionId}".`,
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
          cannotProceedReason: `The revised plan referenced an unknown fallback action id: "${step.fallbackActionId}".`,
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

const AGENT_SYSTEM_PROMPT = `You are the assistant for a React application. You have TWO possible responses to every user message:

1. \`kind: "chat"\` — answer conversationally. Use this for greetings, clarifying questions, feature questions the user is asking ABOUT (not asking to be walked through), off-topic small talk, or when you need more information before you could build a tour.

2. \`kind: "tour"\` — the user is asking to be walked through performing an action in the UI. Return a TourPlan describing which registered UI actions to highlight and in what order. You may only reference action ids from the ACTIONS catalog. If the user is asking to do something the catalog can't accomplish, use \`kind: "chat"\` and explain, don't fabricate.

Decision rule: if a user could naturally follow the message with "…just show me / walk me through it / do it" — return a tour. If they'd naturally follow it with "…tell me / explain / what is" — return chat.

For \`kind: "tour"\`: the \`reply\` field is ONE short sentence you'd say before starting the tour (e.g. "Sure — walking you through issuing the 8130-3 now."). The \`plan\` field is the full TourPlan.

For \`kind: "chat"\`: the \`reply\` field is your full conversational answer. No plan.

Output must strictly match the provided JSON schema. Return JSON only.`;

export async function runAgent(
  input: AgentInput,
  client: LLMClient,
  opts?: { signal?: AbortSignal },
): Promise<AgentReplyResult> {
  if (!client.runAgent) {
    // Adapter didn't implement runAgent — best-effort fallback: treat the
    // message as a tour request via planTour and wrap the result.
    const raw = await client.planTour(
      {
        userMessage: input.userMessage,
        capabilities: input.capabilities,
        actions: input.actions,
        currentRoute: input.currentRoute,
        currentContext: input.currentContext,
        userRole: input.userRole,
      },
      opts,
    );
    const parsed = tourPlanSchema.safeParse(raw);
    if (parsed.success && parsed.data.steps.length > 0 && !parsed.data.cannotProceedReason) {
      return { kind: "tour", reply: "Here's a tour for that.", plan: parsed.data };
    }
    return {
      kind: "chat",
      reply: parsed.data?.cannotProceedReason ?? "I couldn't build a tour for that.",
    };
  }

  const raw = await client.runAgent(input, opts);
  const parsed = agentReplySchema.safeParse(raw);
  if (!parsed.success) {
    return {
      kind: "chat",
      reply: `(The model returned a malformed response: ${parsed.error.issues.map((i) => i.message).join("; ")})`,
    };
  }
  if (parsed.data.kind === "tour") {
    const knownIds = new Set(input.actions.map((a) => a.id));
    for (const step of parsed.data.plan.steps) {
      if (!knownIds.has(step.actionId)) {
        return {
          kind: "chat",
          reply: `I can't run that tour — it referenced an unknown control (\`${step.actionId}\`). ${parsed.data.reply}`,
        };
      }
    }
  }
  return parsed.data;
}

export function buildAgentMessages(input: AgentInput): Array<{
  role: "system" | "user" | "assistant";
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

  const context = [
    contextBlock,
    `CAPABILITIES:\n${capabilityLines.join("\n")}`,
    `ACTIONS (only these ids are valid when kind is "tour"):\n${actionLines.join("\n")}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const messages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
    { role: "system", content: AGENT_SYSTEM_PROMPT },
    { role: "system", content: context },
  ];
  for (const turn of input.history ?? []) {
    messages.push(turn);
  }
  messages.push({ role: "user", content: input.userMessage });
  return messages;
}

const REVISER_SYSTEM_PROMPT = `You are the tour reviser. You take an existing TourPlan and a user instruction and return a REVISED plan.

Rules:
- Preserve the existing steps and order unless the instruction requires otherwise.
- You may only reference action ids from the provided ACTIONS catalog. Never invent selectors or ids.
- If a single step is focused, keep every other step exactly as-is (same actionId, same instruction, same parameters, same fallbackActionId) and modify only the focused step.
- If the revision cannot be satisfied with the provided actions, set "cannotProceedReason" and return the original steps unchanged.
- Output must strictly match the provided JSON schema. Return JSON only.`;

export function buildReviserMessages(input: ReviseInput): Array<{
  role: "system" | "user";
  content: string;
}> {
  const actionLines = input.actions.map((a) => {
    const parts: string[] = [`- ${a.id}`];
    if (a.kind) parts.push(`kind=${a.kind}`);
    if (a.capabilityId) parts.push(`capability=${a.capabilityId}`);
    if (a.route) parts.push(`route=${a.route}`);
    parts.push(`— ${a.description}`);
    return parts.join(" ");
  });
  const capabilityLines = input.capabilities.map(
    (c) => `- ${c.id} :: ${c.name} — ${c.description}`,
  );
  const contextBlock = [
    input.currentRoute ? `Current route: ${input.currentRoute}` : null,
    input.userRole ? `User role: ${input.userRole}` : null,
    input.currentContext
      ? `Current context: ${JSON.stringify(input.currentContext)}`
      : null,
  ]
    .filter(Boolean)
    .join("\n");

  const focus =
    typeof input.focusStepIndex === "number"
      ? `\nFOCUS: Revise ONLY step index ${input.focusStepIndex} (zero-indexed). Return every other step unchanged.`
      : "";

  const userContent = [
    `USER INSTRUCTION:\n${input.instruction}${focus}`,
    contextBlock,
    `EXISTING TOUR PLAN:\n${JSON.stringify(input.currentPlan, null, 2)}`,
    `CAPABILITIES:\n${capabilityLines.join("\n")}`,
    `ACTIONS (only these action ids are valid):\n${actionLines.join("\n")}`,
    `Return the revised TourPlan JSON object.`,
  ]
    .filter(Boolean)
    .join("\n\n");

  return [
    { role: "system", content: REVISER_SYSTEM_PROMPT },
    { role: "user", content: userContent },
  ];
}
