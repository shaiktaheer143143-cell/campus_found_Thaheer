const API_BASE = '/api';

export class ApiError extends Error {
  constructor(status, message, details = null) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function getStoredToken() {
  return localStorage.getItem('clf_token') || '';
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem('clf_token', token);
  } else {
    localStorage.removeItem('clf_token');
  }
}

export async function apiRequest(path, options = {}) {
  const headers = new Headers(options.headers || {});
  const token = getStoredToken();
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let body = options.body;
  if (body && !(body instanceof FormData) && typeof body === 'object') {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(body);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    ...options,
    headers,
    body,
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(
      response.status,
      payload.error || `Request failed (${response.status})`,
      payload.details || null
    );
  }

  return payload;
}

export const api = {
  getMe: () => apiRequest('/auth/me'),
  login: (data) => apiRequest('/auth/login', { method: 'POST', body: data }),
  register: (data) => apiRequest('/auth/register', { method: 'POST', body: data }),
  logout: () => apiRequest('/auth/logout', { method: 'POST' }),

  getMeta: () => apiRequest('/items/meta'),
  listItems: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        query.set(k, String(v).trim());
      }
    });
    const qs = query.toString();
    return apiRequest(`/items${qs ? `?${qs}` : ''}`);
  },
  getMyItems: () => apiRequest('/items/mine'),
  getItem: (id) => apiRequest(`/items/${id}`),
  createItem: (formData) => apiRequest('/items', { method: 'POST', body: formData }),
  updateItem: (id, data) => apiRequest(`/items/${id}`, { method: 'PATCH', body: data }),
  deleteItem: (id) => apiRequest(`/items/${id}`, { method: 'DELETE' }),

  createClaim: (data) => apiRequest('/claims', { method: 'POST', body: data }),
  getMyClaims: () => apiRequest('/claims/mine'),
  reviewClaim: (id, data) => apiRequest(`/claims/${id}/review`, { method: 'PATCH', body: data }),

  getAdminStats: () => apiRequest('/admin/stats'),
  getAdminItems: () => apiRequest('/admin/items'),
  getAdminClaims: () => apiRequest('/admin/claims'),
  getAdminUsers: () => apiRequest('/admin/users'),
  updateAdminItemStatus: (id, status) =>
    apiRequest(`/admin/items/${id}/status`, { method: 'PATCH', body: { status } }),
};
