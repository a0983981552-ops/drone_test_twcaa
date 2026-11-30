const TOKEN_KEY = 'uav_admin_token';

export function getAdminToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setAdminToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request(url, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const token = getAdminToken();
  if (token && url.startsWith('/api/admin')) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(url, { ...options, headers });
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();
  if (!res.ok) {
    const err = new Error(data?.error || `請求失敗 (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  // Public
  getPublicConfig: () => request('/api/public/config'),
  startExam: (payload) =>
    request('/api/public/exam/start', { method: 'POST', body: JSON.stringify(payload) }),
  submitExam: (payload) =>
    request('/api/public/exam/submit', { method: 'POST', body: JSON.stringify(payload) }),
  getBank: (params) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/api/public/bank?${qs}`);
  },
  submitCourseLead: (payload) =>
    request('/api/public/course-lead', { method: 'POST', body: JSON.stringify(payload) }),

  // Admin auth
  checkAdminPath: (path) =>
    request('/api/admin/check-path', {
      method: 'POST',
      body: JSON.stringify({ path }),
    }),
  adminLogin: (username, password) =>
    request('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  adminMe: () => request('/api/admin/me'),
  changePassword: (currentPassword, newPassword) =>
    request('/api/admin/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),

  // Admin settings
  getAdminSettings: () => request('/api/admin/settings'),
  saveAdminSettings: (payload) =>
    request('/api/admin/settings', { method: 'PUT', body: JSON.stringify(payload) }),

  // Admin import
  previewImport: (subject, file) => {
    const fd = new FormData();
    fd.append('subject', subject);
    fd.append('file', file);
    return request('/api/admin/import/preview', { method: 'POST', body: fd });
  },
  commitImport: (payload) =>
    request('/api/admin/import/commit', { method: 'POST', body: JSON.stringify(payload) }),

  // Admin questions
  getAdminQuestions: (params) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/api/admin/questions?${qs}`);
  },
  createQuestion: (payload) =>
    request('/api/admin/questions', { method: 'POST', body: JSON.stringify(payload) }),
  updateQuestion: (id, payload) =>
    request(`/api/admin/questions/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteQuestion: (id) =>
    request(`/api/admin/questions/${id}`, { method: 'DELETE' }),

  // Admin records
  getAdminRecords: (params) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/api/admin/records?${qs}`);
  },
  getAdminRecordDetail: (id) => request(`/api/admin/records/${id}`),
  deleteAdminRecord: (id) => request(`/api/admin/records/${id}`, { method: 'DELETE' }),
  getExportCsvUrl: (params) => {
    const token = getAdminToken();
    const qs = new URLSearchParams({ ...params, token }).toString();
    return `/api/admin/records/export/csv?${qs}`;
  },

  // Admin course leads
  getAdminLeads: (params) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/api/admin/leads?${qs}`);
  },
  updateAdminLeadStatus: (id, status) =>
    request(`/api/admin/leads/${id}`, { method: 'PUT', body: JSON.stringify({ status }) }),
  deleteAdminLead: (id) => request(`/api/admin/leads/${id}`, { method: 'DELETE' }),
  getExportLeadsCsvUrl: () => {
    const token = getAdminToken();
    return `/api/admin/leads/export/csv?token=${encodeURIComponent(token)}`;
  },
};
