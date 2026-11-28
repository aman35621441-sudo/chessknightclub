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

export function formatCampaignEmail(params: {
  templateKey: string;
  subject: string;
  bodyText: string;
  playerName: string;
  ckcPlayerId?: string;
}): { subject: string; text: string; html: string } {
  const senderAddress = serverConfig.emails.business;
  const paragraphs = params.bodyText
    .split(/\r?\n\r?\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map(
      (block) =>
        `<p style="margin:0 0 14px; font-size:14px; line-height:1.65; color:#18181b;">${escapeHtml(
          block
        ).replaceAll('\n', '<br />')}</p>`
    )
    .join('');

  const html = `
  <div style="font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background:#09090b; padding:32px 16px; color:#111214;">
    <div style="max-width:620px; margin:0 auto; background:#ffffff; border:1px solid #d4d4d8; border-radius:16px; overflow:hidden; box-shadow:0 18px 50px rgba(0,0,0,0.35);">
      <div style="background:#000000; color:#ffffff; padding:24px 28px; border-bottom:1px solid #27272a;">
        <p style="margin:0; font-size:10px; font-family:monospace; letter-spacing:2.4px; text-transform:uppercase; color:#a1a1aa;">
          Chess Knight Club &bull; Official Communication
        </p>
        <h1 style="margin:8px 0 0; font-size:20px; font-weight:700; line-height:1.3; color:#ffffff;">
          ${escapeHtml(params.subject)}
        </h1>
      </div>

      <div style="padding:26px 28px;">
        <div style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:8px; margin-bottom:18px; padding-bottom:14px; border-bottom:1px solid #e4e4e7; font-size:12px; color:#52525b;">
          <span>Recipient: <strong style="color:#09090b;">${escapeHtml(params.playerName)}</strong></span>
          ${
            params.ckcPlayerId
              ? `<span style="font-family:monospace; background:#f4f4f5; border:1px solid #d4d4d8; padding:2px 8px; border-radius:999px; color:#09090b;">ID: ${escapeHtml(params.ckcPlayerId)}</span>`
              : ''
          }
        </div>

        ${paragraphs}

        <div style="margin-top:24px; padding:14px 16px; background:#f4f4f5; border-left:3px solid #09090b; border-radius:8px; font-size:12px; color:#3f3f46; line-height:1.5;">
          <strong>Official Chess Knight Club Desk</strong><br />
          Sent via <strong>${escapeHtml(senderAddress)}</strong> &bull;
          <a href="https://chessknightclub.in" style="color:#09090b; text-decoration:underline;">chessknightclub.in</a><br />
          Reply directly to this email if you need assistance.
        </div>
      </div>

      <div style="background:#fafafa; border-top:1px solid #e4e4e7; padding:14px 28px; font-size:11px; color:#71717a; display:flex; justify-content:space-between;">
        <span>Chess Knight Club (CKC)</span>
        <span style="font-family:monospace;">${escapeHtml(params.templateKey.toUpperCase())}</span>
      </div>
    </div>
  </div>`;

  const text = `${params.bodyText}\n\n--\nChess Knight Club (https://chessknightclub.in)\nOfficial Desk: ${senderAddress}`;
  return { subject: params.subject, text, html };
}

export function formatOtpVerificationEmail(params: {
  purpose: 'register_verify' | 'password_reset';
  code: string;
  email: string;
}): { subject: string; text: string; html: string } {
  const isReset = params.purpose === 'password_reset';
  const senderAddress = serverConfig.emails.business;
  const title = isReset
    ? 'Password Reset Verification Code'
    : 'Verify Your Email — Chess Knight Club Registration';
  const subject = isReset
    ? `[Chess Knight Club] Password Reset OTP: ${params.code}`
    : `[Chess Knight Club] Email Verification OTP: ${params.code}`;

  const intro = isReset
    ? 'We received a request to reset the password for your Chess Knight Club account. Enter the 6-digit code below to verify your identity and set a new password.'
    : 'Complete your Chess Knight Club registration by entering the 6-digit email verification code below before submitting your form.';

  const html = `
  <div style="font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background:#09090b; padding:32px 16px; color:#111214;">
    <div style="max-width:560px; margin:0 auto; background:#ffffff; border:1px solid #d4d4d8; border-radius:16px; overflow:hidden; box-shadow:0 18px 50px rgba(0,0,0,0.35);">
      <div style="background:#000000; color:#ffffff; padding:24px 28px; border-bottom:1px solid #27272a;">
        <p style="margin:0; font-size:10px; font-family:monospace; letter-spacing:2.4px; text-transform:uppercase; color:#a1a1aa;">
          Chess Knight Club &bull; Security Verification
        </p>
        <h1 style="margin:8px 0 0; font-size:20px; font-weight:700; color:#ffffff;">
          ${escapeHtml(title)}
        </h1>
      </div>

      <div style="padding:28px; text-align:center;">
        <p style="margin:0 0 18px; font-size:14px; line-height:1.65; color:#27272a; text-align:left;">
          ${escapeHtml(intro)}
        </p>

        <div style="margin:22px auto; display:inline-block; background:#09090b; color:#ffffff; border-radius:14px; padding:16px 34px; font-family:monospace; font-size:32px; font-weight:800; letter-spacing:8px;">
          ${escapeHtml(params.code)}
        </div>

        <p style="margin:14px 0 0; font-size:12px; color:#52525b;">
          This OTP expires in <strong>10 minutes</strong>. You may request a new code after 2 minutes if needed.
        </p>

        <div style="margin-top:22px; padding:14px 16px; background:#f4f4f5; border-left:3px solid #09090b; border-radius:8px; font-size:12px; color:#3f3f46; text-align:left;">
          Sent to <strong>${escapeHtml(params.email)}</strong> from <strong>${escapeHtml(senderAddress)}</strong>.<br />
          If you did not request this verification, you can safely ignore this email.
        </div>
      </div>
    </div>
  </div>`;

  const text = `${title}\n\n${intro}\n\nYour 6-digit OTP code: ${params.code}\nValid for 10 minutes.\n\nChess Knight Club (${senderAddress})`;
  return { subject, text, html };
}

export function formatWelcomePlayerEmail(params: {
  playerName: string;
  ckcPlayerId: string;
  email: string;
  registeredByAdmin?: boolean;
}): { subject: string; text: string; html: string } {
  const senderAddress = serverConfig.emails.business;
  const subject = `Welcome to Chess Knight Club — Your CKC Player ID: ${params.ckcPlayerId}`;
  const headline = params.registeredByAdmin
    ? 'Your Chess Knight Club Player Profile Has Been Created'
    : 'Welcome to Chess Knight Club!';

  const html = `
  <div style="font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background:#09090b; padding:32px 16px; color:#111214;">
    <div style="max-width:600px; margin:0 auto; background:#ffffff; border:1px solid #d4d4d8; border-radius:16px; overflow:hidden; box-shadow:0 18px 50px rgba(0,0,0,0.35);">
      <div style="background:#000000; color:#ffffff; padding:26px 28px; border-bottom:1px solid #27272a;">
        <p style="margin:0; font-size:10px; font-family:monospace; letter-spacing:2.4px; text-transform:uppercase; color:#a1a1aa;">
          Chess Knight Club &bull; Official Membership &amp; Player ID
        </p>
        <h1 style="margin:8px 0 0; font-size:21px; font-weight:700; color:#ffffff;">
          ${escapeHtml(headline)}
        </h1>
      </div>

      <div style="padding:28px;">
        <p style="margin:0 0 14px; font-size:14px; line-height:1.65; color:#18181b;">
          Dear <strong>${escapeHtml(params.playerName)}</strong>,
        </p>
        <p style="margin:0 0 18px; font-size:14px; line-height:1.65; color:#27272a;">
          ${
            params.registeredByAdmin
              ? 'An administrator at Chess Knight Club has registered your official player profile on chessknightclub.in. Keep your permanent CKC Player ID below safe for all upcoming tournaments and academy sessions.'
              : 'Thank you for registering with Chess Knight Club! Your permanent backend-issued CKC Player ID is now active and ready for tournament entries, standings, and CKC Academy programs.'
          }
        </p>

        <div style="margin:20px 0; padding:18px 22px; background:#09090b; color:#ffffff; border-radius:14px; text-align:center;">
          <p style="margin:0; font-size:10px; font-family:monospace; letter-spacing:2px; text-transform:uppercase; color:#a1a1aa;">
            Permanent CKC Player ID
          </p>
          <p style="margin:8px 0 0; font-size:26px; font-family:monospace; font-weight:800; letter-spacing:2px; color:#ffffff;">
            ${escapeHtml(params.ckcPlayerId)}
          </p>
        </div>

        <div style="margin-top:20px; padding:14px 16px; background:#f4f4f5; border-left:3px solid #09090b; border-radius:8px; font-size:12px; color:#3f3f46; line-height:1.6;">
          <strong>Registered Email:</strong> ${escapeHtml(params.email)}<br />
          <strong>Official Website:</strong> <a href="https://chessknightclub.in" style="color:#09090b;">https://chessknightclub.in</a><br />
          <strong>Support Desk:</strong> ${escapeHtml(senderAddress)}
        </div>
      </div>
    </div>
  </div>`;

  const text = `Dear ${params.playerName},\n\n${headline}\nYour Permanent CKC Player ID: ${params.ckcPlayerId}\nRegistered Email: ${params.email}\n\nKeep this ID safe for tournaments and academy programs at https://chessknightclub.in.\n\nWarm regards,\nChess Knight Club (${senderAddress})`;
  return { subject, text, html };
}

export function formatManualRegistrationEmail(params: {
  playerName: string;
  ckcPlayerId: string | null;
  categoryName: string;
  tournamentTitle: string;
  entryFeeInr: number;
  paymentStatus: string;
  orderId: string;
}): { subject: string; text: string; html: string } {
  const senderAddress = serverConfig.emails.business;
  const subject = `[Chess Knight Club] Tournament Registration — ${params.tournamentTitle} (${params.categoryName})`;

  const html = `
  <div style="font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background:#09090b; padding:32px 16px; color:#111214;">
    <div style="max-width:600px; margin:0 auto; background:#ffffff; border:1px solid #d4d4d8; border-radius:16px; overflow:hidden;">
      <div style="background:#000000; color:#ffffff; padding:24px 28px; border-bottom:1px solid #27272a;">
        <p style="margin:0; font-size:10px; font-family:monospace; letter-spacing:2.4px; text-transform:uppercase; color:#a1a1aa;">
          Chess Knight Club &bull; Official Tournament Entry
        </p>
        <h1 style="margin:8px 0 0; font-size:20px; font-weight:700; color:#ffffff;">
          ${escapeHtml(params.tournamentTitle)}
        </h1>
      </div>

      <div style="padding:26px 28px; font-size:14px; color:#18181b; line-height:1.6;">
        <p style="margin:0 0 14px;">Dear <strong>${escapeHtml(params.playerName)}</strong>,</p>
        <p style="margin:0 0 16px; color:#27272a;">
          Your tournament entry has been recorded by the Chess Knight Club administration team.
        </p>
        <table style="width:100%; border-collapse:collapse; font-size:13px; margin:14px 0;">
          <tr><td style="padding:8px 0; color:#52525b; border-bottom:1px solid #e4e4e7;">CKC Player ID</td><td style="padding:8px 0; font-family:monospace; font-weight:700; border-bottom:1px solid #e4e4e7;">${escapeHtml(params.ckcPlayerId || 'Pending Assignment')}</td></tr>
          <tr><td style="padding:8px 0; color:#52525b; border-bottom:1px solid #e4e4e7;">Category</td><td style="padding:8px 0; font-weight:600; border-bottom:1px solid #e4e4e7;">${escapeHtml(params.categoryName)}</td></tr>
          <tr><td style="padding:8px 0; color:#52525b; border-bottom:1px solid #e4e4e7;">Entry Fee</td><td style="padding:8px 0; font-weight:600; border-bottom:1px solid #e4e4e7;">₹${params.entryFeeInr.toLocaleString('en-IN')}</td></tr>
          <tr><td style="padding:8px 0; color:#52525b; border-bottom:1px solid #e4e4e7;">Order Reference</td><td style="padding:8px 0; font-family:monospace; border-bottom:1px solid #e4e4e7;">${escapeHtml(params.orderId)}</td></tr>
          <tr><td style="padding:8px 0; color:#52525b;">Payment Status</td><td style="padding:8px 0; font-family:monospace; text-transform:uppercase;">${escapeHtml(params.paymentStatus)}</td></tr>
        </table>
        <p style="margin:18px 0 0; font-size:12px; color:#52525b;">
          Questions? Reply to <strong>${escapeHtml(senderAddress)}</strong>.
        </p>
      </div>
    </div>
  </div>`;

  const text = `Dear ${params.playerName},\n\nYour tournament entry for ${params.tournamentTitle} (${params.categoryName}) has been recorded.\nCKC Player ID: ${params.ckcPlayerId || 'Pending'}\nFee: ₹${params.entryFeeInr}\nStatus: ${params.paymentStatus}\nOrder Ref: ${params.orderId}\n\nChess Knight Club (${senderAddress})`;
  return { subject, text, html };
}

/**
 * Converts Contact Us inquiries and Email Center campaigns into formatted emails via Zoho Mail SMTP.
 * Sends from `"Chess Knight Club" <business@chessknightclub.in>` cleanly.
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
    const senderEmail = serverConfig.zohoSmtp.user || serverConfig.emails.business;
    const info = await transporter.sendMail({
      from: `"Chess Knight Club" <${senderEmail}>`,
      to: params.to,
      cc: params.cc && params.cc.toLowerCase() !== params.to.toLowerCase() ? params.cc : undefined,
      replyTo: params.replyTo ?? serverConfig.emails.business,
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
