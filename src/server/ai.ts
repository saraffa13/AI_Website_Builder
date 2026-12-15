"use server";
import { generateText, Output } from "ai";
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
export async function generate(input: string) {
  const id = await owner();
  if (!process.env.OPENAI_API_KEY)
    return { error: "Set OPENAI_API_KEY on the server to enable generation." };
  if (!z.string().trim().min(5).max(1500).safeParse(input).success)
    return { error: "Use 5–1500 characters." };
  if (!(await quota(id)))
    return { error: "Hourly limit reached. Try again next hour." };
  try {
    const provider = createOpenAI({
      baseURL: process.env.AI_BASE_URL || undefined,
    });
    const { output } = await generateText({
      model: provider.chat(process.env.AI_MODEL || "gpt-4.1-mini"),
      output: Output.object({ schema: plan }),
      maxOutputTokens: 2200,
      maxRetries: 1,
      abortSignal: AbortSignal.timeout(45000),
      system:
        "Write a landing page. Use a light six digit hex background with #. Include one to eight requested sections. Separate feature cards with |. Use plain text. Avoid invented endorsements or metrics.",
      prompt: input,
    });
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
  } catch {
    return {
      error:
        "The provider did not return a valid page. Check configuration or try again.",
    };
  }
}
