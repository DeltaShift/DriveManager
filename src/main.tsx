import React from "react";
import ReactDOM from "react-dom/client";
import { ToastProvider } from "./components/ToastProvider";
import "./index.css";
import { Dashboard } from "./pages/Dashboard";
import { Options } from "./pages/Options";
import { Popup } from "./pages/Popup";

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Root element not found.");
}

const page = rootElement.dataset.page;

const App = () => {
  if (page === "options") {
    return <Options />;
  }
  if (page === "dashboard") {
    return <Dashboard />;
  }
  return <Popup />;
};

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <ToastProvider>
      <App />
    </ToastProvider>
  </React.StrictMode>
);
