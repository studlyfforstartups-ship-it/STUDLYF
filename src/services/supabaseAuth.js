import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import { isValidEmail, normalizeEmail } from './api';

const PUBLIC_ROLES = new Set(['founder', 'investor', 'mentor', 'expert', 'institution']);

function sanitizePublicRole(role) {
  const clean = typeof role === 'string' ? role.trim().toLowerCase() : '';
  return PUBLIC_ROLES.has(clean) ? clean : 'founder';
}

function mapSupabaseAuthError(err, fallback) {
  const msg = err?.message || '';
  const lower = msg.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'Incorrect email or password.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Email confirmation is currently required by Supabase Auth. Please disable "Confirm email" in Supabase Dashboard → Authentication → Providers → Email.';
  }
  if (lower.includes('user already registered') || lower.includes('already been registered')) {
    return 'An account with this email already exists. Please log in instead.';
  }
  if (lower.includes('password should be at least')) {
    return 'Password must be at least 6 characters long.';
  }
  if (lower.includes('failed to fetch') || lower.includes('network')) {
    return 'Network error: unable to reach authentication service. Please check your internet connection.';
  }
  return msg || fallback;
}

export async function fetchUserProfile(authUser, fallbackRole = 'founder', fallbackName = '') {
  if (!supabase || !authUser) return null;

  const { data: existing, error } = await supabase
    .from('profiles')
    .select('id, email, full_name, role, created_at')
    .eq('id', authUser.id)
    .maybeSingle();

  if (existing && !error) {
    return existing;
  }

  const safeRole = sanitizePublicRole(fallbackRole || authUser.user_metadata?.role);
  const fullName =
    fallbackName ||
    authUser.user_metadata?.full_name ||
    authUser.email?.split('@')[0] ||
    'StudLyf Member';

  const { data: inserted } = await supabase
    .from('profiles')
    .upsert(
      {
        id: authUser.id,
        email: normalizeEmail(authUser.email),
        full_name: fullName,
        role: safeRole,
      },
      { onConflict: 'id' }
    )
    .select('id, email, full_name, role, created_at')
    .maybeSingle();

  return (
    inserted || {
      id: authUser.id,
      email: normalizeEmail(authUser.email),
      full_name: fullName,
      role: safeRole,
      created_at: authUser.created_at || new Date().toISOString(),
    }
  );
}

export async function signInWithEmailPassword({ email, password }) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Supabase authentication is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.'
    );
  }
  const normalizedEmail = normalizeEmail(email);
  if (!isValidEmail(normalizedEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  if (!password) {
    throw new Error('Please enter your password.');
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: normalizedEmail,
    password,
  });

  if (error) {
    throw new Error(mapSupabaseAuthError(error, 'Incorrect email or password.'));
  }

  const profile = await fetchUserProfile(data.user);
  return { user: profile, session: data.session };
}

export async function signUpWithEmailPassword({ email, password, fullName, role }) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Supabase authentication is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.'
    );
  }
  const normalizedEmail = normalizeEmail(email);
  if (!isValidEmail(normalizedEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  if (!password || password.length < 6) {
    throw new Error('Password must be at least 6 characters long.');
  }

  const safeRole = sanitizePublicRole(role);
  const cleanName = (fullName || '').trim() || normalizedEmail.split('@')[0];

  const { data, error } = await supabase.auth.signUp({
    email: normalizedEmail,
    password,
    options: {
      data: {
        full_name: cleanName,
        role: safeRole,
      },
      emailRedirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
    },
  });

  if (error) {
    throw new Error(mapSupabaseAuthError(error, 'Registration failed. Please try again.'));
  }

  // When email confirmation is disabled in Supabase, session is returned immediately
  if (!data.session) {
    throw new Error(
      'Account created, but email confirmation is still enabled in Supabase Auth. Disable "Confirm email" in Supabase Dashboard → Authentication → Providers → Email for instant access.'
    );
  }

  const profile = await fetchUserProfile(data.user, safeRole, cleanName);
  return {
    user: profile,
    session: data.session,
  };
}

export async function sendPasswordResetEmail(email) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase authentication is not configured.');
  }
  const normalizedEmail = normalizeEmail(email);
  if (!isValidEmail(normalizedEmail)) {
    throw new Error('Please enter a valid email address.');
  }

  const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
    redirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
  });

  if (error) {
    throw new Error(mapSupabaseAuthError(error, 'Unable to send password reset email.'));
  }
}

export async function updateSupabasePassword(newPassword) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase authentication is not configured.');
  }
  if (!newPassword || newPassword.length < 6) {
    throw new Error('New password must be at least 6 characters long.');
  }
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) {
    throw new Error(mapSupabaseAuthError(error, 'Unable to update password.'));
  }
}

export async function signOutSupabase() {
  if (!supabase) return;
  await supabase.auth.signOut();
}
