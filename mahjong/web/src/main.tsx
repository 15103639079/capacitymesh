import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { AcuProvider } from "./acu/store";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <AcuProvider>
      <App />
    </AcuProvider>
  </React.StrictMode>
);
