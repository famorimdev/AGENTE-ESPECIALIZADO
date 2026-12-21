import { QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider, createBrowserRouter } from "react-router";
import { createQueryClient } from "./features/session/query-client.ts";
import { SessionProvider } from "./features/session/session-provider.tsx";
import { routes } from "./routes/routes.tsx";
import "./index.css";

const queryClient = createQueryClient();
const router = createBrowserRouter(routes);
const container = document.getElementById("root");
if (!container) throw new Error("Root element not found");

createRoot(container).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <RouterProvider router={router} />
      </SessionProvider>
    </QueryClientProvider>
  </StrictMode>,
);
