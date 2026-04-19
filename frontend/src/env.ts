export const env = {
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:19000/api/v1',
  wsBaseUrl: import.meta.env.VITE_WS_BASE_URL ?? 'ws://localhost:19000/ws',
  appName: import.meta.env.VITE_APP_NAME ?? 'CloudOffice',
} as const
