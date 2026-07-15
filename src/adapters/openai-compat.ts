import { buildAgentMessages, buildPlannerMessages, buildReviserMessages } from "../core/planner";
import {
  agentReplyJsonSchema,
  agentReplySchema,
  tourPlanJsonSchema,
  tourPlanSchema,
} from "../core/schema";
import type {
  AgentInput,
  AgentReplyResult,
  LLMClient,
  PlannerInput,
  ReviseInput,
  TourPlan,
} from "../core/types";

export type StructuredOutputMode = "response_format" | "tool" | "prompt_only";

export type OpenAICompatClientOptions = {
  apiKey: string;
  model: string;
  baseUrl?: string;
  headers?: Record<string, string>;
  referer?: string;
  title?: string;
  temperature?: number;
  structuredOutput?: StructuredOutputMode;
  fetch?: typeof fetch;
};

export function createOpenAICompatClient(opts: OpenAICompatClientOptions): LLMClient {
  const baseUrl = opts.baseUrl ?? "https://openrouter.ai/api/v1";
  const structuredOutput: StructuredOutputMode = opts.structuredOutput ?? "response_format";
  const doFetch = opts.fetch ?? fetch;

  const commonHeaders: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${opts.apiKey}`,
    ...(opts.referer ? { "HTTP-Referer": opts.referer } : {}),
    ...(opts.title ? { "X-Title": opts.title } : {}),
    ...(opts.headers ?? {}),
  };

  const runStructured = async (
    messages: Array<{ role: "system" | "user" | "assistant"; content: string }>,
    schemaName: string,
    jsonSchema: unknown,
    callOpts: { signal?: AbortSignal } | undefined,
  ): Promise<unknown> => {
    const body = buildRequestBody({
      model: opts.model,
      temperature: opts.temperature ?? 0,
      messages,
      structuredOutput,
      schemaName,
      jsonSchema,
    });

    const res = await doFetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: commonHeaders,
      body: JSON.stringify(body),
      signal: callOpts?.signal ?? null,
    });

    if (!res.ok) {
      const text = await safeText(res);
      throw new Error(`llm_request_failed: ${res.status} ${res.statusText} ${text}`);
    }

    const json = (await res.json()) as ChatCompletion;
    return extractStructuredJson(json, structuredOutput);
  };

  const runTourCompletion = async (
    messages: Array<{ role: "system" | "user"; content: string }>,
    callOpts: { signal?: AbortSignal } | undefined,
  ): Promise<TourPlan> => {
    const raw = await runStructured(messages, "tour_plan", tourPlanJsonSchema, callOpts);
    const parsed = tourPlanSchema.safeParse(raw);
    if (!parsed.success) {
      throw new Error(
        `llm_response_invalid: ${parsed.error.issues.map((i) => i.message).join("; ")}`,
      );
    }
    return parsed.data;
  };

  return {
    async planTour(input: PlannerInput, callOpts): Promise<TourPlan> {
      return runTourCompletion(buildPlannerMessages(input), callOpts);
    },
    async revisePlan(input: ReviseInput, callOpts): Promise<TourPlan> {
      return runTourCompletion(buildReviserMessages(input), callOpts);
    },
    async runAgent(input: AgentInput, callOpts): Promise<AgentReplyResult> {
      const raw = await runStructured(
        buildAgentMessages(input),
        "agent_reply",
        agentReplyJsonSchema,
        callOpts,
      );
      const parsed = agentReplySchema.safeParse(raw);
      if (!parsed.success) {
        throw new Error(
          `llm_response_invalid: ${parsed.error.issues.map((i) => i.message).join("; ")}`,
        );
      }
      return parsed.data;
    },
  };
}

type ChatCompletion = {
  choices?: Array<{
    message?: {
      content?: string | null;
      tool_calls?: Array<{
        function?: { name?: string; arguments?: string };
      }>;
    };
  }>;
};

function buildRequestBody(args: {
  model: string;
  temperature: number;
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>;
  structuredOutput: StructuredOutputMode;
  schemaName: string;
  jsonSchema: unknown;
}) {
  const base = {
    model: args.model,
    temperature: args.temperature,
    messages: args.messages,
  };

  if (args.structuredOutput === "response_format") {
    return {
      ...base,
      response_format: {
        type: "json_schema",
        json_schema: {
          name: args.schemaName,
          strict: true,
          schema: args.jsonSchema,
        },
      },
    };
  }

  if (args.structuredOutput === "tool") {
    const toolName = `emit_${args.schemaName}`;
    return {
      ...base,
      tool_choice: { type: "function", function: { name: toolName } },
      tools: [
        {
          type: "function",
          function: {
            name: toolName,
            description: `Emit the ${args.schemaName} response. Call this exactly once.`,
            parameters: args.jsonSchema,
          },
        },
      ],
    };
  }

  return { ...base, response_format: { type: "json_object" } };
}

function extractStructuredJson(res: ChatCompletion, mode: StructuredOutputMode): unknown {
  const message = res.choices?.[0]?.message;
  if (!message) throw new Error("llm_no_message");

  if (mode === "tool") {
    const call = message.tool_calls?.[0];
    if (!call?.function?.arguments) throw new Error("llm_no_tool_call");
    return safeJsonParse(call.function.arguments);
  }

  const content = message.content ?? "";
  return safeJsonParse(content);
}

function safeJsonParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced?.[1]) {
      return JSON.parse(fenced[1]);
    }
    const first = text.indexOf("{");
    const last = text.lastIndexOf("}");
    if (first !== -1 && last > first) {
      return JSON.parse(text.slice(first, last + 1));
    }
    throw new Error("llm_response_not_json");
  }
}

async function safeText(res: Response): Promise<string> {
  try {
    return await res.text();
  } catch {
    return "";
  }
}
