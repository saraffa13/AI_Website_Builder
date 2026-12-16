import { z } from "zod";
import { setTimeout as delay } from "node:timers/promises";
import { plan, system } from "./page-design";

const models = [
  { id: "gemma-4-31b-it", timeout: 55000 },
  { id: "gemma-4-26b-a4b-it", timeout: 35000 },
  { id: "gemini-flash-latest", timeout: 25000 },
];
const overloaded = new Set([500, 502, 503, 504]);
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

async function requestPage(
  model: string,
  input: string,
  key: string,
  signal: AbortSignal,
  retried: boolean,
) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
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
        ...(model.startsWith("gemma-") && {
          thinkingConfig: { thinkingLevel: "minimal" },
        }),
        maxOutputTokens: 2200,
        temperature: retried ? 0.2 : 0.6,
      },
    }),
  });
  if (overloaded.has(res.status)) {
    await res.body?.cancel();
    return { failure: "busy" } as const;
  }
  if (res.status === 429)
    return {
      error:
        "Google AI quota reached. Try later or choose a personal provider.",
    };
  if (!res.ok)
    return {
      error:
        "Google AI rejected the request. Check the server's Google AI Studio key and model access.",
    };
  const data = response.safeParse(await res.json());
  if (!data.success)
    return {
      error: "Google AI returned no page. Try rephrasing your brief.",
    };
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
    return { failure: "invalid" } as const;
  }
}

const failures = {
  timeout: "Google AI timed out. Try again or choose a different provider.",
  network: "BuildFlow couldn't reach Google AI. Try again shortly.",
  invalid:
    "Google AI returned an incomplete or invalid page. Try a shorter brief.",
  busy: "Gemma 4 and Gemini Flash are temporarily unavailable. Try again shortly or choose another provider.",
};

export async function generateGemma(input: string, key: string) {
  let failure: keyof typeof failures = "busy";
  let retried = false;
  for (const model of models) {
    // A primary retry shares its model's budget. Reserve time for both backups.
    const signal = AbortSignal.timeout(model.timeout);
    while (true) {
      try {
        const result = await requestPage(model.id, input, key, signal, retried);
        if (!result.failure) return result;
        failure = result.failure;
        if (retried || model !== models[0]) break;
        retried = true;
        if (failure === "busy") await delay(1000, undefined, { signal });
      } catch (error) {
        if (
          signal.aborted ||
          (error instanceof Error &&
            ["AbortError", "TimeoutError"].includes(error.name))
        )
          failure = "timeout";
        else if (error instanceof SyntaxError) failure = "invalid";
        else if (error instanceof TypeError) failure = "network";
        else throw error;
        break;
      }
    }
  }
  return { error: failures[failure] };
}
