const TOKEN_KEY = 'xegva_token';
const LEGACY_TOKEN_KEY = 'eventra_token';

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_KEY) || localStorage.getItem(LEGACY_TOKEN_KEY);
}

export function setAuthToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(LEGACY_TOKEN_KEY);
  }
}

export async function apiFetch<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };

  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(path, { ...options, headers });
  const text = await res.text();
  let data: any = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: text || 'Unexpected response' };
  }

  if (!res.ok) {
    if (res.status === 401 && !path.includes('/auth/login')) {
      setAuthToken(null);
    }
    const err = new Error(data?.error || `Request failed (${res.status})`) as Error & { code?: string; data?: any };
    err.code = data?.code;
    err.data = data;
    throw err;
  }

  return data as T;
}

export async function uploadFile(file: File) {
  const formData = new FormData();
  formData.append('file', file);
  return apiFetch<{
    url: string;
    filename: string;
    originalname: string;
    mimetype: string;
    size: number;
  }>('/api/uploads', {
    method: 'POST',
    body: formData,
  });
}

export async function downloadProtectedFile(path: string, filename: string) {
  const token = getAuthToken();
  const res = await fetch(path, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new Error('Failed to download file');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
