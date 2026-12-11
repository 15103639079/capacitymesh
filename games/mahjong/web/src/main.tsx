import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { MotionConfig } from "motion/react";
import { AcuProvider } from "./acu/store";
import "./index.css";
import "./weavetoken.css";

function SharedMotion({ children }: { children: React.ReactNode }) {
  const [reduce, setReduce] = useState(() => localStorage.getItem("weavetoken:motion") === "reduce");
  useEffect(() => {
    document.documentElement.dataset.motion = reduce ? "reduce" : "system";
    const sync = (event: StorageEvent) => {if (event.key === "weavetoken:motion") setReduce(event.newValue === "reduce");};
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [reduce]);
  return <MotionConfig reducedMotion={reduce ? "always" : "user"}>{children}</MotionConfig>;
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <SharedMotion>
    <AcuProvider>
      <App />
    </AcuProvider>
    </SharedMotion>
  </React.StrictMode>
);
