const BASE_URL = 'http://127.0.0.1:8000/api';

export async function apiRequest(endpoint, options = {}) {
  const token = localStorage.getItem('arenalock_token');
  const headers = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const response = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.message || `Request gagal (${response.status})`);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}