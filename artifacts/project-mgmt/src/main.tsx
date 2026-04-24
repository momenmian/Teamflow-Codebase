import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { setRequesterIdGetter } from "@workspace/api-client-react";

setRequesterIdGetter(() => {
  try {
    const stored = localStorage.getItem("currentMember");
    const member = stored ? JSON.parse(stored) : null;
    return member?.id != null ? String(member.id) : null;
  } catch {
    return null;
  }
});

createRoot(document.getElementById("root")!).render(<App />);
