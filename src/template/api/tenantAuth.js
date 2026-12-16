import { apiRequest } from '../../api/client'
import { clearAuthStorage, readAuthSession, writeAuthSession } from '../../api/session'
import { getTenantHeaders, resolveCurrentTenantSlug } from '../../utils/tenantHeader'

function tenantRequest(path, options = {}) {
  const slug = resolveCurrentTenantSlug()
  if (!slug) {
    throw new Error('Tenant slug is missing. Open the site from My tenants first.')
  }

  return apiRequest(path, {
    ...options,
    headers: {
      ...getTenantHeaders(slug),
      ...options.headers,
    },
  })
}

export async function tenantLoginWithPassword({ username, password }) {
  return tenantRequest('api/auth/login/', {
    method: 'POST',
    body: JSON.stringify({
      username,
      method: 'password',
      password,
    }),
  })
}

export async function tenantRequestLoginOtp({ username }) {
  return tenantRequest('api/auth/request-otp/', {
    method: 'POST',
    body: JSON.stringify({
      username,
      purpose: 'login',
    }),
  })
}

export async function tenantLoginWithOtp({ username, otp }) {
  return tenantRequest('api/auth/login/', {
    method: 'POST',
    body: JSON.stringify({
      username,
      method: 'otp',
      otp,
    }),
  })
}

export async function tenantRequestPasswordResetOtp({ username }) {
  return tenantRequest('api/auth/request-otp/', {
    method: 'POST',
    body: JSON.stringify({
      username,
      purpose: 'password_reset',
    }),
  })
}

export async function tenantResetPassword({ username, otp, newPassword }) {
  return tenantRequest('api/auth/password-reset/', {
    method: 'POST',
    body: JSON.stringify({
      username,
      otp,
      new_password: newPassword,
    }),
  })
}

/** POST /api/auth/customers/ — Create customer (Public) */
export async function tenantSignupCustomer(payload = {}) {
  return tenantRequest('api/auth/customers/', {
    method: 'POST',
    body: JSON.stringify({
      email: String(payload.email || '').trim(),
      password: String(payload.password || ''),
      confirm_password: String(payload.confirm_password || payload.confirmPassword || ''),
      first_name: String(payload.first_name || '').trim(),
      middle_name: String(payload.middle_name || '').trim(),
      last_name: String(payload.last_name || '').trim(),
      mobile_number: String(payload.mobile_number || '').trim(),
      city: String(payload.city || '').trim(),
    }),
  })
}

function buildDisplayName(user) {
  if (!user || typeof user !== 'object') return ''
  const full = String(user.full_name || '').trim()
  if (full) return full
  return [user.first_name, user.middle_name, user.last_name]
    .map((part) => String(part || '').trim())
    .filter(Boolean)
    .join(' ')
}

/** Persist tokens for both platform session + template localStorage keys. */
export function saveTenantAuthSession(payload) {
  const access =
    payload?.tokens?.access ||
    payload?.access ||
    payload?.token ||
    payload?.access_token ||
    null

  const refresh =
    payload?.tokens?.refresh ||
    payload?.refresh ||
    payload?.refresh_token ||
    null

  const rawUser = payload?.user ?? null
  const role =
    rawUser?.primary_role ?? rawUser?.role ?? rawUser?.user_type ?? null
  const user = rawUser
    ? {
        ...rawUser,
        role,
        primary_role: rawUser.primary_role ?? role,
        user_type: rawUser.user_type || role,
        full_name: buildDisplayName(rawUser),
      }
    : null

  const tenantSchema =
    String(
      payload?.tenant_schema ||
        payload?.schema_name ||
        resolveCurrentTenantSlug() ||
        ''
    ).trim() || null

  writeAuthSession({
    message: payload?.message || '',
    current_schema: String(payload?.current_schema || '').trim() || null,
    tenant_schema: tenantSchema,
    schema_name: tenantSchema,
    user,
    access,
    refresh,
    tenant: {
      slug: tenantSchema || resolveCurrentTenantSlug(),
      schema_name: tenantSchema,
    },
  })

  if (access) localStorage.setItem('access_token', access)
  if (refresh) localStorage.setItem('refresh_token', refresh)
  if (user) localStorage.setItem('authUser', JSON.stringify(user))
  if (role) {
    localStorage.setItem('user_type', String(role))
  }
  localStorage.setItem(
    'authTokens',
    JSON.stringify({
      access_token: access,
      refresh_token: refresh,
    })
  )

  window.dispatchEvent(new Event('auth-changed'))
  return { user, access, refresh }
}

export function isTenantAuthenticated() {
  return Boolean(
    localStorage.getItem('access_token') || localStorage.getItem('authUser')
  )
}

/** POST /api/auth/logout/ — body: { refresh } */
export async function tenantLogout({ refresh } = {}) {
  const token =
    refresh ||
    localStorage.getItem('refresh_token') ||
    readAuthSession()?.refresh ||
    null
  if (!token) return null

  return tenantRequest('api/auth/logout/', {
    method: 'POST',
    auth: true,
    body: JSON.stringify({ refresh: token }),
  })
}

/** POST /api/auth/change-password/ — body: { old_password, new_password } */
export async function tenantChangePassword({ oldPassword, newPassword } = {}) {
  return tenantRequest('api/auth/change-password/', {
    method: 'POST',
    auth: true,
    body: JSON.stringify({
      old_password: String(oldPassword || ''),
      new_password: String(newPassword || ''),
    }),
  })
}

/** Clear template + platform auth keys after logout / password change. */
export function clearTenantAuthLocal() {
  clearAuthStorage()
  localStorage.removeItem('authUser')
  localStorage.removeItem('authTokens')
  localStorage.removeItem('access_token')
  localStorage.removeItem('refresh_token')
  localStorage.removeItem('user_type')
  window.dispatchEvent(new Event('auth-changed'))
}
