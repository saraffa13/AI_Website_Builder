import { z } from "zod";
import { plan, system } from "./page-design";

const endpoint =
  "https://generativelanguage.googleapis.com/v1beta/models/gemma-4-31b-it:generateContent";
const instructions =
  system +
  "\nReturn only a JSON object matching this schema, without markdown:\n" +
  JSON.stringify(z.toJSONSchema(plan));
const response = z.object({
  candidates: z
    .array(
      z.object({
        content: z.object({
          parts: z.array(
            z.object({
              text: z.string().optional(),
              thought: z.boolean().optional(),
            }),
          ),
        }),
      }),
    )
    .min(1),
});

export async function generateGemma(input: string, key: string) {
  const signal = AbortSignal.timeout(45000);
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(endpoint, {
      method: "POST",
      cache: "no-store",
      redirect: "error",
      signal,
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: instructions }] },
        contents: [{ role: "user", parts: [{ text: input }] }],
        generationConfig: {
          maxOutputTokens: 2200,
          temperature: attempt ? 0.2 : 0.6,
        },
      }),
    });
    if (res.status === 429)
      return {
        error:
          "Gemma 4 quota reached. Try later or choose a personal provider.",
      };
    if (!res.ok)
      return {
        error:
          "Gemma 4 is unavailable. Check the server's Google AI Studio key and model access.",
      };
    const data = response.safeParse(await res.json());
    if (!data.success) break;
    const text = data.data.candidates[0].content.parts
      .filter((part) => !part.thought)
      .map((part) => part.text)
      .join("")
      .trim()
      .replace(/^\x60{3}(?:json)?\s*/i, "")
      .replace(/\s*\x60{3}$/, "");
    try {
      return { page: plan.parse(JSON.parse(text)) };
    } catch {
      // Retry malformed model output once without including it in the next prompt.
    }
  }
  return {
    error: "Gemma 4 could not create a valid page. Try a shorter brief.",
  };
}
