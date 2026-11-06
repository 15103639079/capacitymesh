export function allowedEmail(email, env = {}) {
  if (env.BETA_MODE !== 'closed') return true;
  return String(env.BETA_EMAILS || '').split(',').some(value => value.trim().toLowerCase() === String(email).trim().toLowerCase());
}
export function normalizePhone(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  const phone = raw.replace(/[\s().-]/g, '').replace(/^00/, '+');
  if (!/^\+[1-9]\d{6,14}$/.test(phone)) throw new Error('INVALID_PHONE');
  return phone;
}
