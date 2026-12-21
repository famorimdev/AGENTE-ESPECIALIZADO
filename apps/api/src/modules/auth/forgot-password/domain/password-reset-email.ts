import { renderBaseEmail } from "../../../mail/domain/base-template.js";
import type { MailMessage } from "../../../mail/domain/mail.js";

export const PASSWORD_RESET_SUBJECT = "Reset your password";

export function buildResetUrl(appUrl: string, token: string): string {
  return `${appUrl.replace(/\/+$/, "")}/auth/reset-password?token=${encodeURIComponent(token)}`;
}

/** en-US reset email. Only the first name is used; never the password or other personal data. */
export function buildPasswordResetEmail(input: {
  to: string;
  firstName: string;
  resetUrl: string;
}): MailMessage {
  const { html, text } = renderBaseEmail({
    title: PASSWORD_RESET_SUBJECT,
    paragraphs: [
      `Hi ${input.firstName},`,
      "We received a request to reset your password. This link expires in 1 hour and can be used only once.",
      "If you did not ask for this, you can safely ignore this email.",
    ],
    action: { label: "Reset password", url: input.resetUrl },
  });
  return { to: input.to, subject: PASSWORD_RESET_SUBJECT, html, text };
}
