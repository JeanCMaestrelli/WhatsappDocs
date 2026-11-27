// Em containers, string vazia usa /api no mesmo domínio do frontend.
export const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5123').replace(/\/$/, '')
