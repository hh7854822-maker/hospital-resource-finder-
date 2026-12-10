const API_BASE = '/api';
const LAST_RESULTS_KEY = 'hrf_last_results';
const LAST_PROFILE_PREFIX = 'hrf_hospital_';
const DEVICE_TOKEN_KEY = 'hrf_device_token';

/**
 * Generates or returns a persistent anonymous device token for daily review limits.
 */
export function getDeviceToken() {
  let token = localStorage.getItem(DEVICE_TOKEN_KEY);
  if (!token) {
    token =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(DEVICE_TOKEN_KEY, token);
  }
  return token;
}

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      ...(options.headers || {}),
    },
    method: options.method || 'GET',
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error?.message || `HTTP ${res.status}`);
    err.status = res.status;
    err.code = data?.error?.code;
    err.details = data?.error?.details;
    throw err;
  }
  return data;
}

export function fetchHealth() {
  return request('/health');
}

export async function fetchHospitals(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '' && v !== false) {
      qs.set(k, String(v));
    }
  });
  try {
    const data = await request(`/hospitals?${qs.toString()}`);
    try {
      localStorage.setItem(
        LAST_RESULTS_KEY,
        JSON.stringify({ savedAt: new Date().toISOString(), data })
      );
    } catch {
      // ignore quota errors
    }
    return { ...data, fromCache: false };
  } catch (err) {
    const cachedRaw = localStorage.getItem(LAST_RESULTS_KEY);
    if (cachedRaw && (!err.status || err.name === 'TypeError')) {
      const parsed = JSON.parse(cachedRaw);
      return {
        ...parsed.data,
        fromCache: true,
        cachedAt: parsed.savedAt,
      };
    }
    throw err;
  }
}

export async function fetchHospitalById(id, coords = {}) {
  const qs = new URLSearchParams();
  if (coords.lat !== undefined && coords.lng !== undefined) {
    qs.set('lat', String(coords.lat));
    qs.set('lng', String(coords.lng));
  }
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  try {
    const data = await request(`/hospitals/${id}${suffix}`);
    try {
      localStorage.setItem(
        `${LAST_PROFILE_PREFIX}${id}`,
        JSON.stringify({ savedAt: new Date().toISOString(), data })
      );
    } catch {
      // ignore
    }
    return { ...data, fromCache: false };
  } catch (err) {
    const cachedRaw = localStorage.getItem(`${LAST_PROFILE_PREFIX}${id}`);
    if (cachedRaw && (!err.status || err.name === 'TypeError')) {
      const parsed = JSON.parse(cachedRaw);
      return { ...parsed.data, fromCache: true, cachedAt: parsed.savedAt };
    }
    throw err;
  }
}

export function fetchHospitalDoctors(hospitalId) {
  return request(`/hospitals/${hospitalId}/doctors`);
}

export function fetchDoctors(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '' && v !== false) {
      qs.set(k, String(v));
    }
  });
  return request(`/doctors?${qs.toString()}`);
}

export function fetchSpecialties() {
  return request('/specialties');
}

export function fetchSpecialtyFeatures() {
  return request('/specialties/features');
}

export function detectSpecialties(text) {
  return request('/specialties/detect', {
    method: 'POST',
    body: { text },
  });
}

export function detectSpecialtiesAi(text) {
  return request('/specialties/detect-ai', {
    method: 'POST',
    body: { text, consent: 'true' },
  });
}

export function fetchReviews(hospitalId) {
  return request(`/hospitals/${hospitalId}/reviews`);
}

export function postReview(hospitalId, payload, token = null) {
  return request(`/hospitals/${hospitalId}/reviews`, {
    method: 'POST',
    token,
    body: {
      ...payload,
      device_token: getDeviceToken(),
    },
  });
}

export function reportReview(reviewId) {
  return request(`/reviews/${reviewId}/report`, { method: 'POST' });
}

export function loginAdmin(email, password) {
  return request('/auth/login', {
    method: 'POST',
    body: { email, password },
  });
}

export function fetchAdminMe(token) {
  return request('/admin/me', { token });
}

export function updateHospitalStatus(hospitalId, status, token) {
  return request(`/admin/hospitals/${hospitalId}/status`, {
    method: 'PUT',
    token,
    body: { status },
  });
}

export function updateHospitalServices(hospitalId, payload, token) {
  return request(`/admin/hospitals/${hospitalId}/services`, {
    method: 'PUT',
    token,
    body: payload,
  });
}

export function updateHospitalProfile(hospitalId, payload, token) {
  return request(`/admin/hospitals/${hospitalId}`, {
    method: 'PUT',
    token,
    body: payload,
  });
}

export function createHospitalDoctor(hospitalId, payload, token) {
  return request(`/admin/hospitals/${hospitalId}/doctors`, {
    method: 'POST',
    token,
    body: payload,
  });
}

export function updateHospitalDoctor(hospitalId, doctorId, payload, token) {
  return request(`/admin/hospitals/${hospitalId}/doctors/${doctorId}`, {
    method: 'PUT',
    token,
    body: payload,
  });
}

export function deleteHospitalDoctor(hospitalId, doctorId, token) {
  return request(`/admin/hospitals/${hospitalId}/doctors/${doctorId}`, {
    method: 'DELETE',
    token,
  });
}

export function createHospital(payload, token) {
  return request('/admin/hospitals', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function deleteHospital(hospitalId, token) {
  return request(`/admin/hospitals/${hospitalId}`, {
    method: 'DELETE',
    token,
  });
}

export function fetchReportedReviews(token) {
  return request('/admin/reviews/reported', { token });
}

export function moderateReview(reviewId, action, token) {
  return request(`/admin/reviews/${reviewId}/moderate`, {
    method: 'PATCH',
    token,
    body: { action },
  });
}

export function fetchAuditLog(token) {
  return request('/admin/audit', { token });
}
