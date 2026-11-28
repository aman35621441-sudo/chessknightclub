import crypto from 'node:crypto';
import { serverConfig } from '../config.ts';

export type PaymentGatewayId = 'razorpay' | 'cashfree' | 'phonepe' | 'payu';

export interface OrderCreationResult {
  orderId: string;
  gateway: PaymentGatewayId;
  amountInr: number;
  gatewayConfigured: boolean;
  mode: 'live_gateway_ready' | 'awaiting_gateway_credentials';
  message: string;
}

export function isGatewayConfigured(gateway: PaymentGatewayId): boolean {
  return serverConfig.gateways[gateway].isConfigured;
}

export function createPaymentOrderRecord(params: {
  gateway: PaymentGatewayId;
  registrationId: string;
  amountInr: number;
}): OrderCreationResult {
  const configured = isGatewayConfigured(params.gateway);
  const orderId = `ckc_${params.gateway}_${Date.now()}_${crypto
    .randomBytes(3)
    .toString('hex')}`;

  if (!configured) {
    return {
      orderId,
      gateway: params.gateway,
      amountInr: params.amountInr,
      gatewayConfigured: false,
      mode: 'awaiting_gateway_credentials',
      message: `${params.gateway.toUpperCase()} merchant keys are not configured in .env yet. Registration is stored as pending_payment without charging any fee.`,
    };
  }

  return {
    orderId,
    gateway: params.gateway,
    amountInr: params.amountInr,
    gatewayConfigured: true,
    mode: 'live_gateway_ready',
    message: `Server order ${orderId} prepared for ${params.gateway.toUpperCase()} server-verified checkout.`,
  };
}

/**
 * Cryptographic server-side payment signature verification.
 * Refuses verification if the corresponding gateway secret is not configured.
 */
export function verifyGatewaySignature(params: {
  gateway: PaymentGatewayId;
  orderId: string;
  paymentId: string;
  signature: string;
}): { verified: boolean; reason: string } {
  if (!isGatewayConfigured(params.gateway)) {
    return {
      verified: false,
      reason: `Cannot verify ${params.gateway.toUpperCase()} payment: gateway secret is not configured in .env.`,
    };
  }

  if (params.gateway === 'razorpay') {
    const expected = crypto
      .createHmac('sha256', serverConfig.gateways.razorpay.keySecret)
      .update(`${params.orderId}|${params.paymentId}`)
      .digest('hex');

    const a = Buffer.from(params.signature.trim());
    const b = Buffer.from(expected);
    const valid = a.length === b.length && crypto.timingSafeEqual(a, b);
    return valid
      ? { verified: true, reason: 'Razorpay HMAC-SHA256 signature verified.' }
      : { verified: false, reason: 'Invalid Razorpay signature.' };
  }

  if (params.gateway === 'cashfree') {
    const expected = crypto
      .createHmac('sha256', serverConfig.gateways.cashfree.clientSecret)
      .update(`${params.orderId}|${params.paymentId}`)
      .digest('base64');

    const a = Buffer.from(params.signature.trim());
    const b = Buffer.from(expected);
    const valid = a.length === b.length && crypto.timingSafeEqual(a, b);
    return valid
      ? { verified: true, reason: 'Cashfree signature verified.' }
      : { verified: false, reason: 'Invalid Cashfree signature.' };
  }

  if (params.gateway === 'phonepe') {
    const expected = crypto
      .createHash('sha256')
      .update(`${params.orderId}|${params.paymentId}${serverConfig.gateways.phonepe.saltKey}`)
      .digest('hex');

    const a = Buffer.from(params.signature.trim());
    const b = Buffer.from(expected);
    const valid = a.length === b.length && crypto.timingSafeEqual(a, b);
    return valid
      ? { verified: true, reason: 'PhonePe checksum verified.' }
      : { verified: false, reason: 'Invalid PhonePe checksum.' };
  }

  // PayU
  const expected = crypto
    .createHash('sha512')
    .update(
      `${serverConfig.gateways.payu.merchantSalt}|${params.paymentId}|${params.orderId}|${serverConfig.gateways.payu.merchantKey}`
    )
    .digest('hex');

  const a = Buffer.from(params.signature.trim());
  const b = Buffer.from(expected);
  const valid = a.length === b.length && crypto.timingSafeEqual(a, b);
  return valid
    ? { verified: true, reason: 'PayU SHA-512 hash verified.' }
    : { verified: false, reason: 'Invalid PayU hash.' };
}
