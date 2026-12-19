import emailjs from '@emailjs/browser';
import type { AirtmPaymentRequest, GatewayPaymentMethod } from '../types/domain';

const DEFAULT_EMAILJS_SERVICE_ID = 'service_o7n1ko5';
const DEFAULT_EMAILJS_TEMPLATE_ID = 'Template_q28mp0n';
const DEFAULT_EMAILJS_PUBLIC_KEY = 'XR4XGgKXtoHTdA7qY';

function getEmailJsConfig() {
  const serviceId =
    (import.meta.env.VITE_EMAILJS_SERVICE_ID as string | undefined)?.trim() ||
    DEFAULT_EMAILJS_SERVICE_ID;
  const templateId =
    (import.meta.env.VITE_EMAILJS_TEMPLATE_ID as string | undefined)?.trim() ||
    DEFAULT_EMAILJS_TEMPLATE_ID;
  const publicKey =
    (import.meta.env.VITE_EMAILJS_PUBLIC_KEY as string | undefined)?.trim() ||
    DEFAULT_EMAILJS_PUBLIC_KEY;

  return { serviceId, templateId, publicKey };
}

function formatPaymentMethodLabel(method?: GatewayPaymentMethod): string {
  if (method === 'BKASH') return 'bKash';
  if (method === 'NAGAD') return 'Nagad';
  return 'AirTM';
}

function sanitizeSafeWebsiteUrl(raw?: string): string {
  if (!raw) return 'Not provided';
  const trimmed = raw.trim();
  if (!trimmed) return 'Not provided';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return 'Not provided';
  } catch {
    return 'Not provided';
  }
}

export interface EmailJsNotifyResult {
  ok: boolean;
  status?: number;
  message?: string;
}

export async function sendCheckoutEmailJsNotification(
  payment: AirtmPaymentRequest,
): Promise<EmailJsNotifyResult> {
  const { serviceId, templateId, publicKey } = getEmailJsConfig();

  const templateParams = {
    client_name: (payment.userName || payment.userEmail || 'Client').trim(),
    client_email: (payment.userEmail || '').trim(),
    product_name: (payment.productName || '').trim(),
    payment_method: formatPaymentMethodLabel(payment.paymentMethod),
    sender_number: (
      payment.senderAccount ||
      payment.clientAirtmEmail ||
      payment.userEmail ||
      'Not provided'
    ).trim(),
    trx_id: (payment.transactionId || '').trim(),
    website_url: sanitizeSafeWebsiteUrl(payment.websiteUrl),
  };

  try {
    const response = await emailjs.send(serviceId, templateId, templateParams, {
      publicKey,
    });
    return {
      ok: response.status >= 200 && response.status < 300,
      status: response.status,
      message: response.text,
    };
  } catch (err) {
    // Non-blocking notification: never disrupt the client's saved checkout submission
    const message =
      err instanceof Error
        ? err.message
        : typeof err === 'object' && err !== null && 'text' in err
          ? String((err as { text?: unknown }).text ?? 'EmailJS request failed.')
          : 'Unable to send EmailJS notification.';
    return {
      ok: false,
      message,
    };
  }
}
