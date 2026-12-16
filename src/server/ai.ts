"use server";
import { APICallError, generateText, Output } from "ai";
import { providers } from "@/lib/providers";
import { localCodexEnabled, runCodex } from "./local-codex";
import { createOpenAI } from "@ai-sdk/openai";
import { z } from "zod";
import { paletteNames, type Palette } from "@/lib/palettes";
import { plan, system, designPage } from "./page-design";
import { owner, quota } from "./db";
import { generateGemma } from "./gemma";
const settings = z.union([
  z.strictObject({ provider: z.enum(["Server", "Codex", "Gemma"]) }),
  z.strictObject({
    provider: z.enum(["OpenAI", "Gemini", "Groq"]),
    apiKey: z
      .string()
      .trim()
      .min(1)
      .max(1024)
      .regex(/^[!-~]+$/),
    model: z
      .string()
      .trim()
      .regex(/^[\w./:-]{1,128}$/),
  }),
]);
export async function generate(
  input: string,
  options: z.infer<typeof settings> = { provider: "Gemma" },
  palette?: Palette,
) {
  const id = await owner();
  if (palette !== undefined && !z.enum(paletteNames).safeParse(palette).success)
    return { error: "Choose a valid palette." };
  const parsed = settings.safeParse(options);
  if (!parsed.success)
    return { error: "Check the provider, API key and model ID." };
  const config = parsed.data;
  if (config.provider === "Codex" && !(await localCodexEnabled(true)))
    return { error: "Codex is available only in local development." };
  const gemmaKey =
    config.provider === "Gemma" || config.provider === "Server"
      ? process.env.GEMINI_API_KEY?.trim()
      : undefined;
  if (config.provider === "Gemma" && !gemmaKey)
    return { error: "Gemma 4 needs a server key. Choose another provider." };
  if (config.provider === "Server" && !gemmaKey && !process.env.OPENAI_API_KEY)
    return { error: "Choose a provider and enter your API key." };
  if (!z.string().trim().min(5).max(1500).safeParse(input).success)
    return { error: "Use 5–1500 characters." };
  if (!(await quota(id)))
    return { error: "Hourly limit reached. Try again next hour." };
  try {
    let output: z.infer<typeof plan>;
    if (gemmaKey) {
      const result = await generateGemma(input, gemmaKey);
      if (!result.page) return { error: result.error };
      output = result.page;
    } else if (config.provider === "Codex") {
      output = plan.parse(
        await runCodex(
          system + "\nReturn JSON only. Page request:\n" + input,
          z.toJSONSchema(plan),
        ),
      );
    } else {
      const personal = "apiKey" in config;
      const provider = createOpenAI({
        apiKey: personal ? config.apiKey : process.env.OPENAI_API_KEY,
        baseURL: personal
          ? providers[config.provider].url
          : process.env.AI_BASE_URL || undefined,
        fetch: (url, init) =>
          fetch(url, { ...init, redirect: "error", cache: "no-store" }),
      });
      const result = await generateText({
        model: provider.chat(
          personal ? config.model : process.env.AI_MODEL || "gpt-4.1-mini",
        ),
        output: Output.object({ schema: plan }),
        maxOutputTokens: 2200,
        maxRetries: 1,
        abortSignal: AbortSignal.timeout(45000),
        system,
        prompt: input,
      });
      output = result.output;
    }
    return { nodes: designPage(output, palette) };
  } catch (error) {
    if (gemmaKey) {
      if (error instanceof z.ZodError)
        return {
          error:
            "The generated content exceeded the editor's page limits. Try fewer sections or shorter copy.",
        };
      return {
        error:
          "BuildFlow couldn't process the Google AI response. Please retry.",
      };
    }
    if (config.provider === "Codex")
      return {
        error:
          "Codex failed. Check the CLI installation, run codex login and retry.",
      };
    if (APICallError.isInstance(error)) {
      if ([401, 403].includes(error.statusCode ?? 0))
        return { error: "Check your API key and model permissions." };
      if (error.statusCode === 429)
        return {
          error: "Provider quota reached. Check your plan or retry later.",
        };
      if ([400, 404].includes(error.statusCode ?? 0))
        return {
          error: "Check the model ID and its support for structured output.",
        };
    }
    return {
      error:
        "The provider did not return a valid page. Check configuration or try again.",
    };
  }
}
