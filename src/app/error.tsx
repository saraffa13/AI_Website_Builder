"use client";
export default function Failure({ reset }: { reset: () => void }) {
  return (
    <main className="auth">
      <div className="card stack">
        Unable to load this page. Check your connection and server
        configuration.<button onClick={reset}>Try again</button>
      </div>
    </main>
  );
}
