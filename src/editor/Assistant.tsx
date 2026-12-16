import { useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui";
import { providers, type Source, type SharedProvider } from "@/lib/providers";
import type { Block } from "@/lib/model";
import { palettes, paletteNames, type Palette } from "@/lib/palettes";
import { generate } from "@/server/ai";

type Props = {
  codex: boolean;
  serverAI: SharedProvider | false;
  prompt: string;
  write: (text: string) => void;
  apply: (nodes: Block[]) => void;
};

export function Assistant({ codex, serverAI, prompt, write, apply }: Props) {
  const [source, select] = useState<Source>("Gemma");
  const [palette, choose] = useState<Palette>();
  const [key, setKey] = useState("");
  const [model, setModel] = useState(providers.OpenAI.model);
  const [busy, setBusy] = useState(false);
  const [error, message] = useState("");
  const panel = useRef<HTMLDivElement>(null);
  const personal =
    source !== "Server" && source !== "Codex" && source !== "Gemma";
  const missingGemma = source === "Gemma" && serverAI !== "Gemma";

  async function submit() {
    setBusy(true);
    message("");
    try {
      const result = await generate(
        prompt,
        personal
          ? { provider: source, apiKey: key.trim(), model: model.trim() }
          : { provider: source },
        palette,
      );
      // Closing the dialog discards late results, even after switching pages.
      if (!panel.current) return;
      if (result.nodes) apply(result.nodes);
      else message(result.error);
    } catch {
      message("Generation failed. Please retry.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="stack" ref={panel}>
      <label>
        Provider
        <select
          disabled={busy}
          value={source}
          onChange={(e) => {
            const next = e.target.value as Source;
            setKey("");
            message("");
            select(next);
            if (next !== "Server" && next !== "Codex" && next !== "Gemma")
              setModel(providers[next].model);
          }}
        >
          <option value="Gemma">Gemma 4 · 31B (default)</option>
          {serverAI === "Server" && (
            <option value="Server">BuildFlow server</option>
          )}
          {codex && <option value="Codex">Codex · Local CLI</option>}
          {Object.keys(providers).map((name) => (
            <option key={name} value={name}>
              {name === "Gemini" ? "Google Gemini" : name}
            </option>
          ))}
        </select>
      </label>
      {source === "Gemma" && !missingGemma && (
        <small>
          If Gemma 4 31B is busy, BuildFlow retries once, then tries Gemma 4 26B
          and Gemini Flash.
        </small>
      )}
      {missingGemma && (
        <small role="status">
          Gemma 4 needs a server key. Choose another provider or ask the site
          owner to configure GEMINI_API_KEY.
        </small>
      )}
      {personal && (
        <>
          <label>
            Model ID
            <input
              disabled={busy}
              maxLength={128}
              value={model}
              onChange={(e) => setModel(e.target.value)}
              spellCheck={false}
            />
          </label>
          <label>
            {source} API key
            <input
              type="password"
              autoComplete="off"
              disabled={busy}
              maxLength={1024}
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder="Paste your API key"
            />
          </label>
          <small>
            BuildFlow forwards your key to {source} for this request. Closing
            the assistant or switching providers clears it. Provider charges may
            apply.
          </small>
        </>
      )}
      {source === "Codex" && (
        <small>
          Uses your local Codex CLI login and plan limits. Run{" "}
          <code>codex login</code> first.
        </small>
      )}
      <label>
        Describe your page
        <textarea
          disabled={busy}
          value={prompt}
          onChange={(e) => write(e.target.value)}
          placeholder="A minimal landing page for a design studio…"
          maxLength={1500}
        />
      </label>
      <fieldset disabled={busy} className="palettePicker">
        <legend>Color palette / {palette ?? "Automatic"}</legend>
        <button
          type="button"
          aria-pressed={!palette}
          onClick={() => choose(undefined)}
        >
          Auto
        </button>
        {paletteNames.map((name) => (
          <button
            key={name}
            type="button"
            aria-label={name}
            title={name}
            aria-pressed={palette === name}
            onClick={() => choose(name)}
          >
            {Object.values(palettes[name]).map((background) => (
              <span key={background} style={{ background }} />
            ))}
          </button>
        ))}
      </fieldset>
      <small>
        Generation replaces the current page. You can undo this change.
      </small>
      {error && <span role="alert">{error}</span>}
      <Button
        disabled={
          busy ||
          missingGemma ||
          prompt.trim().length < 5 ||
          (personal && (!key.trim() || !model.trim()))
        }
        onClick={submit}
      >
        <Sparkles />
        {busy ? "Generating…" : "Generate page"}
      </Button>
    </div>
  );
}
