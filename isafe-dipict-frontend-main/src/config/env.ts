/**
 * Environment config. Vite exposes env vars prefixed with VITE_.
 */
const getEnv = (key: string, fallback: string): string => {
  const value = import.meta.env[key]
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : fallback
}

export const env = {
  // apiBaseUrl: getEnv('VITE_API_BASE_URL', 'http://10.17.18.127:8000/'),
  // apiBaseUrl: getEnv('VITE_API_BASE_URL', 'http://127.0.0.1:8002'),
  apiBaseUrl: getEnv('VITE_API_BASE_URL', 'https://b0aa-103-158-43-27.ngrok-free.app'),
} as const
