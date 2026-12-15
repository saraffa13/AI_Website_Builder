"use server";
import { APICallError, generateText, Output } from "ai";
import { providers } from "@/lib/providers";
import { localCodexEnabled, runCodex } from "./local-codex";
import { createOpenAI } from "@ai-sdk/openai";
import { z } from "zod";
import { make, schema } from "@/lib/model";
import { owner, quota } from "./db";
const plan = z.object({
  brand: z.string(),
  headline: z.string(),
  description: z.string(),
  button: z.string(),
  background: z.string(),
  sections: z.array(
    z.object({
      type: z.enum(["Feature Cards", "Testimonials", "Pricing", "FAQ"]),
      text: z.string(),
      detail: z.string(),
    }),
  ),
});
const settings = z.union([
  z.strictObject({ provider: z.enum(["Server", "Codex"]) }),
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
const system =
  "Write a landing page. Use a light six digit hex background with #. Include one to eight requested sections. Separate feature cards with |. Use plain text. Avoid invented endorsements or metrics.";

export async function generate(
  input: string,
  options: z.infer<typeof settings> = { provider: "Server" },
) {
  const id = await owner();
  const parsed = settings.safeParse(options);
  if (!parsed.success)
    return { error: "Check the provider, API key and model ID." };
  const config = parsed.data;
  if (config.provider === "Codex" && !(await localCodexEnabled(true)))
    return { error: "Codex is available only in local development." };
  if (config.provider === "Server" && !process.env.OPENAI_API_KEY)
    return { error: "Choose a provider and enter your API key." };
  if (!z.string().trim().min(5).max(1500).safeParse(input).success)
    return { error: "Use 5–1500 characters." };
  if (!(await quota(id)))
    return { error: "Hourly limit reached. Try again next hour." };
  try {
    let output: z.infer<typeof plan>;
    if (config.provider === "Codex") {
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
    const sections = output.sections
      .slice(0, 8)
      .map((s) => make(s.type, { text: s.text, detail: s.detail }));
    const nodes = [
      make("Navbar", { text: output.brand, detail: "Contact" }),
      make(
        "Section",
        {},
        { background: output.background, minHeight: 540 },
        [
          make("Heading", { text: output.headline }, { fontSize: 76 }),
          make("Paragraph", { text: output.description }),
          make("Button", { text: output.button }),
        ],
        "Hero",
      ),
      ...sections,
      make("Contact Form", {}, {}, [], "Contact"),
      make("Footer", { text: output.brand }),
    ];
    return { nodes: schema.parse([{ path: "/", nodes }])[0].nodes };
  } catch (error) {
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
