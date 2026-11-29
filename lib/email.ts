import "server-only";

/**
 * Sends the sign-in link. Uses Resend (Vercel Marketplace) when RESEND_API_KEY is set;
 * in local development without it, the link is printed to the server console instead.
 */
export async function sendMagicLinkEmail(email: string, url: string) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    if (process.env.NODE_ENV === "production") throw new Error("Email is not configured (RESEND_API_KEY).");
    console.info(`\n[plekje] Magic link for ${email}:\n${url}\n`);
    return;
  }
  const from = process.env.EMAIL_FROM ?? "Plekje <onboarding@resend.dev>";
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: email,
      subject: "Your Plekje sign-in link",
      text: `Bienvenue!\n\nTap the link below to sign in to Plekje. It is valid for 10 minutes.\n\n${url}\n\nDidn't ask for this? You can ignore this email.`,
      html: magicLinkHtml(url),
    }),
  });
  if (!res.ok) {
    const detail = await res.json().then((b: { message?: string }) => b.message, () => undefined);
    throw new Error(`Email failed (${res.status})${detail ? `: ${detail}` : ""}`);
  }
}

function magicLinkHtml(url: string) {
  return `<!doctype html><html><body style="margin:0;background:#F7F3EA;font-family:Inter,Helvetica,Arial,sans-serif;color:#1F2A44">
  <div style="max-width:480px;margin:0 auto;padding:40px 24px">
    <div style="height:2px;background:linear-gradient(90deg,#2B4C9B 0 33%,#fff 33% 66%,#D9432F 66%)"></div>
    <h1 style="font-family:Georgia,serif;font-weight:600;font-size:28px;margin:28px 0 8px">Bienvenue</h1>
    <p style="font-size:16px;line-height:1.5;margin:0 0 24px;color:#4A5468">Tap the button to sign in to Plekje. The link is valid for 10 minutes.</p>
    <a href="${url}" style="display:inline-block;background:#C8553D;color:#F7F3EA;text-decoration:none;padding:14px 22px;border-radius:999px;font-weight:600">Se connecter</a>
    <p style="font-size:13px;color:#7B8394;margin-top:32px">Didn't ask for this? You can ignore this email.</p>
  </div></body></html>`;
}
