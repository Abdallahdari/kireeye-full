/**
 * Guryo's transactional emails: subject, plain text and HTML for each.
 *
 * The HTML follows email-client rules rather than web rules: table layout,
 * inline styles only, no SVG, no web fonts, no floats, a fixed 600px column
 * that shrinks on phones, and a "bulletproof" button (a coloured table cell)
 * so it renders the same in Gmail, Outlook and Apple Mail.
 */
import { existsSync } from "fs";
import path from "path";
import { env } from "../config/env";

// The website card's photo travels inside the email as an attachment (shown
// inline via its Content-ID), so it appears even before the site is on a
// public domain and in clients that block remote images.
const SITE_CARD_PATH = path.resolve(process.cwd(), "assets/email/site-card.jpg");
const SITE_CARD_CID = "site-card@guryo";
const hasSiteCard = existsSync(SITE_CARD_PATH);

/** Inline images every email needs; pass to nodemailer's `attachments`. */
export const emailAttachments = hasSiteCard
  ? [{ filename: "guryo.jpg", path: SITE_CARD_PATH, cid: SITE_CARD_CID, contentDisposition: "inline" as const }]
  : [];

export interface Email {
  subject: string;
  text: string;
  html: string;
}

const C = {
  brand: "#E11D48",
  ink: "#16202B",
  body: "#3F4B59",
  muted: "#6B7A8A",
  line: "#E5E9EE",
  page: "#F3F5F7",
  soft: "#F8FAFB",
};
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** The site's public address, e.g. "guryo.so", spelled out so people can check it. */
export function siteHost(): string {
  try {
    return new URL(env.clientUrl).host;
  } catch {
    return env.clientUrl;
  }
}

const siteUrl = () => env.clientUrl.replace(/\/+$/, "");

// ---------------------------------------------------------------------------
// Building blocks
// ---------------------------------------------------------------------------

function heading(text: string): string {
  return `<h1 style="margin:0 0 16px;font-family:${FONT};font-size:24px;line-height:32px;font-weight:700;color:${C.ink};letter-spacing:-0.3px">${text}</h1>`;
}

function paragraph(html: string, opts: { muted?: boolean; small?: boolean; last?: boolean } = {}): string {
  const size = opts.small ? "14px;line-height:22px" : "16px;line-height:26px";
  return `<p style="margin:0 0 ${opts.last ? 0 : 16}px;font-family:${FONT};font-size:${size};color:${opts.muted ? C.muted : C.body}">${html}</p>`;
}

function button(href: string, label: string): string {
  const h = escapeHtml(href);
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0 8px">
<tr><td align="center" bgcolor="${C.brand}" style="border-radius:10px">
<a href="${h}" target="_blank" style="display:inline-block;padding:14px 28px;font-family:${FONT};font-size:16px;font-weight:700;line-height:20px;color:#ffffff;text-decoration:none;border-radius:10px">${escapeHtml(label)}</a>
</td></tr></table>
${paragraph(`Button not working? Open this link:<br><a href="${h}" style="color:${C.brand};word-break:break-all">${escapeHtml(href)}</a>`, { muted: true, small: true })}`;
}

function divider(): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:8px 0 24px"><div style="height:1px;line-height:1px;font-size:1px;background:${C.line}">&nbsp;</div></td></tr></table>`;
}

/** A second-language block (Somali), visually quieter than the main message. */
function somaliBlock(title: string, bodyHtml: string): string {
  return `${divider()}
<p style="margin:0 0 8px;font-family:${FONT};font-size:12px;line-height:16px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;color:${C.muted}">Soomaali</p>
<p style="margin:0 0 8px;font-family:${FONT};font-size:16px;line-height:24px;font-weight:700;color:${C.ink}">${title}</p>
${paragraph(bodyHtml, { small: true, last: true })}`;
}

/** Label/value rows in a soft box, for details like name and phone. */
function detailsTable(rows: [string, string][]): string {
  const cells = rows
    .map(
      ([k, v], i) => `<tr>
<td style="padding:12px 16px;${i ? `border-top:1px solid ${C.line};` : ""}font-family:${FONT};font-size:14px;line-height:20px;color:${C.muted};width:110px;vertical-align:top">${escapeHtml(k)}</td>
<td style="padding:12px 16px;${i ? `border-top:1px solid ${C.line};` : ""}font-family:${FONT};font-size:14px;line-height:20px;color:${C.ink};font-weight:600;word-break:break-word">${escapeHtml(v)}</td>
</tr>`
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 0;background:${C.soft};border:1px solid ${C.line};border-radius:10px;border-collapse:separate">${cells}</table>`;
}

function badge(text: string, color: string, background: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 16px"><tr><td style="background:${background};border-radius:999px;padding:5px 12px;font-family:${FONT};font-size:12px;line-height:16px;font-weight:700;color:${color}">${escapeHtml(text)}</td></tr></table>`;
}

/**
 * Link-preview style card for the website (photo, name, description, address),
 * like the ones large companies put at the end of their emails. Left out if
 * the photo file is missing.
 */
function websiteCard(): string {
  const url = escapeHtml(siteUrl());
  const host = escapeHtml(siteHost());
  if (!hasSiteCard) return "";
  return `<tr><td style="padding:16px 0 0">
<a href="${url}" target="_blank" style="text-decoration:none;color:inherit;display:block">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff;border:1px solid ${C.line};border-radius:14px;border-collapse:separate;overflow:hidden">
<tr><td style="padding:0;line-height:0;font-size:0;border-radius:14px 14px 0 0;overflow:hidden;background:${C.ink}">
<img src="cid:${SITE_CARD_CID}" width="600" alt="Guryo — homes for rent and sale in Somalia" style="display:block;width:100%;max-width:600px;height:auto;border:0;border-radius:14px 14px 0 0;font-family:${FONT};font-size:14px;line-height:20px;color:#ffffff">
</td></tr>
<tr><td style="padding:20px 24px 22px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="vertical-align:middle">
<p style="margin:0 0 4px;font-family:${FONT};font-size:12px;line-height:16px;color:${C.muted}">&#128274; ${host}</p>
<p style="margin:0 0 4px;font-family:${FONT};font-size:17px;line-height:24px;font-weight:700;color:${C.ink}">Guryo — Homes for rent and sale in Somalia</p>
<p style="margin:0;font-family:${FONT};font-size:14px;line-height:21px;color:${C.body}">Houses and apartments in Mogadishu, Hargeisa, Garowe and across Somalia, posted by approved businesses.</p>
</td>
<td width="20" style="width:20px">&nbsp;</td>
<td align="right" style="vertical-align:middle;white-space:nowrap">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="border:1px solid ${C.line};border-radius:999px;padding:9px 16px;font-family:${FONT};font-size:14px;line-height:18px;font-weight:700;color:${C.ink}">Visit&nbsp;&rarr;</td>
</tr></table>
</td>
</tr></table>
</td></tr>
</table>
</a>
</td></tr>`;
}

/**
 * Page shell: hidden preview text, logo header, white card, and a footer that
 * names the real website so recipients can tell the email is genuine.
 */
function layout(preview: string, contentHtml: string): string {
  const url = escapeHtml(siteUrl());
  const host = escapeHtml(siteHost());
  return `<!DOCTYPE html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light">
<title>Guryo</title>
<style>@media only screen and (max-width:620px){.content{padding:28px 22px !important}}</style>
</head>
<body style="margin:0;padding:0;background:${C.page};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${C.page}">${escapeHtml(preview)}&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.page}">
<tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px">

<tr><td style="padding:0 4px 20px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="vertical-align:middle">
<a href="${url}" target="_blank" style="text-decoration:none">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td width="34" height="34" align="center" bgcolor="${C.brand}" style="width:34px;height:34px;border-radius:9px;font-family:${FONT};font-size:19px;line-height:34px;font-weight:800;color:#ffffff">G</td>
<td style="padding-left:10px;font-family:${FONT};font-size:22px;line-height:34px;font-weight:700;color:${C.ink};letter-spacing:-0.4px">guryo</td>
</tr></table></a>
</td>
<td align="right" style="vertical-align:middle;font-family:${FONT};font-size:13px;line-height:34px;color:${C.muted}">
<a href="${url}" target="_blank" style="color:${C.muted};text-decoration:none">${host}</a>
</td>
</tr></table>
</td></tr>

<tr><td style="background:#ffffff;border:1px solid ${C.line};border-radius:14px;overflow:hidden">
<div style="height:4px;line-height:4px;font-size:4px;background:${C.brand}">&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr><td style="padding:36px 40px 36px" class="content">${contentHtml}</td></tr>
</table>
</td></tr>

${websiteCard()}

<tr><td style="padding:24px 8px 0;text-align:center">
<p style="margin:0 0 8px;font-family:${FONT};font-size:13px;line-height:20px;color:${C.muted}">
Sent by Guryo &middot; <a href="${url}" target="_blank" style="color:${C.ink};font-weight:600;text-decoration:none">${host}</a>
</p>
<p style="margin:0 0 8px;font-family:${FONT};font-size:12px;line-height:18px;color:${C.muted}">
Only log in at ${host}. We will never ask for your password by email, phone or WhatsApp.<br>
Ku gal oo keliya ${host}. Weligeen kuma weydiin doonno furahaaga sirta ah.
</p>
<p style="margin:0;font-family:${FONT};font-size:12px;line-height:18px;color:${C.muted}">&copy; ${new Date().getFullYear()} Guryo. Mogadishu, Somalia.</p>
</td></tr>

</table>
</td></tr></table>
</body></html>`;
}

const textFooter = () =>
  `\n\n— The Guryo team\n${siteUrl()}\nOnly log in at ${siteHost()}. We will never ask for your password.`;

// ---------------------------------------------------------------------------
// Emails
// ---------------------------------------------------------------------------

export function businessWelcomeEmail(user: { firstName: string; lastName: string }): Email {
  const name = `${user.firstName} ${user.lastName}`.trim();
  const loginUrl = `${siteUrl()}/login`;
  const n = escapeHtml(name);

  const html = layout(
    "Your business account is approved. Log in and list your homes for free.",
    `${badge("Account approved", "#047857", "#ECFDF5")}
${heading(`Welcome to Guryo, ${n}`)}
${paragraph("Good news: your business account has been approved. You can now log in and list your homes for rent or for sale, free of charge.")}
${paragraph("Every day, people across Somalia search Guryo for their next home. Add clear photos, the price and the neighbourhood, and they can call or WhatsApp you directly.")}
${button(loginUrl, "Log in to Guryo")}
${somaliBlock(
  `Ku soo dhawoow Guryo, ${n}`,
  "Akoonkaaga ganacsiga waa la oggolaaday. Hadda waad geli kartaa oo guryahaaga kiro ama iib ahaan bilaash ugu dhigi kartaa."
)}`
  );

  const text =
    `Welcome to Guryo, ${name}\n\n` +
    `Your business account has been approved. You can now log in and list your homes for rent or for sale, free of charge.\n\n` +
    `Log in: ${loginUrl}\n\n` +
    `Ku soo dhawoow Guryo! Akoonkaaga ganacsiga waa la oggolaaday. Hadda waad geli kartaa oo guryahaaga bilaash ugu dhigi kartaa.` +
    textFooter();

  return { subject: "Welcome to Guryo — your business account is approved", text, html };
}

export function businessRejectedEmail(user: { firstName: string; lastName: string }): Email {
  const name = `${user.firstName} ${user.lastName}`.trim();
  const contactUrl = `${siteUrl()}/contact`;

  const html = layout(
    "An update on your business registration.",
    `${heading("About your business registration")}
${paragraph(`Hello ${escapeHtml(name)},`)}
${paragraph("Thank you for registering on Guryo. After reviewing your details, we weren't able to approve your business account at this time.")}
${paragraph("If you think this is a mistake, or you'd like to send more information, reply to this email or contact us. We're happy to take another look.")}
${button(contactUrl, "Contact us")}
${somaliBlock(
  "Ku saabsan diiwaangelinta ganacsigaaga",
  "Waad ku mahadsan tahay is-diiwaangelinta Guryo. Hadda ma aynaan oggolaan karin akoonkaaga ganacsiga. Haddii aad u malaynayso inay qalad tahay, nala soo xiriir."
)}`
  );

  const text =
    `Hello ${name},\n\nThank you for registering on Guryo. We weren't able to approve your business account at this time.\n\n` +
    `If you think this is a mistake, reply to this email or contact us: ${contactUrl}` +
    textFooter();

  return { subject: "Update on your business registration — Guryo", text, html };
}

export function newUserAlertEmail(user: {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  city: string | null;
  role: string;
}): Email {
  const name = `${user.firstName} ${user.lastName}`.trim();
  const isBusiness = user.role === "BUSINESS";
  const reviewUrl = `${siteUrl()}/dashboard/admin/${isBusiness ? "business-approvals" : "users"}`;
  const rows: [string, string][] = [
    ["Name", name],
    ["Account", isBusiness ? "Business" : "Tenant"],
    ["Phone", user.phone],
    ["Email", user.email],
    ["City", user.city ?? "—"],
    ["Signed up", new Date().toLocaleString("en-GB", { timeZone: "Africa/Mogadishu", dateStyle: "medium", timeStyle: "short" })],
  ];

  const html = layout(
    `${name} just signed up${isBusiness ? " and is waiting for your approval" : ""}.`,
    `${isBusiness ? badge("Waiting for approval", "#B45309", "#FFFBEB") : badge("New tenant", "#1D4ED8", "#EFF6FF")}
${heading(isBusiness ? "New business sign-up" : "New tenant sign-up")}
${paragraph(
  isBusiness
    ? `<strong style="color:${C.ink}">${escapeHtml(name)}</strong> registered a business account. They can't post listings until you approve them.`
    : `<strong style="color:${C.ink}">${escapeHtml(name)}</strong> created a tenant account.`
)}
${detailsTable(rows)}
${button(reviewUrl, isBusiness ? "Review and approve" : "View users")}`
  );

  const text =
    `New ${isBusiness ? "business (waiting for approval)" : "tenant"} on Guryo\n\n` +
    rows.map(([k, v]) => `${k}: ${v}`).join("\n") +
    `\n\n${isBusiness ? "Review and approve" : "View users"}: ${reviewUrl}`;

  return { subject: `New ${isBusiness ? "business" : "tenant"} sign-up: ${name}`, text, html };
}

export function passwordResetEmail(resetUrl: string): Email {
  const html = layout(
    "Reset your Guryo password. This link expires in 1 hour.",
    `${heading("Reset your password")}
${paragraph("We received a request to reset the password for your Guryo account. Click the button below to choose a new one.")}
${button(resetUrl, "Choose a new password")}
${paragraph("This link expires in 1 hour. If you didn't ask for this, you can ignore this email: your password won't change.", { muted: true, small: true, last: true })}
${somaliBlock("Beddel furahaaga sirta ah", "Riix badhanka sare si aad u doorato fure cusub. Xiriirkani wuxuu dhacayaa 1 saac kadib. Haddii aadan codsan, iska indho tir emailkan.")}`
  );
  const text = `Reset your Guryo password: ${resetUrl}\n\nThis link expires in 1 hour. If you didn't ask for this, ignore this email.` + textFooter();
  return { subject: "Reset your password — Guryo", text, html };
}

export function verificationEmail(verifyUrl: string): Email {
  const html = layout(
    "Confirm your email address to finish setting up your Guryo account.",
    `${heading("Confirm your email")}
${paragraph("Welcome to Guryo! Please confirm your email address to finish setting up your account.")}
${button(verifyUrl, "Confirm my email")}
${paragraph("This link expires in 24 hours. If you didn't create an account, you can ignore this email.", { muted: true, small: true, last: true })}`
  );
  const text = `Welcome to Guryo! Confirm your email: ${verifyUrl}\n\nThis link expires in 24 hours.` + textFooter();
  return { subject: "Confirm your email — Guryo", text, html };
}
