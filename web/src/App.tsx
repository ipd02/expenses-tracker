import { useMemo, useState } from "react";
import { createApi } from "./api";
import { addPasskeyUrl, signIn, signOut } from "./auth";
import { ConnectionBar } from "./ConnectionBar";
import type { Config } from "./config";
import { Expenses } from "./Expenses";
import { Monthly } from "./Monthly";

export function App({ config, signedIn }: { config: Config; signedIn: boolean }) {
  const api = useMemo(() => createApi(config), [config]);
  const [view, setView] = useState<"expenses" | "monthly">("expenses");

  if (!signedIn) {
    return (
      <main className="signin">
        <h1>Expenses</h1>
        <button onClick={() => void signIn(config)}>Sign in</button>
      </main>
    );
  }
  return (
    <main>
      <header>
        <h1>Expenses</h1>
        <nav>
          <button aria-pressed={view === "expenses"} onClick={() => setView("expenses")}>
            Transactions
          </button>
          <button aria-pressed={view === "monthly"} onClick={() => setView("monthly")}>
            Monthly
          </button>
        </nav>
        <span className="account">
          <a href={addPasskeyUrl(config)}>Add passkey</a>
          <button onClick={() => void signOut(config)}>Sign out</button>
        </span>
      </header>
      <ConnectionBar api={api} />
      {view === "expenses" ? <Expenses api={api} /> : <Monthly api={api} />}
    </main>
  );
}
