const TOKEN_KEY = 'studylf_auth_token';

// Empty locally (Vite proxies /api to :3001). Set to the deployed API origin on Vercel.
const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/$/, '');

const EMAIL_VALIDATION_REGEX = /^[^\s@]+@([^\s@.]+\.)+[^\s@.]{2,}$/;

export function normalizeEmail(rawEmail) {
  return typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';
}

export function isValidEmail(rawEmail) {
  const normalized = normalizeEmail(rawEmail);
  return Boolean(normalized) && EMAIL_VALIDATION_REGEX.test(normalized);
}

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredToken(token, remember = true) {
  try {
    if (token) {
      if (remember) {
        localStorage.setItem(TOKEN_KEY, token);
        sessionStorage.removeItem(TOKEN_KEY);
      } else {
        sessionStorage.setItem(TOKEN_KEY, token);
        localStorage.removeItem(TOKEN_KEY);
      }
    } else {
      localStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(TOKEN_KEY);
    }
  } catch { }
}

export class ApiRequestError extends Error {
  constructor(message, { status, code, payload } = {}) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
    this.payload = payload;
  }
}

async function apiFetch(path, options = {}) {
  const token = getStoredToken();
  const headers = { ...(options.headers || {}) };
  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = headers['Content-Type'] || 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeoutMs = options.timeoutMs || 30000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, { ...options, headers, signal: controller.signal });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new ApiRequestError('Request timed out. Please try again.', { status: 408 });
    }
    throw new ApiRequestError(
      'Network error: unable to reach the authentication server. Check your connection and ensure the backend API is running.',
      { status: 0, code: 'NETWORK_ERROR' }
    );
  } finally {
    clearTimeout(timer);
  }

  const contentType = res.headers.get('content-type') || '';
  let data = null;
  if (contentType.includes('application/json')) {
    try {
      data = await res.json();
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    if (data?.code === 'AI_NOT_CONFIGURED') {
      throw new ApiRequestError(data.error, {
        status: res.status,
        code: data.code,
        payload: data,
      });
    }
    if (data?.code === 'BACKEND_UNAVAILABLE') {
      throw new ApiRequestError(
        'Backend API server is not running on port 3001. Start it with "npm run dev" (or "npm run server").',
        {
          status: res.status,
          code: data.code,
          payload: data,
        }
      );
    }
    if (res.status === 503 || data?.code === 'DB_UNAVAILABLE') {
      throw new ApiRequestError(
        data?.error || 'Service temporarily unavailable. Please try again in a moment.',
        {
          status: res.status,
          code: data?.code || 'SERVICE_UNAVAILABLE',
          payload: data,
        }
      );
    }
    if (!data && res.status === 404 && path.startsWith('/api/')) {
      throw new ApiRequestError(
        'API endpoint not found (404). Verify the backend server is deployed and /api routes are configured.',
        { status: 404, code: 'API_NOT_FOUND' }
      );
    }
    if (res.status === 401 && path.includes('/api/auth/login')) {
      throw new ApiRequestError('Incorrect email or password.', { status: 401 });
    }
    if (res.status === 400 && path.includes('/api/auth/login')) {
      throw new ApiRequestError('Please complete all required fields.', { status: 400 });
    }
    if (res.status >= 500) {
      throw new ApiRequestError(data?.error || 'Something went wrong. Please try again.', {
        status: res.status,
      });
    }
    throw new ApiRequestError(data?.error || 'Something went wrong. Please try again.', {
      status: res.status,
      code: data?.code,
      payload: data,
    });
  }
  return data;
}

/**
 * Fetch a protected binary resource using the Authorization header.
 * Returns { blob, contentType, filename } and never places the token in a URL.
 */
async function apiFetchBlob(path, options = {}) {
  const token = getStoredToken();
  const headers = { ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;

  const controller = new AbortController();
  const timeoutMs = options.timeoutMs || 30000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, { ...options, headers, signal: controller.signal });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new ApiRequestError('Request timed out. Please try again.', { status: 408 });
    }
    throw new ApiRequestError('Network error while fetching the file. Please try again.', {
      status: 0,
      code: 'NETWORK_ERROR',
    });
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    let data = null;
    try {
      data = await res.json();
    } catch {
      /* non-JSON error body */
    }
    throw new ApiRequestError(data?.error || 'Unable to open this file.', {
      status: res.status,
      code: data?.code,
    });
  }

  const disposition = res.headers.get('content-disposition') || '';
  const filenameMatch = disposition.match(/filename="?([^";]+)"?/i);
  let filename = filenameMatch ? decodeURIComponent(filenameMatch[1]) : '';
  if (!filename) filename = path.split('/').pop() || 'download';

  return {
    blob: await res.blob(),
    contentType: res.headers.get('content-type') || 'application/octet-stream',
    filename,
  };
}

/** Download a protected file via a temporary object URL, then revoke it. */
export async function downloadProtectedFile(path, fallbackName) {
  const { blob, filename } = await apiFetchBlob(path);
  const objectUrl = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = fallbackName || filename || 'download';
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    // Give the browser a moment to start the download before revoking.
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }
}

/** Open a protected file inline via a temporary object URL, then revoke it. */
export async function openProtectedFile(path) {
  const { blob, contentType, filename } = await apiFetchBlob(path);
  const objectUrl = URL.createObjectURL(blob);
  const opened = window.open(objectUrl, '_blank', 'noopener,noreferrer');
  if (!opened) {
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename || 'download';
    document.body.appendChild(link);
    link.click();
    link.remove();
  }
  // Keep the blob alive long enough for the viewer to load it.
  setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
  return contentType;
}

export const api = {
  health: () => apiFetch('/api/health'),
  getPublicStats: () => apiFetch('/api/public/stats'),
  getPublicMapMarkers: () => apiFetch('/api/public/map-markers'),
  getStartups: (params = {}) => {
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    );
    const qs = new URLSearchParams(clean).toString();
    return apiFetch(`/api/startups${qs ? `?${qs}` : ''}`);
  },
  getStartupById: (id) => apiFetch(`/api/startups/${encodeURIComponent(id)}`),
  getOpportunities: () => apiFetch('/api/opportunities'),
  reportStartup: (id, reason) =>
    apiFetch(`/api/startups/${id}/report`, { method: 'POST', body: JSON.stringify({ reason }) }),

  // Auth
  register: (payload) =>
    apiFetch('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) =>
    apiFetch('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  forgotPassword: (email) =>
    apiFetch('/api/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }),
  resetPassword: (payload) =>
    apiFetch('/api/auth/reset-password', { method: 'POST', body: JSON.stringify(payload) }),
  me: () => apiFetch('/api/auth/me'),
  googleLogin: (credential) =>
    apiFetch('/api/auth/google', { method: 'POST', body: JSON.stringify({ credential }) }),
  requestOtp: (email) =>
    apiFetch('/api/auth/request-otp', { method: 'POST', body: JSON.stringify({ email }) }),
  verifyOtp: (email, code) =>
    apiFetch('/api/auth/verify-otp', { method: 'POST', body: JSON.stringify({ email, code }) }),
  logout: () => apiFetch('/api/auth/logout', { method: 'POST' }),

  // Onboarding & profiles
  getOnboardingStatus: () => apiFetch('/api/onboarding/status'),
  selectRole: (role) =>
    apiFetch('/api/onboarding/role', { method: 'POST', body: JSON.stringify({ role }) }),
  saveOnboardingProfile: (role, payload) =>
    apiFetch(`/api/onboarding/${role}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  getProfile: () => apiFetch('/api/profile'),
  updateProfile: (payload) =>
    apiFetch('/api/profile', { method: 'PATCH', body: JSON.stringify(payload) }),

  // File Uploads
  uploadDocument: async (file, category = 'general') => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('category', category);
    return apiFetch('/api/documents/upload', { method: 'POST', body: fd });
  },
  replaceDocument: (id, file) => {
    const fd = new FormData();
    fd.append('file', file);
    return apiFetch(`/api/documents/${encodeURIComponent(id)}/replace`, { method: 'PUT', body: fd });
  },
  deleteDocument: (id) => apiFetch(`/api/documents/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  uploadProfilePhoto: (file) => {
    const fd = new FormData();
    fd.append('file', file);
    return apiFetch('/api/profile/photo', { method: 'POST', body: fd });
  },
  deleteProfilePhoto: () => apiFetch('/api/profile/photo', { method: 'DELETE' }),
  // Protected files are fetched with an Authorization header and exposed to the
  // browser through a short-lived object URL. Tokens never enter a URL.
  fetchProtectedBlob: (path, options = {}) => apiFetchBlob(path, options),
  downloadProtectedFile,

  // Network Requests & Mentor/Expert Workspace
  requestNetworkSession: (payload) =>
    apiFetch('/api/network/requests', { method: 'POST', body: JSON.stringify(payload) }),
  getNetworkWorkspace: () => apiFetch('/api/network/workspace'),
  updateNetworkProfile: (payload) =>
    apiFetch('/api/network/profile', { method: 'PUT', body: JSON.stringify(payload) }),
  respondNetworkRequest: (id, payload) =>
    apiFetch(`/api/network/requests/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),

  // Founder Workspace
  getFounderWorkspace: () => apiFetch('/api/founder/workspace'),
  saveFounderStartup: (payload) =>
    apiFetch('/api/founder/startup', { method: 'PUT', body: JSON.stringify(payload) }),
  applyToInvestor: (payload) =>
    apiFetch('/api/founder/applications', { method: 'POST', body: JSON.stringify(payload) }),
  respondApplicationInfo: (id, responseMessage) =>
    apiFetch(`/api/founder/applications/${id}/respond`, {
      method: 'POST',
      body: JSON.stringify({ responseMessage }),
    }),
  withdrawApplication: (id) =>
    apiFetch(`/api/founder/applications/${id}/withdraw`, { method: 'PATCH' }),
  getSavedOpportunities: () => apiFetch('/api/founder/opportunities/saved'),
  saveOpportunity: (id) => apiFetch(`/api/founder/opportunities/${encodeURIComponent(id)}/save`, { method: 'POST' }),
  unsaveOpportunity: (id) => apiFetch(`/api/founder/opportunities/${encodeURIComponent(id)}/save`, { method: 'DELETE' }),
  saveGrant: (grantId) => apiFetch(`/api/founder/grants/${grantId}/save`, { method: 'POST' }),
  unsaveGrant: (grantId) => apiFetch(`/api/founder/grants/${grantId}/save`, { method: 'DELETE' }),
  applyToGrant: (grantId, payload) =>
    apiFetch(`/api/founder/grants/${grantId}/apply`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  submitAssignment: (id, payload) =>
    apiFetch(`/api/founder/assignments/${id}/submit`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  addAssignmentComment: (id, comment) =>
    apiFetch(`/api/assignments/${id}/comments`, {
      method: 'POST',
      body: JSON.stringify({ comment }),
    }),
  respondMeetingFounder: (id, payload) =>
    apiFetch(`/api/founder/meetings/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  respondOfferFounder: (id, payload) =>
    apiFetch(`/api/founder/offers/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),

  // Investor Workspace
  getInvestorWorkspace: () => apiFetch('/api/investor/workspace'),
  updateInvestorProfile: (payload) =>
    apiFetch('/api/investor/profile', { method: 'PUT', body: JSON.stringify(payload) }),
  updateApplicationStatus: (id, payload) =>
    apiFetch(`/api/investor/applications/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  requestApplicationInfo: (id, message) =>
    apiFetch(`/api/investor/applications/${id}/request-info`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),
  createShortlist: (name) =>
    apiFetch('/api/investor/shortlists', { method: 'POST', body: JSON.stringify({ name }) }),
  addShortlistItems: (shortlistId, payload) =>
    apiFetch(`/api/investor/shortlists/${shortlistId}/items`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateShortlistNote: (shortlistId, startupId, privateNotes) =>
    apiFetch(`/api/investor/shortlists/${shortlistId}/items/${startupId}`, {
      method: 'PATCH',
      body: JSON.stringify({ privateNotes }),
    }),
  removeShortlistItem: (shortlistId, startupId) =>
    apiFetch(`/api/investor/shortlists/${shortlistId}/items/${startupId}`, { method: 'DELETE' }),

  createOffer: (payload) =>
    apiFetch('/api/investor/offers', { method: 'POST', body: JSON.stringify(payload) }),
  withdrawOffer: (offerId, note) =>
    apiFetch(`/api/investor/offers/${offerId}/withdraw`, {
      method: 'PATCH',
      body: JSON.stringify({ note }),
    }),

  createAssignment: (payload) =>
    apiFetch('/api/investor/assignments', { method: 'POST', body: JSON.stringify(payload) }),
  reviewAssignment: (id, payload) =>
    apiFetch(`/api/investor/assignments/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  scheduleMeeting: (payload) =>
    apiFetch('/api/investor/meetings', { method: 'POST', body: JSON.stringify(payload) }),
  updateMeetingInvestor: (id, payload) =>
    apiFetch(`/api/investor/meetings/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),

  // Tags, Notifications & AI
  createTag: (payload) =>
    apiFetch('/api/tags', { method: 'POST', body: JSON.stringify(payload) }),
  updateTag: (id, payload) =>
    apiFetch(`/api/tags/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteTag: (id) => apiFetch(`/api/tags/${id}`, { method: 'DELETE' }),
  markNotificationRead: (id) => apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' }),
  runAiAssist: (payload) =>
    apiFetch('/api/ai/assist', { method: 'POST', body: JSON.stringify(payload) }),

  // Admin Portal — every endpoint is protected server-side by requireAuth +
  // requireAdmin + a permission check. The client role check is UX only.
  getAdminMe: () => apiFetch('/api/admin/me'),
  getAdminOverview: () => apiFetch('/api/admin/overview'),

  // Generic CRUD factory for curated opportunity content. `resource` is one of
  // opportunities, grants, accelerators, incubators, programs, investors,
  // mentors, schemes, competitions, fellowships — all backed by one DB table.
  getAdminCollection: (resource, params = {}) =>
    apiFetch(`/api/admin/${resource}?${new URLSearchParams(params).toString()}`),
  getAdminItem: (resource, id) => apiFetch(`/api/admin/${resource}/${encodeURIComponent(id)}`),
  createAdminItem: (resource, payload) =>
    apiFetch(`/api/admin/${resource}`, { method: 'POST', body: JSON.stringify(payload) }),
  updateAdminItem: (resource, id, payload) =>
    apiFetch(`/api/admin/${resource}/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  publishAdminItem: (resource, id) =>
    apiFetch(`/api/admin/${resource}/${encodeURIComponent(id)}/publish`, { method: 'POST' }),
  unpublishAdminItem: (resource, id) =>
    apiFetch(`/api/admin/${resource}/${encodeURIComponent(id)}/unpublish`, { method: 'POST' }),
  archiveAdminItem: (resource, id) =>
    apiFetch(`/api/admin/${resource}/${encodeURIComponent(id)}/archive`, { method: 'POST' }),
  deleteAdminItem: (resource, id) =>
    apiFetch(`/api/admin/${resource}/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Backwards-compatible aliases used by older components
  getAdminOpportunities: (params = {}) => apiFetch(`/api/admin/opportunities?${new URLSearchParams(params).toString()}`),
  createAdminOpportunity: (payload) => api.createAdminItem('opportunities', payload),
  updateAdminOpportunity: (id, payload) => api.updateAdminItem('opportunities', id, payload),
  publishAdminOpportunity: (id) => api.publishAdminItem('opportunities', id),
  unpublishAdminOpportunity: (id) => api.unpublishAdminItem('opportunities', id),
  archiveAdminOpportunity: (id) => api.archiveAdminItem('opportunities', id),
  deleteAdminOpportunity: (id) => api.deleteAdminItem('opportunities', id),

  // Blog posts
  getAdminBlogPosts: (params = {}) => apiFetch(`/api/admin/blog-posts?${new URLSearchParams(params).toString()}`),
  getAdminBlogPost: (id) => apiFetch(`/api/admin/blog-posts/${encodeURIComponent(id)}`),
  createAdminBlogPost: (payload) => apiFetch('/api/admin/blog-posts', { method: 'POST', body: JSON.stringify(payload) }),
  updateAdminBlogPost: (id, payload) => apiFetch(`/api/admin/blog-posts/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  publishAdminBlogPost: (id) => apiFetch(`/api/admin/blog-posts/${id}/publish`, { method: 'POST' }),
  unpublishAdminBlogPost: (id) => apiFetch(`/api/admin/blog-posts/${id}/unpublish`, { method: 'POST' }),
  archiveAdminBlogPost: (id) => apiFetch(`/api/admin/blog-posts/${id}/archive`, { method: 'POST' }),
  deleteAdminBlogPost: (id) => apiFetch(`/api/admin/blog-posts/${id}`, { method: 'DELETE' }),

  // Users, founders, audit log
  getAdminUsers: (params = {}) => apiFetch(`/api/admin/users?${new URLSearchParams(params).toString()}`),
  getAdminUser: (id) => apiFetch(`/api/admin/users/${encodeURIComponent(id)}`),
  updateAdminUser: (id, payload) => apiFetch(`/api/admin/users/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  getAdminFounders: (params = {}) => apiFetch(`/api/admin/founders?${new URLSearchParams(params).toString()}`),
  getAdminFounder: (id) => apiFetch(`/api/admin/founders/${encodeURIComponent(id)}`),
  updateAdminFounder: (id, payload) => apiFetch(`/api/admin/founders/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  verifyStartupAdmin: (id, status, note) =>
    apiFetch(`/api/admin/startups/${id}/verify`, { method: 'PATCH', body: JSON.stringify({ status, note }) }),
  verifyInvestorAdmin: (userId, verified) =>
    apiFetch(`/api/admin/investors/${userId}/verify`, { method: 'PATCH', body: JSON.stringify({ verified }) }),
  getAdminAuditLog: (params = {}) => apiFetch(`/api/admin/audit-log?${new URLSearchParams(params).toString()}`),

  // Content & permissions
  getAdminContent: (params = {}) => apiFetch(`/api/admin/content?${new URLSearchParams(params).toString()}`),
  getAdminPermissions: () => apiFetch('/api/admin/permissions'),
  grantAdminPermission: (userId, permission) =>
    apiFetch(`/api/admin/permissions/${encodeURIComponent(userId)}/${encodeURIComponent(permission)}`, { method: 'POST' }),
  revokeAdminPermission: (userId, permission) =>
    apiFetch(`/api/admin/permissions/${encodeURIComponent(userId)}/${encodeURIComponent(permission)}`, { method: 'DELETE' }),
  createDataSourceAdmin: (payload) => apiFetch('/api/admin/data-sources', { method: 'POST', body: JSON.stringify(payload) }),
  retryEmailAdmin: (logId) => apiFetch(`/api/admin/email-logs/${logId}/retry`, { method: 'POST' }),
  getFounderStoriesAdmin: (params = {}) => apiFetch(`/api/admin/founder-stories?${new URLSearchParams(params).toString()}`),
  createFounderStoryAdmin: (payload) => apiFetch('/api/admin/founder-stories', { method: 'POST', body: JSON.stringify(payload) }),
  updateFounderStoryAdmin: (id, payload) => apiFetch(`/api/admin/founder-stories/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  publishFounderStoryAdmin: (id) => apiFetch(`/api/admin/founder-stories/${encodeURIComponent(id)}/publish`, { method: 'POST' }),
  unpublishFounderStoryAdmin: (id) => apiFetch(`/api/admin/founder-stories/${encodeURIComponent(id)}/unpublish`, { method: 'POST' }),
  featureFounderStoryAdmin: (id, featured) => apiFetch(`/api/admin/founder-stories/${encodeURIComponent(id)}/feature`, { method: 'POST', body: JSON.stringify({ featured }) }),
  reorderFounderStoriesAdmin: (orderedIds) => apiFetch('/api/admin/founder-stories/reorder', { method: 'POST', body: JSON.stringify({ orderedIds }) }),
  deleteFounderStoryAdmin: (id) => apiFetch(`/api/admin/founder-stories/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Public
  getPublicOpportunities: (params = {}) => apiFetch(`/api/public/opportunities?${new URLSearchParams(params).toString()}`),
  getPublicOpportunity: (id) => apiFetch(`/api/public/opportunities/${encodeURIComponent(id)}`),
  getPublicContent: (params = {}) => apiFetch(`/api/public/content?${new URLSearchParams(params).toString()}`),
  getPublicBlog: () => apiFetch('/api/public/blog'),
  getFounderStories: () => apiFetch('/api/founder-stories'),
  getPublicBlogPost: (slug) => apiFetch(`/api/public/blog/${encodeURIComponent(slug)}`),
};
