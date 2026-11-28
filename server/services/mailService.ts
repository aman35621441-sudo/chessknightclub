import nodemailer from 'nodemailer';
import { serverConfig } from '../config.ts';

export interface MailDispatchResult {
  sent: boolean;
  mailStatus: 'sent_zoho_smtp' | 'stored_smtp_unconfigured' | 'smtp_error';
  messageId?: string;
  errorMessage?: string;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function createZohoTransporter() {
  return nodemailer.createTransport({
    host: serverConfig.zohoSmtp.host,
    port: serverConfig.zohoSmtp.port,
    secure: serverConfig.zohoSmtp.port === 465,
    auth: {
      user: serverConfig.zohoSmtp.user,
      pass: serverConfig.zohoSmtp.pass,
    },
  });
}

export async function verifyZohoSmtpConnection(): Promise<{
  configured: boolean;
  verified: boolean;
  host: string;
  port: number;
  user: string;
  error?: string;
}> {
  if (!serverConfig.zohoSmtp.isConfigured) {
    return {
      configured: false,
      verified: false,
      host: serverConfig.zohoSmtp.host,
      port: serverConfig.zohoSmtp.port,
      user: serverConfig.zohoSmtp.user,
      error: 'ZOHO_SMTP_PASS is not set in .env yet.',
    };
  }

  try {
    const transporter = createZohoTransporter();
    await transporter.verify();
    return {
      configured: true,
      verified: true,
      host: serverConfig.zohoSmtp.host,
      port: serverConfig.zohoSmtp.port,
      user: serverConfig.zohoSmtp.user,
    };
  } catch (err) {
    return {
      configured: true,
      verified: false,
      host: serverConfig.zohoSmtp.host,
      port: serverConfig.zohoSmtp.port,
      user: serverConfig.zohoSmtp.user,
      error: err instanceof Error ? err.message : 'Zoho SMTP verification failed.',
    };
  }
}

export function formatInquiryEmail(params: {
  inquiryId: string;
  name: string;
  email: string;
  phone: string | null;
  organization: string | null;
  category: string;
  targetMailbox: string;
  message: string;
  createdAtIso: string;
}): { subject: string; text: string; html: string } {
  const subject = `[Chess Knight Club] ${params.category} — ${params.name}`;

  const text = [
    'New Contact Us Submission — Chess Knight Club',
    '================================================',
    `Inquiry ID   : ${params.inquiryId}`,
    `Submitted At : ${params.createdAtIso}`,
    `Category     : ${params.category}`,
    `Target Inbox : ${params.targetMailbox}`,
    `Name         : ${params.name}`,
    `Email        : ${params.email}`,
    `Phone        : ${params.phone ?? 'Not provided'}`,
    `Organization : ${params.organization ?? 'Not provided'}`,
    '',
    'Message:',
    params.message,
  ].join('\n');

  const safeMsgHtml = escapeHtml(params.message).replaceAll('\n', '<br />');

  const html = `
  <div style="font-family: Inter, Arial, sans-serif; background:#f4f4f6; padding:24px; color:#111214;">
    <div style="max-width:600px; margin:0 auto; background:#ffffff; border:1px solid #e2e3e6; border-radius:12px; overflow:hidden;">
      <div style="background:#111214; color:#ffffff; padding:20px 24px;">
        <p style="margin:0; font-size:11px; letter-spacing:2px; text-transform:uppercase; color:#e6c98e;">
          Chess Knight Club • Website Inquiry
        </p>
        <h2 style="margin:6px 0 0; font-size:20px;">${escapeHtml(params.category)}</h2>
      </div>
      <div style="padding:24px;">
        <table style="width:100%; border-collapse:collapse; font-size:13px;">
          <tr><td style="padding:6px 0; color:#6d7078; width:130px;">Inquiry ID</td><td style="padding:6px 0; font-family:monospace;">${escapeHtml(params.inquiryId)}</td></tr>
          <tr><td style="padding:6px 0; color:#6d7078;">From</td><td style="padding:6px 0;"><strong>${escapeHtml(params.name)}</strong> (${escapeHtml(params.email)})</td></tr>
          <tr><td style="padding:6px 0; color:#6d7078;">Phone</td><td style="padding:6px 0;">${escapeHtml(params.phone ?? 'Not provided')}</td></tr>
          <tr><td style="padding:6px 0; color:#6d7078;">Organization</td><td style="padding:6px 0;">${escapeHtml(params.organization ?? 'Not provided')}</td></tr>
          <tr><td style="padding:6px 0; color:#6d7078;">Routed To</td><td style="padding:6px 0;">${escapeHtml(params.targetMailbox)}</td></tr>
        </table>
        <div style="margin-top:18px; padding:16px; background:#faf7f1; border-left:3px solid #b9975b; border-radius:6px; font-size:14px; line-height:1.6;">
          ${safeMsgHtml}
        </div>
        <p style="margin-top:18px; font-size:12px; color:#6d7078;">
          Hit <strong>Reply</strong> in Zoho Mail to respond directly to ${escapeHtml(params.email)}.
        </p>
      </div>
    </div>
  </div>`;

  return { subject, text, html };
}

/**
 * Converts Contact Us inquiries into formatted emails and sends via Zoho Mail SMTP.
 * Always copies the Zoho Mail business inbox (`serverConfig.emails.business`) if an alternate mailbox is selected.
 */
export async function sendZohoMailNotification(params: {
  to: string;
  cc?: string;
  replyTo?: string;
  subject: string;
  text: string;
  html?: string;
}): Promise<MailDispatchResult> {
  if (!serverConfig.zohoSmtp.isConfigured) {
    return {
      sent: false,
      mailStatus: 'stored_smtp_unconfigured',
      errorMessage:
        'Zoho Mail SMTP credentials (ZOHO_SMTP_USER / ZOHO_SMTP_PASS) are not configured in .env yet.',
    };
  }

  try {
    const transporter = createZohoTransporter();
    const info = await transporter.sendMail({
      from: `"Chess Knight Club" <${serverConfig.zohoSmtp.user}>`,
      to: params.to,
      cc: params.cc && params.cc.toLowerCase() !== params.to.toLowerCase() ? params.cc : undefined,
      replyTo: params.replyTo,
      subject: params.subject,
      text: params.text,
      html: params.html,
    });

    return {
      sent: true,
      mailStatus: 'sent_zoho_smtp',
      messageId: info.messageId,
    };
  } catch (err) {
    return {
      sent: false,
      mailStatus: 'smtp_error',
      errorMessage: err instanceof Error ? err.message : 'SMTP delivery failed',
    };
  }
}
