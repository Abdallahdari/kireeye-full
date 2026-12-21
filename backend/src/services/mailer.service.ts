/**
 * Sends transactional email over SMTP (Gmail by default — see env.smtp).
 * When SMTP_USER/SMTP_PASS aren't configured, falls back to logging the
 * message to stdout so links are still visible during local development.
 */
import nodemailer, { Transporter } from "nodemailer";
import { logger } from "../utils/logger";
import { env } from "../config/env";
import {
  type Email,
  businessRejectedEmail,
  businessWelcomeEmail,
  emailAttachments,
  escapeHtml,
  newUserAlertEmail,
  passwordResetEmail,
  verificationEmail,
} from "./emailTemplates";

let transporter: Transporter | null = null;

if (env.smtp.user && env.smtp.pass) {
  transporter = nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.port === 465,
    auth: { user: env.smtp.user, pass: env.smtp.pass },
  });
} else {
  logger.warn("[mailer] SMTP_USER/SMTP_PASS not set — emails will be logged instead of sent");
}

async function send(to: string, subject: string, text: string, html: string): Promise<void> {
  if (!transporter) {
    console.log(`[mailer] ${subject} -> ${to}: ${text}`);
    return;
  }

  await transporter.sendMail({ from: env.smtp.from, to, subject, text, html, attachments: emailAttachments });
}

function deliver(to: string, email: Email, what: string): void {
  logger.info(`[mailer] ${what} email to ${to}`);
  send(to, email.subject, email.text, email.html).catch((err) =>
    logger.error(`[mailer] Failed to send ${what} email to ${to}`, err)
  );
}

export function sendVerificationEmail(to: string, verifyUrl: string): void {
  deliver(to, verificationEmail(verifyUrl), "Verification");
}

export function sendPasswordResetEmail(to: string, resetUrl: string): void {
  deliver(to, passwordResetEmail(resetUrl), "Password reset");
}

export function sendBusinessApprovalEmail(
  user: { email: string; firstName: string; lastName: string },
  approved: boolean
): void {
  deliver(
    user.email,
    approved ? businessWelcomeEmail(user) : businessRejectedEmail(user),
    approved ? "Business welcome" : "Business rejection"
  );
}

/** Tells the site owner about every new sign-up (businesses need their approval). */
export function sendNewUserAlert(user: Parameters<typeof newUserAlertEmail>[0]): void {
  const to = env.superAdmin.email ?? env.contactEmail;
  if (to) deliver(to, newUserAlertEmail(user), "New sign-up alert");
}

export function sendContactMessage(input: {
  name: string;
  email: string;
  phone?: string;
  topic: string;
  message: string;
}): void {
  const to = env.contactEmail;
  if (!to) {
    console.log(`[mailer] Contact message (no CONTACT_EMAIL/SMTP_USER set) from ${input.email}: ${input.message}`);
    return;
  }

  logger.info(`[mailer] Contact message from ${input.email} (${input.topic})`);

  const text = `From: ${input.name} <${input.email}>\nPhone: ${input.phone || "—"}\nTopic: ${input.topic}\n\n${input.message}`;
  const html = `<p><strong>From:</strong> ${escapeHtml(input.name)} &lt;${escapeHtml(input.email)}&gt;</p>
     <p><strong>Phone:</strong> ${escapeHtml(input.phone || "—")}</p>
     <p><strong>Topic:</strong> ${escapeHtml(input.topic)}</p>
     <p style="white-space:pre-wrap">${escapeHtml(input.message)}</p>`;

  if (!transporter) {
    console.log(`[mailer] Contact message -> ${to}: ${text}`);
    return;
  }

  transporter
    .sendMail({
      from: env.smtp.from,
      to,
      replyTo: input.email,
      subject: `[Guryo contact] ${input.topic} — ${input.name}`,
      text,
      html,
    })
    .catch((err) => logger.error(`[mailer] Failed to send contact message from ${input.email}`, err));
}
