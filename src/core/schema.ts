import { z } from "zod";

export const chatMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string(),
});

export type ChatMessage = z.infer<typeof chatMessageSchema>;

export const guidedStepSchema = z.object({
  actionId: z.string().min(1),
  instruction: z.string().min(1),
  parameters: z.record(z.unknown()).optional(),
  fallbackActionId: z.string().optional(),
});

export const tourPlanSchema = z.object({
  intent: z.string(),
  parameters: z.record(z.unknown()).default({}),
  preconditions: z.array(z.string()).default([]),
  steps: z.array(guidedStepSchema).default([]),
  cannotProceedReason: z.string().optional(),
});

export type TourPlanSchema = z.infer<typeof tourPlanSchema>;

export const agentReplySchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("chat"),
    reply: z.string().min(1),
  }),
  z.object({
    kind: z.literal("tour"),
    reply: z.string().min(1),
    plan: tourPlanSchema,
  }),
]);

export type AgentReply = z.infer<typeof agentReplySchema>;

export const agentReplyJsonSchema = {
  type: "object",
  additionalProperties: false,
  required: ["kind", "reply"],
  properties: {
    kind: {
      type: "string",
      enum: ["chat", "tour"],
      description:
        "'chat' when the user is asking a question, chatting, or requesting information. 'tour' when the user is asking to be walked through performing an action.",
    },
    reply: {
      type: "string",
      description:
        "Short natural-language message shown in the chat. For 'tour' replies, describe the tour you're about to run in one sentence.",
    },
    plan: {
      type: "object",
      description: "Required only when kind is 'tour'. Must match the TourPlan schema.",
      additionalProperties: false,
      required: ["intent", "parameters", "preconditions", "steps"],
      properties: {
        intent: { type: "string" },
        parameters: { type: "object", additionalProperties: true },
        preconditions: { type: "array", items: { type: "string" } },
        steps: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["actionId", "instruction"],
            properties: {
              actionId: { type: "string" },
              instruction: { type: "string" },
              parameters: { type: "object", additionalProperties: true },
              fallbackActionId: { type: "string" },
            },
          },
        },
        cannotProceedReason: { type: "string" },
      },
    },
  },
} as const;

export const tourPlanJsonSchema = {
  type: "object",
  additionalProperties: false,
  required: ["intent", "parameters", "preconditions", "steps"],
  properties: {
    intent: {
      type: "string",
      description:
        "The capability id being executed, or 'unknown' if the request cannot be mapped to a registered capability.",
    },
    parameters: {
      type: "object",
      description: "Extracted parameters for the capability (freeform key/value).",
      additionalProperties: true,
    },
    preconditions: {
      type: "array",
      description:
        "Human-readable preconditions the caller should confirm before the tour begins (e.g. 'You are viewing an open work order').",
      items: { type: "string" },
    },
    steps: {
      type: "array",
      description:
        "Ordered steps for the tour. Every actionId MUST reference an action from the provided catalog.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["actionId", "instruction"],
        properties: {
          actionId: { type: "string" },
          instruction: {
            type: "string",
            description:
              "Short, second-person instruction to display in the tooltip for this control.",
          },
          parameters: {
            type: "object",
            additionalProperties: true,
          },
          fallbackActionId: { type: "string" },
        },
      },
    },
    cannotProceedReason: {
      type: "string",
      description:
        "If the request cannot be safely satisfied (missing permission, ineligible, off-topic), explain why here and leave `steps` empty.",
    },
  },
} as const;
