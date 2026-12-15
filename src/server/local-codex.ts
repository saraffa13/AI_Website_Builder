import { execFile } from "node:child_process";
import { existsSync, globSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { headers } from "next/headers";

export async function localCodexEnabled(submitting = false) {
  if (
    process.env.NODE_ENV !== "development" ||
    process.env.VERCEL ||
    process.env.BUILDFLOW_CODEX !== "1"
  )
    return false;
  const h = await headers();
  const host = h.get("host");
  return (
    !!host &&
    /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) &&
    (!submitting ||
      ["http://" + host, "https://" + host].includes(h.get("origin") ?? ""))
  );
}

function executable() {
  if (process.platform === "win32" && process.env.APPDATA) {
    // npm installs a .cmd shim. Launch the native binary without a shell.
    const cwd = join(process.env.APPDATA, "npm/node_modules/@openai/codex");
    if (existsSync(cwd)) {
      const [file] = globSync(
        "node_modules/@openai/codex-win32-*/vendor/*/bin/codex.exe",
        { cwd },
      );
      if (file) return join(cwd, file);
    }
  }
  return "codex";
}

export async function runCodex(prompt: string, schema: object) {
  const cwd = await mkdtemp(join(tmpdir(), "buildflow-"));
  try {
    await writeFile(join(cwd, "schema.json"), JSON.stringify(schema));
    const env: NodeJS.ProcessEnv = { NODE_ENV: "development" };
    for (const name of [
      "PATH",
      "HOME",
      "USERPROFILE",
      "APPDATA",
      "LOCALAPPDATA",
      "SYSTEMROOT",
      "TEMP",
      "TMP",
      "CODEX_HOME",
    ]) {
      if (process.env[name]) env[name] = process.env[name];
    }
    await new Promise<void>((resolve, reject) => {
      const child = execFile(
        executable(),
        [
          "exec",
          "--ephemeral",
          "--ignore-user-config",
          "--skip-git-repo-check",
          "--sandbox",
          "read-only",
          "--disable",
          "shell_tool",
          "--disable",
          "unified_exec",
          "--output-schema",
          "schema.json",
          "-o",
          "page.json",
          "-",
        ],
        { cwd, env, windowsHide: true, timeout: 120000 },
        (error) => (error ? reject(error) : resolve()),
      );
      child.stdin?.on("error", () => {}).end(prompt);
    });
    return JSON.parse(
      await readFile(join(cwd, "page.json"), "utf8"),
    ) as unknown;
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
}
