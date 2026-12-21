import { renderBaseEmail } from "../../../mail/domain/base-template.js";

export const CONFIRMATION_SUBJECT = "Confirm your account";

export function buildConfirmationUrl(appUrl: string, token: string): string {
  const base = appUrl.replace(/\/+$/, "");
  return `${base}/auth/confirm-account?token=${encodeURIComponent(token)}`;
}

/** en-US confirmation email (HTML + plain text). */
export function renderConfirmationEmail({ firstName, url }: { firstName: string; url: string }) {
  return renderBaseEmail({
    title: CONFIRMATION_SUBJECT,
    paragraphs: [
      `Hi ${firstName},`,
      "Thanks for signing up. Confirm your email address to activate your account.",
      "This link expires in 24 hours and can be used only once. If you did not create an account, you can ignore this email.",
    ],
    action: { label: "Confirm account", url },
  });
}
