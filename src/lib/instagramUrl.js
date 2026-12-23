/**
 * Shared URL helpers for Founder Stories media.
 *
 * Instagram Reels remain external Instagram content: we only validate and
 * normalize the official instagram.com link and derive Instagram's supported
 * iframe embed URL. We never fetch, scrape, proxy, or rehost Instagram media.
 */

const INSTAGRAM_HOSTS = new Set(['instagram.com', 'www.instagram.com', 'm.instagram.com']);
const INSTAGRAM_CONTENT_PATH = /^\/(reel|reels|p|tv)\/([A-Za-z0-9_-]{5,32})\/?$/i;
const PATH_TYPES = new Set(['reel', 'p', 'tv']);
const UNSAFE_URL_PATTERN = /[\s<>"']|javascript:|data:/i;

export function isInstagramHost(hostname) {
  const host = String(hostname || '').toLowerCase();
  return INSTAGRAM_HOSTS.has(host) || host.endsWith('.instagram.com');
}

/**
 * Validates an Instagram Reel/post URL and returns its canonical link and
 * official embed URL, or null when the URL is not a legitimate Instagram URL.
 */
export function parseInstagramUrl(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 500 || UNSAFE_URL_PATTERN.test(trimmed)) return null;

  let url;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (!INSTAGRAM_HOSTS.has(url.hostname.toLowerCase())) return null;
  if (url.username || url.password || url.port) return null;

  const match = INSTAGRAM_CONTENT_PATH.exec(url.pathname);
  if (!match) return null;

  const rawType = match[1].toLowerCase();
  const type = rawType === 'reels' ? 'reel' : rawType;
  const shortcode = match[2];
  if (!PATH_TYPES.has(type)) return null;

  const base = `https://www.instagram.com/${type}/${shortcode}`;
  return {
    shortcode,
    canonicalUrl: `${base}/`,
    embedUrl: `${base}/embed/`,
  };
}

/**
 * Validates an admin-supplied external video or poster URL.
 * Instagram URLs are rejected so they are never mistaken for direct media.
 * Returns the normalized URL string, '' for empty input, or null if invalid.
 */
export function normalizeExternalMediaUrl(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (trimmed.length > 2048 || UNSAFE_URL_PATTERN.test(trimmed)) return null;

  let url;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (!url.hostname || !url.hostname.includes('.')) return null;
  if (isInstagramHost(url.hostname)) return null;
  if (url.username || url.password) return null;

  return url.toString();
}
