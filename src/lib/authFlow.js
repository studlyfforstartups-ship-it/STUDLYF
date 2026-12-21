/**
 * Shared auth-flow utilities used by Login, Signup and OTP verification pages.
 * Plain functions only — no React.
 */

export const EMPTY_OTP = ['', '', '', '', '', ''];

const OTP_FLOW_KEY = 'studylf_otp_flow';
const VALID_ROLES = ['admin', 'investor', 'institution', 'founder', 'mentor', 'expert'];

export function destinationAfterAuth(user, needsOnboarding, next) {
  if (next && next.startsWith('/') && !next.startsWith('//')) return next;
  if (needsOnboarding || !user?.role || !VALID_ROLES.includes(user.role)) return '/onboarding';

  switch (user.role) {
    case 'admin':
      return '/workspace/admin';
    case 'investor':
      return '/workspace/investor';
    case 'institution':
      return '/workspace/institution';
    case 'mentor':
    case 'expert':
      return '/workspace/mentor';
    default:
      return '/workspace/founder';
  }
}

export function resendSeconds(resendAvailableAt) {
  if (!resendAvailableAt) return 60;
  const target = Date.parse(resendAvailableAt);
  if (!Number.isFinite(target)) return 60;
  return Math.max(0, Math.ceil((target - Date.now()) / 1000));
}

export function saveOtpFlow({ mode, email, resendAvailableAt, next }) {
  try {
    sessionStorage.setItem(
      OTP_FLOW_KEY,
      JSON.stringify({ mode, email, resendAvailableAt, next, savedAt: Date.now() })
    );
  } catch {
    /* storage unavailable */
  }
}

export function readOtpFlow() {
  try {
    const raw = sessionStorage.getItem(OTP_FLOW_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function clearOtpFlow() {
  try {
    sessionStorage.removeItem(OTP_FLOW_KEY);
  } catch {
    /* storage unavailable */
  }
}

export function describeAuthError(err) {
  const code = err?.code || err?.payload?.code;
  const status = err?.status;
  if (code === 'NETWORK_ERROR' || status === 0) {
    return 'Unable to reach the verification server. Check your connection and try again.';
  }
  if (code === 'INVALID_CODE') {
    return 'That code is invalid or has expired. Please check it or request a new one.';
  }
  if (code === 'INVALID_CREDENTIALS' || status === 401) {
    return 'Incorrect email or password. Please try again.';
  }
  if (code === 'OTP_RESEND_COOLDOWN') {
    return 'Please wait before requesting another code.';
  }
  if (code === 'RATE_LIMITED' || status === 429) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  if (code === 'EMAIL_NOT_CONFIGURED' || code === 'GOOGLE_NOT_CONFIGURED') {
    return 'This sign-in method is not configured on the server. Please try the other option.';
  }
  if (code === 'BACKEND_UNAVAILABLE' || status === 503) {
    return 'The service is temporarily unavailable. Please try again in a moment.';
  }
  return err?.message || 'Something went wrong. Please try again.';
}
