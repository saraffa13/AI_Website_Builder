export const providers = {
  OpenAI: { model: "gpt-4.1-mini", url: "https://api.openai.com/v1" },
  Gemini: {
    model: "gemini-4-hydrogen",
    url: "https://generativelanguage.googleapis.com/v1beta/openai",
  },
  Groq: { model: "openai/gpt-oss-20b", url: "https://api.groq.com/openai/v1" },
};
export type Provider = keyof typeof providers;
export type SharedProvider = "Gemma" | "Server";
export type Source = Provider | SharedProvider | "Codex";
