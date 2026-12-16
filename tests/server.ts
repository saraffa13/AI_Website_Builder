import { spawn } from "node:child_process";
import { setTimeout as pause } from "node:timers/promises";
export default async function start() {
  const server = spawn(
    process.execPath,
    [
      require.resolve("next/dist/bin/next"),
      "start",
      "-p",
      "3100",
      "-H",
      "127.0.0.1",
    ],
    {
      windowsHide: true,
      stdio: "inherit",
      env: {
        ...process.env,
        BUILDFLOW_LOCAL: "1",
        BUILDFLOW_TEST: "1",
        SUPABASE_URL: "",
        OPENAI_API_KEY: "",
        GEMINI_API_KEY: "",
        WILDCARD_DOMAIN: "buildflow.test",
        SITE_URL: "http://127.0.0.1:3100",
      },
    },
  );
  const stop = () => {
    server.kill();
  };
  for (let i = 0; i < 120; i++) {
    if (server.exitCode !== null)
      throw Error("Test server exited. Check the build and port 3100.");
    await pause(250);
    if ((await fetch("http://127.0.0.1:3100/auth").catch(() => null))?.ok)
      return stop;
  }
  stop();
  throw Error("Test server timed out");
}
