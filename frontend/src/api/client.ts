import axios, { AxiosError } from 'axios'
import type { ApiError } from '../types'

export const api = axios.create({
  baseURL: '/api/v1',
  withCredentials: true,          // send the HttpOnly session cookie
  xsrfCookieName: 'XSRF-TOKEN',   // CSRF token is mirrored from a readable cookie into a header
  xsrfHeaderName: 'X-XSRF-TOKEN',
  withXSRFToken: true,
  headers: { Accept: 'application/json' },
})

let onUnauthorized: (() => void) | null = null
export function setUnauthorizedHandler(fn: (() => void) | null) {
  onUnauthorized = fn
}

api.interceptors.response.use(
  (r) => r,
  (error: AxiosError) => {
    const url = error.config?.url ?? ''
    // A 401 on any call other than login / session probing means the session ended.
    if (error.response?.status === 401 && !url.includes('/auth/login') && !url.includes('/auth/me')) {
      onUnauthorized?.()
    }
    return Promise.reject(error)
  },
)

export function toApiError(err: unknown): ApiError {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as Partial<ApiError> | undefined
    return {
      status: err.response?.status ?? 0,
      message:
        data?.message ??
        (err.response ? 'Something went wrong. Please try again.' : 'Cannot reach the server. Check your connection.'),
      fieldErrors: data?.fieldErrors,
      correlationId: data?.correlationId,
    }
  }
  return { status: 0, message: 'Unexpected error.' }
}

export async function ensureCsrfCookie(): Promise<void> {
  await api.get('/auth/csrf')
}
