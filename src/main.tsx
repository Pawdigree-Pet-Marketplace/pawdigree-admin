import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import { AdminSkeletonThemeProvider } from "./components/common/skeletons";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AdminSkeletonThemeProvider>
      <App />
    </AdminSkeletonThemeProvider>
  </StrictMode>,
);
