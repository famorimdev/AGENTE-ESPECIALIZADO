import { renderBaseEmail } from "../../../mail/domain/base-template.js";
import type { MailMessage } from "../../../mail/domain/mail.js";

export const PASSWORD_CHANGED_SUBJECT = "Your password was changed";

export function buildForgotPasswordUrl(appUrl: string): string {
  return `${appUrl.replace(/\/+$/, "")}/auth/forgot-password`;
}

function formatUtc(date: Date): string {
  return `${date.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

/** en-US confirmation of a password change. Only the first name; never the password. */
export function buildPasswordChangedEmail(input: {
  to: string;
  firstName: string;
  changedAt: Date;
  forgotPasswordUrl: string;
}): MailMessage {
  const { html, text } = renderBaseEmail({
    title: PASSWORD_CHANGED_SUBJECT,
    paragraphs: [
      `Hi ${input.firstName},`,
      `The password for your account was changed on ${formatUtc(input.changedAt)}. All your active sessions were signed out.`,
      "If this was not you, reset your password again right away.",
    ],
    action: { label: "Reset password", url: input.forgotPasswordUrl },
  });
  return { to: input.to, subject: PASSWORD_CHANGED_SUBJECT, html, text };
}
