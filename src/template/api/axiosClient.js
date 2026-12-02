/**
 * Axios-like shim over apiRequest so helpers ported from seniorcare-admin-pannel
 * keep working on the tenant template (Bearer + X-Tenant).
 */
import { apiRequest } from '../../api/client'
import { toQuery } from './http'

async function request(method, url, data, config = {}) {
  const params = config.params || {}
  const query = toQuery(params)
  const path = `${String(url || '').replace(/^\//, '')}${query}`
  const isFormData = typeof FormData !== 'undefined' && data instanceof FormData
  const result = await apiRequest(path, {
    auth: true,
    method,
    headers: config.headers,
    body:
      data == null || method === 'GET' || method === 'DELETE'
        ? undefined
        : isFormData || typeof data === 'string'
          ? data
          : JSON.stringify(data),
  })
  return { data: result }
}

const api = {
  get: (url, config) => request('GET', url, undefined, config),
  post: (url, data, config) => request('POST', url, data, config),
  patch: (url, data, config) => request('PATCH', url, data, config),
  put: (url, data, config) => request('PUT', url, data, config),
  delete: (url, config) => request('DELETE', url, undefined, config),
}

export default api
