import { env } from '../config/env'

export type ApiError = {
  message: string
  status?: number
  detail?: unknown
}

async function parseErrorResponse(res: Response): Promise<ApiError> {
  let detail: unknown
  const contentType = res.headers.get('content-type')
  try {
    if (contentType?.includes('application/json')) {
      detail = await res.json()
    } else {
      detail = await res.text()
    }
  } catch {
    detail = res.statusText || 'Unknown error'
  }
  const message =
    typeof detail === 'object' && detail !== null && 'detail' in detail
      ? String((detail as { detail: unknown }).detail)
      : typeof detail === 'string'
        ? detail
        : res.statusText || `Request failed (${res.status})`
  return { message, status: res.status, detail }
}

function buildUrl(path: string, params?: Record<string, string | number | undefined>): string {
  const base = env.apiBaseUrl.replace(/\/$/, '')
  const pathNorm = path.startsWith('/') ? path : `/${path}`
  const url = new URL(pathNorm, base)
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') url.searchParams.set(k, String(v))
    })
  }
  return url.toString()
}

export type RequestConfig = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
  headers?: Record<string, string>
}

function toApiError(e: unknown, url: string): ApiError {
  if (e && typeof e === 'object' && 'message' in e && typeof (e as Error).message === 'string') {
    const msg = (e as Error).message
    if (msg === 'Failed to fetch' || msg.includes('NetworkError') || msg.includes('Load failed')) {
      return {
        message: `Cannot reach API at ${url}. Is the backend running? If yes, check CORS allows your app origin (e.g. http://localhost:5173).`,
      }
    }
    return { message: msg }
  }
  return { message: `Request failed: ${String(e)}` }
}

/**
 * JSON request/response. Throws ApiError on non-2xx or network failure.
 */
export async function request<T>(path: string, config: RequestConfig = {}): Promise<T> {
  const { method = 'GET', body, headers: customHeaders = {} } = config
  const url = path.startsWith('http') ? path : buildUrl(path)
  const headers: Record<string, string> = {
    ...customHeaders,
  }
  if (env.apiBaseUrl.includes('ngrok')) {
    headers['ngrok-skip-browser-warning'] = 'true'
  }
  let reqBody: string | undefined
  if (body !== undefined && body !== null && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json'
    reqBody = JSON.stringify(body)
  }
  let res: Response
  try {
    res = await fetch(url, { method, headers, body: reqBody })
  } catch (e) {
    throw toApiError(e, url)
  }
  if (!res.ok) {
    const err = await parseErrorResponse(res)
    throw err
  }
  if (res.status === 204) return undefined as T
  const contentType = res.headers.get('content-type')
  if (contentType?.includes('application/json')) {
    return res.json() as Promise<T>
  }
  return undefined as T
}

/**
 * GET with query params.
 */
export async function get<T>(path: string, params?: Record<string, string | number | undefined>): Promise<T> {
  const url = params ? buildUrl(path, params) : buildUrl(path)
  return request<T>(url, { method: 'GET' })
}

/**
 * POST JSON.
 */
export async function post<T>(path: string, body: unknown): Promise<T> {
  return request<T>(buildUrl(path), { method: 'POST', body })
}

/**
 * PATCH JSON.
 */
export async function patch<T>(path: string, body: unknown): Promise<T> {
  return request<T>(buildUrl(path), { method: 'PATCH', body })
}

/**
 * DELETE (no body).
 */
export async function del(path: string): Promise<void> {
  return request<void>(buildUrl(path), { method: 'DELETE' })
}

/**
 * Multipart form (e.g. PNID image upload). body must be FormData.
 */
export async function postMultipart<T>(path: string, formData: FormData): Promise<T> {
  const url = buildUrl(path)
  let res: Response
  try {
    res = await fetch(url, {
      method: 'POST',
      body: formData,
      headers: env.apiBaseUrl.includes('ngrok') ? { 'ngrok-skip-browser-warning': 'true' } : {},
    })
  } catch (e) {
    throw toApiError(e, url)
  }
  if (!res.ok) {
    const err = await parseErrorResponse(res)
    throw err
  }
  if (res.status === 204) return undefined as T
  const contentType = res.headers.get('content-type')
  if (contentType?.includes('application/json')) {
    return res.json() as Promise<T>
  }
  return undefined as T
}
