import { useState } from "react";
import { domain } from "@/server/domains";
export function DomainSettings({ id }: { id: string }) {
  const [host, set] = useState(""),
    [message, show] = useState(""),
    [busy, wait] = useState(false);
  async function run(verify: boolean) {
    wait(true);
    try {
      show(await domain(id, host, verify));
    } catch {
      show("Could not check the domain. Try again.");
    } finally {
      wait(false);
    }
  }
  return (
    <details>
      <summary>Custom domain</summary>
      <div className="stack">
        <input
          disabled={busy}
          value={host}
          onChange={(e) => {
            set(e.target.value);
            show("");
          }}
          aria-label="Hostname"
          placeholder="www.example.com"
        />
        <div className="row">
          <button disabled={!host || busy} onClick={() => run(false)}>
            DNS instructions
          </button>
          <button disabled={!host || busy} onClick={() => run(true)}>
            Verify
          </button>
        </div>
        <p role="status">{busy ? "Checking…" : message}</p>
      </div>
    </details>
  );
}
