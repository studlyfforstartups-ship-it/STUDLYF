const SESSION_KEY = 'studylf_open_session';

export function getLocalSession() {
  try {
    const raw =
      localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY) || '';
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function setLocalSession(user, remember = true) {
  try {
    if (!user) {
      localStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(SESSION_KEY);
      return;
    }
    // Never store passwords — only safe display/session metadata
    const safeUser = {
      id: user.id,
      full_name: user.full_name,
      email: user.email,
      role: user.role,
      created_at: user.created_at,
    };
    const serialized = JSON.stringify(safeUser);
    if (remember) {
      localStorage.setItem(SESSION_KEY, serialized);
      sessionStorage.removeItem(SESSION_KEY);
    } else {
      sessionStorage.setItem(SESSION_KEY, serialized);
      localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // Ignore storage failures
  }
}

export function clearLocalSession() {
  setLocalSession(null);
}

export function createOpenSession({ identifier = '', fullName = '', role = 'founder' } = {}) {
  const cleanIdentifier = typeof identifier === 'string' ? identifier.trim() : '';
  const displayEmail = cleanIdentifier || 'member@studylf.in';
  const inferredName =
    (typeof fullName === 'string' && fullName.trim()) ||
    (cleanIdentifier.includes('@') ? cleanIdentifier.split('@')[0] : cleanIdentifier) ||
    'StudLyf Member';

  return {
    id: `local-${Date.now()}`,
    full_name: inferredName,
    email: displayEmail,
    role: role || 'founder',
    created_at: new Date().toISOString(),
  };
}
