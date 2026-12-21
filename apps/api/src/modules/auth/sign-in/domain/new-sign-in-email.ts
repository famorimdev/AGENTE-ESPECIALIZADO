import { renderBaseEmail } from "../../../mail/domain/base-template.js";
import type { MailMessage } from "../../../mail/domain/mail.js";

export const NEW_SIGN_IN_SUBJECT = "New sign-in to your account";

export function buildForgotPasswordLink(appUrl: string): string {
  return `${appUrl.replace(/\/+$/, "")}/auth/forgot-password`;
}

function formatUtc(date: Date): string {
  return `${date.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

/** en-US new-session notice. Carries no credentials, only first name, time, IP and user agent. */
export function buildNewSignInEmail(input: {
  to: string;
  firstName: string;
  signedInAt: Date;
  ip: string | null;
  userAgent: string | null;
  forgotPasswordUrl: string;
}): MailMessage {
  const { html, text } = renderBaseEmail({
    title: NEW_SIGN_IN_SUBJECT,
    paragraphs: [
      `Hi ${input.firstName},`,
      "We noticed a new sign-in to your account.",
      `Time: ${formatUtc(input.signedInAt)}`,
      `IP address: ${input.ip ?? "unknown"}`,
      `Device: ${input.userAgent ?? "unknown"}`,
      "Your previous sessions were signed out. If you do not recognize this sign-in, reset your password right away.",
    ],
    action: { label: "Reset password", url: input.forgotPasswordUrl },
  });
  return { to: input.to, subject: NEW_SIGN_IN_SUBJECT, html, text };
}
