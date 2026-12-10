import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { restoreSession } from "./auth";
import { loadConfig } from "./config";
import "./styles.css";

const root = createRoot(document.getElementById("root")!);

// Runs once, outside React, so the one-time code is never exchanged twice.
loadConfig()
  .then(async (config) => {
    const signedIn = await restoreSession(config);
    root.render(
      <StrictMode>
        <App config={config} signedIn={signedIn} />
      </StrictMode>,
    );
  })
  .catch(() => root.render(<p className="error">The app could not start. Check config.json.</p>));
