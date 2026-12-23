const TOKEN_KEY = 'studylf_auth_token';

// Vite exposes only VITE_* variables to the browser. When the API is deployed
// on a separate origin, set VITE_API_BASE_URL at build time; otherwise requests
// stay relative and are handled by the same-origin proxy/rewrite.
const VITE_ENV = import.meta.env || {};
const API_BASE = (VITE_ENV.VITE_API_BASE_URL || '').replace(/\/+$/, '');
export function resolveApiUrl(path) {
  return `${API_BASE}${path}`;
}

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
    res = await fetch(resolveApiUrl(path), { ...options, headers, signal: controller.signal });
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

export const api = {
  health: () => apiFetch('/api/health'),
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
  setRole: (role) =>
    apiFetch('/api/auth/role', { method: 'PATCH', body: JSON.stringify({ role }) }),
  // OTP email authentication
  requestOtp: (email) =>
    apiFetch('/api/auth/request-otp', { method: 'POST', body: JSON.stringify({ email }) }),
  verifyOtp: (email, code) =>
    apiFetch('/api/auth/verify-otp', { method: 'POST', body: JSON.stringify({ email, code }) }),
  // Google Sign-In (GSI credential token)
  googleLogin: (credential) =>
    apiFetch('/api/auth/google', { method: 'POST', body: JSON.stringify({ credential }) }),

  // File Uploads
  uploadDocument: async (file, category = 'general') => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('category', category);
    return apiFetch('/api/documents/upload', { method: 'POST', body: fd });
  },
  getDocumentUrl: (docId) => {
    const token = getStoredToken();
    return resolveApiUrl(`/api/documents/${docId}?token=${encodeURIComponent(token)}`);
  },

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
  getShortlistExportUrl: (shortlistId) => {
    const token = getStoredToken();
    return resolveApiUrl(`/api/investor/shortlists/${shortlistId}/export?token=${encodeURIComponent(token)}`);
  },
  createOffer: (payload) =>
    apiFetch('/api/investor/offers', { method: 'POST', body: JSON.stringify(payload) }),
  withdrawOffer: (offerId, note) =>
    apiFetch(`/api/investor/offers/${offerId}/withdraw`, {
      method: 'PATCH',
      body: JSON.stringify({ note }),
    }),
  getOfferPdfUrl: (offerId, inline = false) => {
    const token = getStoredToken();
    return resolveApiUrl(`/api/offers/${offerId}/pdf?token=${encodeURIComponent(token)}${inline ? '&disposition=inline' : ''}`);
  },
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

  // Admin Workspace
  getAdminOverview: () => apiFetch('/api/admin/overview'),
  verifyStartupAdmin: (id, status, note) =>
    apiFetch(`/api/admin/startups/${id}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ status, note }),
    }),
  verifyInvestorAdmin: (userId, verified) =>
    apiFetch(`/api/admin/investors/${userId}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ verified }),
    }),
  createGrantAdmin: (payload) =>
    apiFetch('/api/admin/grants', { method: 'POST', body: JSON.stringify(payload) }),
  createDataSourceAdmin: (payload) =>
    apiFetch('/api/admin/data-sources', { method: 'POST', body: JSON.stringify(payload) }),
  retryEmailAdmin: (logId) =>
    apiFetch(`/api/admin/email-logs/${logId}/retry`, { method: 'POST' }),

  // Founder Stories (admin-managed, GridFS/document-store backed media)
  getFounderStories: () => apiFetch('/api/founder-stories'),
  getFounderStoriesAdmin: (params = {}) => {
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    );
    const qs = new URLSearchParams(clean).toString();
    return apiFetch(`/api/admin/founder-stories${qs ? `?${qs}` : ''}`);
  },
  uploadFounderStoryMedia: async (file, kind) => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('kind', kind);
    return apiFetch('/api/admin/founder-stories/media', { method: 'POST', body: fd, timeoutMs: 120000 });
  },
  createFounderStory: (payload) =>
    apiFetch('/api/admin/founder-stories', { method: 'POST', body: JSON.stringify(payload) }),
  updateFounderStory: (id, payload) =>
    apiFetch(`/api/admin/founder-stories/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteFounderStory: (id) =>
    apiFetch(`/api/admin/founder-stories/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  reorderFounderStories: (ids) =>
    apiFetch('/api/admin/founder-stories/reorder', {
      method: 'PATCH',
      body: JSON.stringify({ ids }),
    }),

  // Admin CMS
  getAdminDashboard: () => apiFetch('/api/admin/dashboard'),
  getCmsItems: (type, params = {}) => {
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    );
    const qs = new URLSearchParams(clean).toString();
    return apiFetch(`/api/admin/cms/${encodeURIComponent(type)}${qs ? `?${qs}` : ''}`);
  },
  createCmsItem: (type, payload) =>
    apiFetch(`/api/admin/cms/${encodeURIComponent(type)}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateCmsItem: (type, id, payload) =>
    apiFetch(`/api/admin/cms/${encodeURIComponent(type)}/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteCmsItem: (type, id) =>
    apiFetch(`/api/admin/cms/${encodeURIComponent(type)}/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  reorderCmsItems: (type, ids) =>
    apiFetch(`/api/admin/cms/${encodeURIComponent(type)}/reorder`, {
      method: 'PATCH',
      body: JSON.stringify({ ids }),
    }),
  uploadCmsImage: async (file) => {
    const fd = new FormData();
    fd.append('file', file);
    return apiFetch('/api/admin/media', { method: 'POST', body: fd, timeoutMs: 60000 });
  },
  getMediaLibrary: () => apiFetch('/api/admin/media-library'),
  getMediaUrl: (docId, { authenticated = false } = {}) => {
    const token = authenticated ? getStoredToken() : '';
    return resolveApiUrl(
      `/api/media/${encodeURIComponent(docId)}${token ? `?token=${encodeURIComponent(token)}` : ''}`
    );
  },
  getFounderStoryMediaUrl: (docId, { authenticated = false } = {}) => {
    const token = authenticated ? getStoredToken() : '';
    return resolveApiUrl(
      `/api/founder-stories/media/${encodeURIComponent(docId)}${token ? `?token=${encodeURIComponent(token)}` : ''}`
    );
  },
};
