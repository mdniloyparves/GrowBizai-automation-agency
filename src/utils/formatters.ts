import type { GatewayPaymentMethod } from '../types/domain';

export function formatUsd(amount: number, options?: { exact?: boolean }): string {
  const numeric = Number(amount || 0);
  if (options?.exact) {
    return `$${numeric.toLocaleString('en-US', {
      minimumFractionDigits: numeric % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    })}`;
  }
  return `$${Math.round(numeric).toLocaleString('en-US')}`;
}

export function normalizeGateway(method?: string | null): GatewayPaymentMethod {
  if (method === 'BKASH') return 'BKASH';
  if (method === 'NAGAD') return 'NAGAD';
  return 'AIRTM';
}

export function getGatewayLabel(method?: string | null): string {
  const gw = normalizeGateway(method);
  if (gw === 'BKASH') return 'bKash';
  if (gw === 'NAGAD') return 'Nagad';
  return 'AirTM';
}

export function sanitizeHttpUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
