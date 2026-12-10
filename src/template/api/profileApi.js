/** Accounts → Profile — GET/PUT /api/auth/profile/ */
import { apiRequest } from '../../api/client'

function unwrap(data) {
  return data?.user || data?.profile || data?.data || data || {}
}

export function normalizeProfile(raw) {
  const root = raw && typeof raw === 'object' ? raw : {}
  const user = unwrap(raw)
  const fullName =
    user.full_name ||
    [user.first_name, user.middle_name, user.last_name].filter(Boolean).join(' ') ||
    ''
  return {
    id: user.id ?? null,
    email: user.email || '',
    full_name: fullName,
    first_name: user.first_name || '',
    middle_name: user.middle_name || '',
    last_name: user.last_name || '',
    phone: user.phone || user.mobile_number || '',
    mobile_number: user.mobile_number || user.phone || '',
    address: user.address || '',
    instagram: root.instagram || user.instagram || '',
    twitter: root.twitter || user.twitter || '',
    linkedin: root.linkedin || user.linkedin || '',
    profile_pic:
      root.profile_pic ||
      user.profile_pic ||
      user.avatar ||
      user.profile_picture ||
      null,
    raw: user,
  }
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

/** GET /api/auth/profile/ — Accounts → Profile */
export async function getMyProfile() {
  const data = await apiRequest('api/auth/profile/', { auth: true })
  return normalizeProfile(data)
}

/**
 * PUT /api/auth/profile/ — Accounts → Profile
 * Accepts JSON fields, or FormData when profilePicFile is provided.
 */
export async function updateMyProfile(payload = {}) {
  const names =
    payload.first_name != null || payload.last_name != null
      ? {
          first_name: String(payload.first_name || '').trim(),
          middle_name: String(payload.middle_name || '').trim(),
          last_name: String(payload.last_name || '').trim(),
        }
      : splitFullName(payload.full_name)

  const fields = {
    ...names,
    email: String(payload.email || '').trim(),
    mobile_number: String(payload.mobile_number || payload.phone || '').trim(),
  }

  if (payload.address != null) fields.address = String(payload.address || '').trim()
  if (payload.instagram != null) fields.instagram = String(payload.instagram || '').trim()
  if (payload.twitter != null) fields.twitter = String(payload.twitter || '').trim()
  if (payload.linkedin != null) fields.linkedin = String(payload.linkedin || '').trim()

  const hasFile =
    typeof File !== 'undefined' && payload.profilePicFile instanceof File

  if (hasFile) {
    const formData = new FormData()
    Object.entries(fields).forEach(([key, value]) => {
      formData.append(key, value ?? '')
    })
    formData.append('profile_pic', payload.profilePicFile)
    const data = await apiRequest('api/auth/profile/', {
      auth: true,
      method: 'PUT',
      body: formData,
    })
    return normalizeProfile(data)
  }

  const data = await apiRequest('api/auth/profile/', {
    auth: true,
    method: 'PUT',
    body: JSON.stringify(fields),
  })
  return normalizeProfile(data)
}
