import { apiRequest } from '../../api/client'

export function asList(data) {
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.results)) return data.results
  if (Array.isArray(data?.data?.results)) return data.data.results
  if (Array.isArray(data?.data)) return data.data
  if (Array.isArray(data?.venues)) return data.venues
  if (Array.isArray(data?.services)) return data.services
  if (Array.isArray(data?.resources)) return data.resources
  if (Array.isArray(data?.groups)) return data.groups
  if (Array.isArray(data?.permissions)) return data.permissions
  if (Array.isArray(data?.members)) return data.members
  if (Array.isArray(data?.users)) return data.users
  return []
}

export function unwrap(data) {
  return data?.data || data
}

export function cleanParams(params = {}) {
  return Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v != null && v !== 'all')
  )
}

export function toQuery(params = {}) {
  const cleaned = cleanParams(params)
  const qs = new URLSearchParams()
  Object.entries(cleaned).forEach(([key, value]) => {
    if (typeof value === 'boolean') qs.set(key, value ? 'true' : 'false')
    else qs.set(key, String(value))
  })
  const s = qs.toString()
  return s ? `?${s}` : ''
}

/** Tenant-scoped JSON/multipart request (Bearer + X-Tenant via client). */
export async function tenantRequest(path, options = {}) {
  const { method = 'GET', body, params, headers } = options
  const query = params ? toQuery(params) : ''
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData
  return apiRequest(`${String(path).replace(/^\//, '')}${query}`, {
    auth: true,
    method,
    headers,
    body: body == null || isFormData || typeof body === 'string' ? body : JSON.stringify(body),
  })
}
