export const DISPOSABLE_EMAIL_ERROR_MESSAGE =
  'Temporary or disposable email addresses are not allowed. Please use a permanent personal or business email.';

export const DISPOSABLE_EMAIL_DOMAINS = new Set<string>([
  'mailinator.com',
  'mailinator2.com',
  'tempmail.com',
  'tempmail.net',
  'temp-mail.org',
  'tmpmail.org',
  'tmpmail.net',
  '10minutemail.com',
  '10minutemail.net',
  '10minemail.com',
  'guerrillamail.com',
  'guerrillamailblock.com',
  'guerrillamail.info',
  'guerrillamail.biz',
  'guerrillamail.de',
  'guerrillamail.net',
  'guerrillamail.org',
  'sharklasers.com',
  'grr.la',
  'yopmail.com',
  'yopmail.fr',
  'yopmail.net',
  'throwawaymail.com',
  'trashmail.com',
  'trashmail.net',
  'trashmail.de',
  'trashmail.org',
  'trash-mail.com',
  'fakeinbox.com',
  'getnada.com',
  'nada.email',
  'dispostable.com',
  'maildrop.cc',
  'mintemail.com',
  'mohmal.com',
  'emailondeck.com',
  'burnermail.io',
  'mailnesia.com',
  'mytemp.email',
  'tempmailo.com',
  'tempinbox.com',
  'inboxkitten.com',
  'discard.email',
  '33mail.com',
  'spamgourmet.com',
  'getairmail.com',
  'tempail.com',
  'mailcatch.com',
  'wegwerfemail.de',
  'moakt.com',
  'anonbox.net',
  'dropmail.me',
  'harakirimail.com',
  'jetable.org',
  'mailnull.com',
  'spam4.me',
  'crazymailing.com',
]);

export function normalizeEmail(email: string | null | undefined): string {
  return (email ?? '').trim().toLowerCase();
}

export function isDisposableEmail(email: string | null | undefined): boolean {
  const cleaned = normalizeEmail(email);
  const atIndex = cleaned.lastIndexOf('@');
  if (atIndex === -1) return false;
  const domain = cleaned.slice(atIndex + 1).trim();
  if (!domain) return false;
  if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) return true;
  for (const blocked of DISPOSABLE_EMAIL_DOMAINS) {
    if (domain.endsWith(`.${blocked}`)) {
      return true;
    }
  }
  return false;
}

export function normalizeEmailForTrialCheck(email: string | null | undefined): string {
  const cleaned = normalizeEmail(email);
  if (!cleaned) return '';
  const atIndex = cleaned.lastIndexOf('@');
  if (atIndex <= 0) return cleaned;
  let localPart = cleaned.slice(0, atIndex);
  let domainPart = cleaned.slice(atIndex + 1).trim();
  if (domainPart === 'gmail.com' || domainPart === 'googlemail.com') {
    const plusIndex = localPart.indexOf('+');
    if (plusIndex !== -1) {
      localPart = localPart.slice(0, plusIndex);
    }
    localPart = localPart.replace(/\./g, '');
    domainPart = 'gmail.com';
  }
  return `${localPart}@${domainPart}`;
}

export function hashEmailClaimKey(email: string): string {
  const norm = normalizeEmailForTrialCheck(email);
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < norm.length; i += 1) {
    const ch = norm.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `em-${part1}-${part2}`;
}
