import { apiRequest } from './client'

/**
 * Accounts → Owner (Apidog)
 * Canonical tenant paths: /api/auth/owner/
 * - GET/POST /api/auth/owner/                 List owners / Add co-owner
 * - GET/PATCH/PUT/DELETE /api/auth/owner/{id}/
 * - GET/PATCH /api/auth/owner/me/
 *
 * Add co-owner body (OAS example):
 * { email, first_name, middle_name, last_name, mobile_number }
 */

function asList(data) {
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.results)) return data.results
  if (Array.isArray(data?.owners)) return data.owners
  if (Array.isArray(data?.co_owners)) return data.co_owners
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

function ownerWriteBody(payload = {}) {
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
    ...names,
    mobile_number: String(
      payload.mobile_number || payload.phone || ''
    ).trim(),
  }
}

export function normalizeOwner(raw = {}) {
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
  }
}

/** GET /api/auth/owner/me/ */
export async function getOwnerMe() {
  return normalizeOwner(await apiRequest('api/auth/owner/me/', { auth: true }))
}

/** PATCH /api/auth/owner/me/ */
export async function updateOwnerMe(payload) {
  return normalizeOwner(
    await apiRequest('api/auth/owner/me/', {
      auth: true,
      method: 'PATCH',
      body: JSON.stringify(ownerWriteBody(payload)),
    })
  )
}

/** GET /api/auth/owner/ — List owners */
export async function listOwners() {
  const data = await apiRequest('api/auth/owner/', { auth: true })
  return asList(data).map(normalizeOwner)
}

/** POST /api/auth/owner/ — Add co-owner */
export async function createOwner(payload) {
  return normalizeOwner(
    await apiRequest('api/auth/owner/', {
      auth: true,
      method: 'POST',
      body: JSON.stringify(ownerWriteBody(payload)),
    })
  )
}

export const addCoOwner = createOwner

/** GET /api/auth/owner/{owner_id}/ */
export async function getOwner(ownerId) {
  return normalizeOwner(
    await apiRequest(`api/auth/owner/${ownerId}/`, { auth: true })
  )
}

/** PATCH /api/auth/owner/{owner_id}/ */
export async function updateOwner(ownerId, payload) {
  return normalizeOwner(
    await apiRequest(`api/auth/owner/${ownerId}/`, {
      auth: true,
      method: 'PATCH',
      body: JSON.stringify(ownerWriteBody(payload)),
    })
  )
}

/** PUT /api/auth/owner/{owner_id}/ */
export async function putOwner(ownerId, payload) {
  return normalizeOwner(
    await apiRequest(`api/auth/owner/${ownerId}/`, {
      auth: true,
      method: 'PUT',
      body: JSON.stringify(ownerWriteBody(payload)),
    })
  )
}

/** DELETE /api/auth/owner/{owner_id}/ — soft delete */
export async function deleteOwner(ownerId) {
  return apiRequest(`api/auth/owner/${ownerId}/`, {
    auth: true,
    method: 'DELETE',
  })
}
