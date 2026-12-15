"use client";
import { useState, useEffect } from "react";
import { auth, recover } from "@/server/actions";
import { Brand } from "@/components/ui";
export default function Auth() {
  const [mode, set] = useState("signin"),
    [message, msg] = useState(""),
    [busy, wait] = useState(false),
    [tokens, save] = useState<URLSearchParams>();
  useEffect(() => {
    const p = new URLSearchParams(location.hash.slice(1));
    if (p.get("type") === "recovery") {
      save(p);
      set("recover");
    }
    history.replaceState(null, "", "/auth");
  }, []);
  const labels: Record<string, string> = {
    signin: "Sign in",
    signup: "Create account",
    reset: "Send reset link",
    recover: "Update password",
  };
  return (
    <main className="auth">
      <form
        className="card stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          wait(true);
          try {
            const password = String(f.get("password") || "");
            msg(
              mode === "recover"
                ? await recover(
                    tokens!.get("access_token")!,
                    tokens!.get("refresh_token")!,
                    password,
                  )
                : await auth(mode, String(f.get("email")), password),
            );
          } catch {
            msg("Connection failed. Check server configuration.");
          } finally {
            wait(false);
          }
        }}
      >
        <Brand />
        <h1>{labels[mode]}</h1>
        {mode !== "recover" && (
          <label>
            Email
            <input name="email" type="email" required />
          </label>
        )}
        {mode !== "reset" && (
          <label>
            Password
            <input
              name="password"
              type="password"
              minLength={8}
              maxLength={128}
              required
            />
          </label>
        )}
        <button disabled={busy} className="primary">
          {busy ? "Please wait…" : labels[mode]}
        </button>
        <span role="status">{message}</span>
        {["signin", "signup", "reset"]
          .filter((m) => m !== mode)
          .map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                set(m);
                msg("");
              }}
            >
              {m === "reset" ? "Forgot password?" : labels[m]}
            </button>
          ))}
      </form>
    </main>
  );
}
