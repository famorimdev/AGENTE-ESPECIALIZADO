import { Navigate, type RouteObject } from "react-router";
import { AuthPlaceholderPage } from "../pages/auth-placeholder-page.tsx";
import { ConfirmAccountPage } from "../pages/auth/confirm-account/confirm-account-page.tsx";
import { ForgotPasswordPage } from "../pages/auth/forgot-password/forgot-password-page.tsx";
import { ResetPasswordPage } from "../pages/auth/reset-password/reset-password-page.tsx";
import { SignUpPage } from "../pages/auth/sign-up/sign-up-page.tsx";
import { HomePage } from "../pages/home-page.tsx";
import { NotFoundPage } from "../pages/not-found-page.tsx";
import { AppLayout } from "./app-layout.tsx";
import { AuthLayout } from "./auth-layout.tsx";

export const routes: RouteObject[] = [
  { path: "/", element: <Navigate to="/app" replace /> },
  {
    path: "/auth",
    element: <AuthLayout />,
    children: [
      { index: true, element: <Navigate to="/auth/sign-in" replace /> },
      { path: "sign-in", element: <AuthPlaceholderPage title="Sign in" /> },
      { path: "sign-up", element: <SignUpPage /> },
      { path: "forgot-password", element: <ForgotPasswordPage /> },
      { path: "reset-password", element: <ResetPasswordPage /> },
      { path: "confirm-account", element: <ConfirmAccountPage /> },
    ],
  },
  { path: "/app", element: <AppLayout />, children: [{ index: true, element: <HomePage /> }] },
  { path: "*", element: <NotFoundPage /> },
];
