import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import { db } from '../db.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function getEmailProviderConfig() {
  if (process.env.RESEND_API_KEY) {
    return {
      configured: true,
      provider: 'resend',
      from: process.env.RESEND_FROM || 'STUDYLF <onboarding@resend.dev>',
    };
  }
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    return {
      configured: true,
      provider: 'smtp',
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
    };
  }
  return {
    configured: false,
    provider: null,
    requiredEnv: ['RESEND_API_KEY (and RESEND_FROM)', 'or SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM'],
  };
}

async function logEmailAttempt({
  userId = null,
  recipientEmail,
  eventType = 'notification',
  subject,
  provider,
  status,
  providerMessageId = null,
  errorMessage = null,
}) {
  const id = `eml-${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  await db.prepare(`
    INSERT INTO email_logs (
      id, user_id, recipient_email, event_type, subject, provider, status,
      provider_message_id, error_message, attempt_count, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `).run(
    id,
    userId,
    recipientEmail || '',
    eventType,
    subject,
    provider || null,
    status,
    providerMessageId,
    errorMessage,
    now,
    now
  );
  return id;
}

export async function sendTransactionalEmail({
  userId = null,
  eventType = 'notification',
  to,
  subject,
  text,
  html,
  attachments = [],
}) {
  if (!to || typeof to !== 'string' || !EMAIL_RE.test(to.trim())) {
    const error = 'Invalid recipient email address.';
    const logId = await logEmailAttempt({
      userId,
      recipientEmail: String(to || ''),
      eventType,
      subject,
      provider: null,
      status: 'failed',
      errorMessage: error,
    });
    return { sent: false, status: 'failed', provider: null, logId, error };
  }

  const recipient = to.trim();
  const cfg = getEmailProviderConfig();

  if (!cfg.configured) {
    const error =
      'Email provider not configured. Set RESEND_API_KEY or SMTP_HOST/SMTP_USER/SMTP_PASS on the server.';
    const logId = await logEmailAttempt({
      userId,
      recipientEmail: recipient,
      eventType,
      subject,
      provider: null,
      status: 'not_configured',
      errorMessage: error,
    });
    return { sent: false, status: 'not_configured', provider: null, logId, error };
  }

  try {
    if (cfg.provider === 'resend') {
      const payload = {
        from: cfg.from,
        to: [recipient],
        subject,
        text,
        html: html || `<p>${text.replace(/\n/g, '<br/>')}</p>`,
      };
      if (attachments.length > 0) {
        payload.attachments = attachments.map((att) => ({
          filename: att.filename,
          content: Buffer.isBuffer(att.content)
            ? att.content.toString('base64')
            : Buffer.from(att.content).toString('base64'),
        }));
      }
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      }).finally(() => clearTimeout(timeout));

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const error = data.message || `Resend API error (${res.status})`;
        const logId = await logEmailAttempt({
          userId,
          recipientEmail: recipient,
          eventType,
          subject,
          provider: 'resend',
          status: 'failed',
          errorMessage: error,
        });
        return { sent: false, status: 'failed', provider: 'resend', logId, error };
      }

      const logId = await logEmailAttempt({
        userId,
        recipientEmail: recipient,
        eventType,
        subject,
        provider: 'resend',
        status: 'sent',
        providerMessageId: data.id || null,
      });
      return {
        sent: true,
        status: 'sent',
        provider: 'resend',
        messageId: data.id || null,
        logId,
      };
    }

    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
    });

    const info = await transporter.sendMail({
      from: cfg.from,
      to: recipient,
      subject,
      text,
      html: html || `<p>${text.replace(/\n/g, '<br/>')}</p>`,
      attachments,
    });

    const logId = await logEmailAttempt({
      userId,
      recipientEmail: recipient,
      eventType,
      subject,
      provider: 'smtp',
      status: 'sent',
      providerMessageId: info.messageId || null,
    });

    return {
      sent: true,
      status: 'sent',
      provider: 'smtp',
      messageId: info.messageId || null,
      logId,
    };
  } catch (err) {
    const error = err instanceof Error ? err.message : 'Email delivery failed';
    const logId = await logEmailAttempt({
      userId,
      recipientEmail: recipient,
      eventType,
      subject,
      provider: cfg.provider,
      status: 'failed',
      errorMessage: error,
    });
    return { sent: false, status: 'failed', provider: cfg.provider, logId, error };
  }
}

export async function createNotificationAndEmail({
  userId,
  recipientEmail,
  type,
  title,
  body,
  attachments = [],
}) {
  const emailResult = recipientEmail
    ? await sendTransactionalEmail({
        userId,
        eventType: type,
        to: recipientEmail,
        subject: `[STUDYLF] ${title}`,
        text: body,
        attachments,
      })
    : { sent: false, status: 'not_configured', error: 'No recipient email available' };

  const id = `ntf-${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  await db.prepare(`
    INSERT INTO notifications (id, user_id, type, title, body, email_status, email_detail, is_read, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
  `).run(
    id,
    userId,
    type,
    title,
    body,
    emailResult.status,
    emailResult.messageId || emailResult.error || null,
    now
  );

  return { notificationId: id, emailResult };
}
