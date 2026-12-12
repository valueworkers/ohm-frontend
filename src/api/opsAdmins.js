import { apiRequest } from './client'

/**
 * Accounts → Ops Admins (Managers)
 * - GET/POST /api/auth/ops-admins/
 * - GET/PATCH/DELETE /api/auth/ops-admins/{opsAdminId}/
 *
 * Create body:
 * { email, password, first_name, middle_name, last_name, mobile_number, is_active }
 */

function asList(data) {
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.results)) return data.results
  if (Array.isArray(data?.ops_admins)) return data.ops_admins
  if (Array.isArray(data?.users)) return data.users
  if (Array.isArray(data?.data)) return data.data
  return []
}

function splitFullName(fullName = '') {
  const parts = String(fullName || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return { first_name: '', middle_name: '', last_name: '' }
  if (parts.length === 1) return { first_name: parts[0], middle_name: '', last_name: '' }
  if (parts.length === 2) {
    return { first_name: parts[0], middle_name: '', last_name: parts[1] }
  }
  return {
    first_name: parts[0],
    middle_name: parts.slice(1, -1).join(' '),
    last_name: parts[parts.length - 1],
  }
}

export function normalizeOpsAdmin(raw = {}) {
  const fullName =
    raw.full_name ||
    [raw.first_name, raw.middle_name, raw.last_name].filter(Boolean).join(' ') ||
    ''
  return {
    ...raw,
    id: raw.id ?? null,
    email: raw.email || '',
    full_name: fullName,
    first_name: raw.first_name || '',
    middle_name: raw.middle_name || '',
    last_name: raw.last_name || '',
    phone: raw.mobile_number || raw.phone || '',
    mobile_number: raw.mobile_number || raw.phone || '',
    is_active: raw.is_active !== false,
    role: raw.role != null && String(raw.role).trim() !== '' ? String(raw.role).trim() : '',
  }
}

function createBody(payload = {}) {
  const names =
    payload.first_name != null || payload.last_name != null
      ? {
          first_name: String(payload.first_name || '').trim(),
          middle_name: String(payload.middle_name || '').trim(),
          last_name: String(payload.last_name || '').trim(),
        }
      : splitFullName(payload.full_name)

  return {
    email: String(payload.email || '').trim(),
    password: String(payload.password || ''),
    ...names,
    mobile_number: String(payload.mobile_number || payload.phone || '').trim(),
    is_active: payload.is_active !== false,
  }
}

function updateBody(payload = {}) {
  const names =
    payload.first_name != null || payload.last_name != null
      ? {
          first_name: String(payload.first_name || '').trim(),
          last_name: String(payload.last_name || '').trim(),
        }
      : (() => {
          const parts = splitFullName(payload.full_name)
          return { first_name: parts.first_name, last_name: parts.last_name }
        })()

  return {
    ...names,
    mobile_number: String(payload.mobile_number || payload.phone || '').trim(),
    is_active: payload.is_active !== false,
  }
}

/** GET /api/auth/ops-admins/ */
export async function listOpsAdmins() {
  const data = await apiRequest('api/auth/ops-admins/', { auth: true })
  return asList(data).map(normalizeOpsAdmin)
}

/** POST /api/auth/ops-admins/ */
export async function createOpsAdmin(payload) {
  return normalizeOpsAdmin(
    await apiRequest('api/auth/ops-admins/', {
      auth: true,
      method: 'POST',
      body: JSON.stringify(createBody(payload)),
    }),
  )
}

/** GET /api/auth/ops-admins/{opsAdminId}/ */
export async function getOpsAdmin(opsAdminId) {
  return normalizeOpsAdmin(
    await apiRequest(`api/auth/ops-admins/${opsAdminId}/`, { auth: true }),
  )
}

/** PATCH /api/auth/ops-admins/{opsAdminId}/ */
export async function updateOpsAdmin(opsAdminId, payload) {
  return normalizeOpsAdmin(
    await apiRequest(`api/auth/ops-admins/${opsAdminId}/`, {
      auth: true,
      method: 'PATCH',
      body: JSON.stringify(updateBody(payload)),
    }),
  )
}

/** DELETE /api/auth/ops-admins/{opsAdminId}/ — soft delete */
export async function deleteOpsAdmin(opsAdminId) {
  return apiRequest(`api/auth/ops-admins/${opsAdminId}/`, {
    auth: true,
    method: 'DELETE',
  })
}
