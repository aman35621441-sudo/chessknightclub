import crypto from 'node:crypto';
import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config();

const rawPort = Number(process.env.PORT ?? 4000);
const ephemeralDevSecret = crypto.randomBytes(32).toString('hex');

export const serverConfig = {
  port: Number.isFinite(rawPort) && rawPort > 0 ? rawPort : 4000,
  nodeEnv: process.env.NODE_ENV ?? 'development',
  dbPath: path.resolve(process.cwd(), process.env.CKC_DB_PATH ?? './data/ckc.sqlite'),
  jwtSecret: process.env.CKC_JWT_SECRET?.trim() || ephemeralDevSecret,
  hasExplicitJwtSecret: Boolean(process.env.CKC_JWT_SECRET?.trim()),
  supabase: {
    url: process.env.SUPABASE_URL?.trim() || '',
    anonKey: process.env.SUPABASE_ANON_KEY?.trim() || '',
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '',
    get isConfigured(): boolean {
      return Boolean(this.url && this.serviceRoleKey);
    },
  },
  emails: {
    business: process.env.CKC_BUSINESS_EMAIL?.trim() || 'business@chessknightclub.in',
    support: process.env.CKC_SUPPORT_EMAIL?.trim() || 'chessknightc@gmail.com',
  },
  zohoSmtp: {
    host: process.env.ZOHO_SMTP_HOST?.trim() || 'smtp.zoho.in',
    port: Number(process.env.ZOHO_SMTP_PORT ?? 465),
    user: process.env.ZOHO_SMTP_USER?.trim() || '',
    pass: process.env.ZOHO_SMTP_PASS?.trim() || '',
    get isConfigured(): boolean {
      return Boolean(this.user && this.pass);
    },
  },
  gateways: {
    razorpay: {
      keyId: process.env.RAZORPAY_KEY_ID?.trim() || '',
      keySecret: process.env.RAZORPAY_KEY_SECRET?.trim() || '',
      get isConfigured(): boolean {
        return Boolean(this.keyId && this.keySecret);
      },
    },
    cashfree: {
      clientId: process.env.CASHFREE_CLIENT_ID?.trim() || '',
      clientSecret: process.env.CASHFREE_CLIENT_SECRET?.trim() || '',
      get isConfigured(): boolean {
        return Boolean(this.clientId && this.clientSecret);
      },
    },
    phonepe: {
      merchantId: process.env.PHONEPE_MERCHANT_ID?.trim() || '',
      saltKey: process.env.PHONEPE_SALT_KEY?.trim() || '',
      get isConfigured(): boolean {
        return Boolean(this.merchantId && this.saltKey);
      },
    },
    payu: {
      merchantKey: process.env.PAYU_MERCHANT_KEY?.trim() || '',
      merchantSalt: process.env.PAYU_MERCHANT_SALT?.trim() || '',
      get isConfigured(): boolean {
        return Boolean(this.merchantKey && this.merchantSalt);
      },
    },
  },
};
