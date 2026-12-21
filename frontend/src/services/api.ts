import type {
  ApiErrorPayload,
  AuditLog,
  Claim,
  ClaimStatus,
  CreateClaimPayload,
  LoginResponse,
  Policy,
  UpdateClaimStatusPayload,
} from '../types';

const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') ||
  'http://localhost:4000';

export const TOKEN_STORAGE_KEY = 'apex_token';
export const USER_STORAGE_KEY = 'apex_user';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, message: string, code = 'API_ERROR') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const authToken = token ?? localStorage.getItem(TOKEN_STORAGE_KEY);
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(
      0,
      'Unable to reach the Apex Claims API at http://localhost:4000. Ensure the backend server is running.',
      'NETWORK_ERROR'
    );
  }

  const contentType = response.headers.get('content-type') ?? '';
  const isJson = contentType.includes('application/json');
  const data = isJson ? ((await response.json()) as unknown) : null;

  if (!response.ok) {
    const errPayload = data as ApiErrorPayload | null;
    throw new ApiError(
      response.status,
      errPayload?.error || `Request failed with status ${response.status}.`,
      errPayload?.code || `HTTP_${response.status}`
    );
  }

  return data as T;
}

export const api = {
  login(email: string, password: string): Promise<LoginResponse> {
    return request<LoginResponse>(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      },
      null
    );
  },

  getPolicies(): Promise<Policy[]> {
    return request<Policy[]>('/api/policies');
  },

  getClaims(status?: ClaimStatus): Promise<Claim[]> {
    const query = status ? `?status=${encodeURIComponent(status)}` : '';
    return request<Claim[]>(`/api/claims${query}`);
  },

  getClaimById(id: number): Promise<Claim> {
    return request<Claim>(`/api/claims/${id}`);
  },

  createClaim(payload: CreateClaimPayload): Promise<Claim> {
    return request<Claim>('/api/claims', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateClaimStatus(id: number, payload: UpdateClaimStatusPayload): Promise<Claim> {
    return request<Claim>(`/api/claims/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  getAuditLogs(claimId: number): Promise<AuditLog[]> {
    return request<AuditLog[]>(`/api/claims/${claimId}/audit-logs`);
  },
};
