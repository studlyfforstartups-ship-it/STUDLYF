/** Persistence helpers for onboarding progress (survives refresh and tab close). */

const PREFIX = 'studylf_onboarding_';

export function getOnboardingValue(key, fallback = '') {
  const storageKey = `${PREFIX}${key}`;
  try {
    const value = localStorage.getItem(storageKey) || sessionStorage.getItem(storageKey);
    return value === null ? fallback : value;
  } catch {
    return fallback;
  }
}

export function setOnboardingValue(key, value) {
  const storageKey = `${PREFIX}${key}`;
  try {
    localStorage.setItem(storageKey, String(value));
    sessionStorage.setItem(storageKey, String(value));
  } catch {
    /* storage unavailable */
  }
}

export function clearOnboardingState() {
  ['intent', 'role', 'persona', 'profile'].forEach((key) => {
    const storageKey = `${PREFIX}${key}`;
    try {
      localStorage.removeItem(storageKey);
      sessionStorage.removeItem(storageKey);
    } catch {
      /* storage unavailable */
    }
  });
}
