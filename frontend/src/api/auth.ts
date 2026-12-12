import { apiFetch } from './client';
import type { AuthUser } from '../context/AuthContext';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export function loginRequest(payload: LoginPayload): Promise<{ token: string; user: AuthUser }> {
  return apiFetch('/api/auth/login', {
    method: 'POST',
    body: payload,
    skipAuthRedirect: true,
  });
}

export function registerRequest(payload: RegisterPayload): Promise<{ user: AuthUser }> {
  return apiFetch('/api/auth/register', {
    method: 'POST',
    body: payload,
    skipAuthRedirect: true,
  });
}
