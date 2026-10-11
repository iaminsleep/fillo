import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { createFillo } from "./sdk/fillo";
import { FilloProvider } from "./sdk/FilloProvider";
import { requestPersistentStorage } from "./storage/persistence";
import { initializeLogs } from "./diagnostics/sessionLog";
import { FILLO_VERSION } from "./sdk/version";
import "./index.css";

initializeLogs(FILLO_VERSION);
const fillo = createFillo();
void requestPersistentStorage();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <FilloProvider client={fillo}>
      <App />
    </FilloProvider>
  </StrictMode>,
);
