const escapeHtml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

export type EmailContent = {
  title: string;
  /** Plain paragraphs; escaped automatically. */
  paragraphs: string[];
  action?: { label: string; url: string };
};

/** Shared en-US layout used by every flow-specific email (confirmation, reset, ...). */
export function renderBaseEmail({ title, paragraphs, action }: EmailContent) {
  const body = paragraphs.map((p) => `<p style="margin:0 0 16px">${escapeHtml(p)}</p>`).join("");
  const button = action
    ? `<p style="margin:24px 0"><a href="${escapeHtml(action.url)}" style="background:#111827;color:#ffffff;padding:12px 20px;border-radius:6px;text-decoration:none;display:inline-block">${escapeHtml(action.label)}</a></p>
<p style="margin:0 0 16px;font-size:13px;color:#6b7280">If the button does not work, copy this link into your browser:<br>${escapeHtml(action.url)}</p>`
    : "";
  const html = `<!doctype html>
<html lang="en-US"><body style="margin:0;background:#f3f4f6;font-family:Arial,Helvetica,sans-serif;color:#111827">
<div style="max-width:520px;margin:0 auto;padding:32px 24px;background:#ffffff">
<h1 style="font-size:20px;margin:0 0 24px">${escapeHtml(title)}</h1>
${body}${button}
</div></body></html>`;
  const text = [
    title,
    "",
    ...paragraphs,
    ...(action ? ["", `${action.label}: ${action.url}`] : []),
  ].join("\n");
  return { html, text };
}
