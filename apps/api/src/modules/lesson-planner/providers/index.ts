import type { AiProvider } from "@omnischool/database";
import { splitJsonAndMarkdown } from "../prompt-builder";

export interface LlmResult {
  plan: Record<string, unknown>;
  markdown: string;
  usage: { inputTokens?: number; outputTokens?: number };
}

export async function invokeLlm(
  provider: AiProvider, model: string, temperature: number, prompt: string,
): Promise<LlmResult> {
  switch (provider) {
    case "ANTHROPIC": return anthropic(model, temperature, prompt);
    case "OPENAI":    return openai(model, temperature, prompt);
    case "GEMINI":    return gemini(model, temperature, prompt);
  }
}

async function anthropic(model: string, temperature: number, prompt: string): Promise<LlmResult> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("ANTHROPIC_API_KEY not configured");
  // Lazy import so the dep is only required when used.
  const { default: Anthropic } = await import("@anthropic-ai/sdk").catch(() => {
    throw new Error("Install @anthropic-ai/sdk to use the Anthropic provider.");
  });
  const client = new Anthropic({ apiKey: key });
  const msg = await client.messages.create({
    model: model || "claude-opus-4-7",
    max_tokens: 4096,
    temperature,
    messages: [{ role: "user", content: prompt }],
  });
  const text = (msg.content ?? [])
    .filter((b: any) => b.type === "text")
    .map((b: any) => b.text).join("");
  return {
    ...splitJsonAndMarkdown(text),
    usage: { inputTokens: msg.usage?.input_tokens, outputTokens: msg.usage?.output_tokens },
  };
}

async function openai(model: string, temperature: number, prompt: string): Promise<LlmResult> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error("OPENAI_API_KEY not configured");
  const { default: OpenAI } = await import("openai").catch(() => {
    throw new Error("Install openai SDK to use the OpenAI provider.");
  });
  const client = new OpenAI({ apiKey: key });
  const resp = await client.chat.completions.create({
    model: model || "gpt-4o",
    temperature,
    messages: [{ role: "user", content: prompt }],
  });
  const text = resp.choices[0]?.message?.content ?? "";
  return {
    ...splitJsonAndMarkdown(text),
    usage: {
      inputTokens: resp.usage?.prompt_tokens, outputTokens: resp.usage?.completion_tokens,
    },
  };
}

async function gemini(model: string, temperature: number, prompt: string): Promise<LlmResult> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY not configured");
  const { GoogleGenerativeAI } = await import("@google/generative-ai").catch(() => {
    throw new Error("Install @google/generative-ai SDK to use the Gemini provider.");
  });
  const m = new GoogleGenerativeAI(key).getGenerativeModel({
    model: model || "gemini-1.5-pro",
    generationConfig: { temperature },
  });
  const resp = await m.generateContent(prompt);
  return { ...splitJsonAndMarkdown(resp.response.text() ?? ""), usage: {} };
}
