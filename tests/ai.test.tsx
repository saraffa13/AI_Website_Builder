import { afterEach, expect, test, vi } from "vitest";
import { generate } from "@/server/ai";
import { providers, type Provider } from "@/lib/providers";
import { localCodexEnabled } from "@/server/local-codex";
import { headers } from "next/headers";
vi.mock("@/server/db", () => ({
  owner: async () => "user",
  quota: async () => true,
}));
vi.mock("next/headers", () => ({ headers: vi.fn() }));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const response = {
  brand: "North",
  headline: "Hello",
  description: "Welcome",
  button: "Contact",
  palette: "Orchid",
  hero: "dark",
  font: "Inter",
  eyebrow: "Studio",
  contact: "Get in touch",
  sections: [{ type: "FAQ", label: "FAQ", text: "Where?", detail: "Here" }],
};

test.each(Object.keys(providers) as Provider[])(
  "routes personal keys only to %s",
  async (provider) => {
    vi.stubEnv("AI_BASE_URL", "https://other.example.com");
    vi.stubEnv("OPENAI_API_KEY", "server-secret");
    vi.stubEnv("GEMINI_API_KEY", "google-secret");
    const send = vi.fn(async (_url: string, _init: RequestInit) =>
      Response.json({
        choices: [
          {
            index: 0,
            message: { role: "assistant", content: JSON.stringify(response) },
            finish_reason: "stop",
          },
        ],
      }),
    );
    vi.stubGlobal("fetch", send);
    const result = await generate("Build a studio page", {
      provider,
      model: providers[provider].model,
      apiKey: "personal-secret",
    });
    expect(send).toHaveBeenCalledTimes(1);
    const [url, init] = send.mock.calls[0];
    expect(String(url)).toBe(providers[provider].url + "/chat/completions");
    expect(new Headers(init.headers).get("authorization")).toBe(
      "Bearer personal-secret",
    );
    expect(init.redirect).toBe("error");
    expect(init.body).not.toContain("secret");
    expect(result.nodes?.length).toBe(5);
    expect(JSON.stringify(result)).not.toContain("secret");
  },
);
test("rejects provider overrides, blank keys and production Codex", async () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("BUILDFLOW_CODEX", "1");
  const send = vi.fn();
  vi.stubGlobal("fetch", send);
  const config = {
    provider: "OpenAI" as const,
    model: "model",
    apiKey: "secret",
    baseURL: "https://example.com",
  };
  expect((await generate("Hello", config)).error).toBeTruthy();
  expect(
    (await generate("Hello", { provider: "Groq", model: "model", apiKey: " " }))
      .error,
  ).toBeTruthy();
  expect((await generate("Hello", { provider: "Codex" })).error).toMatch(
    /local development/,
  );
  expect(send).not.toHaveBeenCalled();
});
test("local CLI requires an explicit opt-in and matching loopback origin", async () => {
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("VERCEL", "");
  vi.stubEnv("BUILDFLOW_CODEX", "");
  const request = new Headers({
    host: "localhost:3000",
    origin: "http://localhost:3000",
  });
  vi.mocked(headers).mockResolvedValue(request);
  expect(await localCodexEnabled(true)).toBe(false);
  vi.stubEnv("BUILDFLOW_CODEX", "1");
  expect(await localCodexEnabled(true)).toBe(true);
  request.set("origin", "https://example.com");
  expect(await localCodexEnabled(true)).toBe(false);
  request.set("host", "example.com");
  expect(await localCodexEnabled(true)).toBe(false);
});
test("Gemma takes priority and retries a malformed page without exposing credentials", async () => {
  vi.stubEnv("GEMINI_API_KEY", "google-secret");
  vi.stubEnv("OPENAI_API_KEY", "other-secret");
  vi.stubEnv("AI_BASE_URL", "https://other.example");
  const reply = (text: string) =>
    Response.json({
      candidates: [
        { content: { parts: [{ text: "skip", thought: true }, { text }] } },
      ],
    });
  const send = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(reply("{}"))
    .mockResolvedValueOnce(reply(JSON.stringify(response)));
  vi.stubGlobal("fetch", send);
  const result = await generate("Build a studio page");
  expect(send).toHaveBeenCalledTimes(2);
  const [url, init] = send.mock.calls[0];
  expect(url).toBe(
    "https://generativelanguage.googleapis.com/v1beta/models/gemma-4-31b-it:generateContent",
  );
  expect(new Headers(init?.headers).get("x-goog-api-key")).toBe(
    "google-secret",
  );
  expect(init?.body).not.toContain("secret");
  expect(result.nodes?.[0].props.text).toBe("North");
  expect(JSON.stringify(result)).not.toContain("secret");
});
test("Gemma quota errors do not trigger a second provider", async () => {
  vi.stubEnv("GEMINI_API_KEY", "google-secret");
  const send = vi
    .fn()
    .mockResolvedValue(new Response("secret", { status: 429 }));
  vi.stubGlobal("fetch", send);
  expect((await generate("Build a page")).error).toMatch(/quota/);
  expect(send).toHaveBeenCalledTimes(1);
});
