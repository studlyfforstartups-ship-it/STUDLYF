/**
 * Server-only Admin Portal credential configuration.
 *
 * This module is imported exclusively by backend seed/authentication code and
 * is never imported by the Vite frontend or exposed in any API response.
 * The database stores only a bcrypt hash of the configured password.
 */
export const ADMIN_USERNAME = 'studlyf-app';
export const ADMIN_PASSWORD = 'studlyf-2026';
