import { apiRequest } from './client'
import { compressImage } from '../utils/compressImage'
import { readAuthSession } from './session'
import { resolveCurrentTenantSlug } from '../utils/tenantHeader'

function pickPrimaryContact(group) {
  if (group && typeof group === 'object') {
    const primary = String(group.primary || '').trim()
    if (primary) return primary
  }
  return ''
}

export function getMyTenantContactEmail(tenant) {
  if (!tenant || typeof tenant !== 'object') return ''
  return (
    pickPrimaryContact(tenant.contact_emails) ||
    String(tenant.contact_email || tenant.email || '').trim()
  )
}

export function getMyTenantContactPhone(tenant) {
  if (!tenant || typeof tenant !== 'object') return ''
  return (
    pickPrimaryContact(tenant.contact_phones) ||
    String(tenant.contact_phone || tenant.phone || '').trim()
  )
}

export function normalizeMyTenant(tenant) {
  if (!tenant || typeof tenant !== 'object') return tenant
  const contact_email = getMyTenantContactEmail(tenant)
  const contact_phone = getMyTenantContactPhone(tenant)
  const subscriptions = Array.isArray(tenant.subscriptions)
    ? tenant.subscriptions
    : []
  const owners = Array.isArray(tenant.owners) ? tenant.owners : []
  const modules = Array.isArray(tenant.modules) ? tenant.modules : []
  const tags = Array.isArray(tenant.tags) ? tenant.tags : []
  return {
    ...tenant,
    slug: tenant.slug || tenant.schema_name || null,
    contact_email,
    contact_phone,
    contact_emails: tenant.contact_emails || {
      primary: contact_email,
      secondary: '',
      tertiary: '',
    },
    contact_phones: tenant.contact_phones || {
      primary: contact_phone,
      secondary: '',
      tertiary: '',
    },
    subscriptions,
    owners,
    modules,
    tags,
    plan_name:
      subscriptions[0]?.plan_name ||
      tenant.plan_name ||
      tenant.requested_plan_name ||
      '',
  }
}

function asList(data) {
  let rows = []
  if (Array.isArray(data)) rows = data
  else if (Array.isArray(data?.results)) rows = data.results
  else if (Array.isArray(data?.tenants)) rows = data.tenants
  else if (Array.isArray(data?.data)) rows = data.data
  else if (
    data &&
    typeof data === 'object' &&
    (data.id != null || data.slug || data.schema_name || data.name)
  ) {
    rows = [data]
  }
  return rows.map(normalizeMyTenant)
}

function buildUpdatePayload(fields) {
  const tags = Array.isArray(fields.tags)
    ? fields.tags
    : String(fields.tags || '')
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean)

  const contactEmail = String(fields.contact_email || '').trim()
  const contactPhone = String(fields.contact_phone || '').trim()
  const contactEmails = fields.contact_emails || {
    primary: contactEmail,
    secondary: String(fields.contact_email_secondary || '').trim(),
    tertiary: String(fields.contact_email_tertiary || '').trim(),
  }
  const contactPhones = fields.contact_phones || {
    primary: contactPhone,
    secondary: String(fields.contact_phone_secondary || '').trim(),
    tertiary: String(fields.contact_phone_tertiary || '').trim(),
  }

  return {
    name: String(fields.name || '').trim(),
    contact_email: contactEmail || String(contactEmails.primary || '').trim(),
    contact_phone: contactPhone || String(contactPhones.primary || '').trim(),
    contact_emails: {
      primary: String(contactEmails.primary || contactEmail || '').trim(),
      secondary: String(contactEmails.secondary || '').trim(),
      tertiary: String(contactEmails.tertiary || '').trim(),
    },
    contact_phones: {
      primary: String(contactPhones.primary || contactPhone || '').trim(),
      secondary: String(contactPhones.secondary || '').trim(),
      tertiary: String(contactPhones.tertiary || '').trim(),
    },
    timezone: String(fields.timezone || '').trim(),
    default_currency: String(fields.default_currency || '').trim(),
    tags,
  }
}

/** Prefer login `tenant_schema`, then host/path slug. */
function resolveMyTenantHeaderSlug() {
  const session = readAuthSession()
  return (
    String(session?.tenant_schema || '').trim() ||
    String(session?.schema_name || '').trim() ||
    String(session?.tenant?.slug || '').trim() ||
    resolveCurrentTenantSlug() ||
    null
  )
}

/**
 * My tenants API: send X-Tenant from login `tenant_schema` (e.g. "trust").
 */
function ownerPortalOpts(extra = {}) {
  const slug = resolveMyTenantHeaderSlug()
  return {
    auth: true,
    ...(slug ? { tenantSlug: slug } : { omitTenant: true }),
    ...extra,
  }
}

export async function listMyTenants() {
  const data = await apiRequest('api/platform/my/tenants/', ownerPortalOpts())
  return asList(data)
}

export async function getMyTenant(tenantId) {
  if (tenantId == null || tenantId === '') {
    const data = await apiRequest('api/platform/my/tenants/', ownerPortalOpts())
    return normalizeMyTenant(data)
  }
  const data = await apiRequest(
    `api/platform/my/tenants/${tenantId}/`,
    ownerPortalOpts()
  )
  return normalizeMyTenant(data)
}

export async function updateMyTenant(tenantId, fields) {
  const hasLogo = fields.logo instanceof File
  const payload = buildUpdatePayload(fields)
  const path =
    tenantId == null || tenantId === ''
      ? 'api/platform/my/tenants/'
      : `api/platform/my/tenants/${tenantId}/`

  if (hasLogo) {
    const body = new FormData()
    body.append('name', payload.name)
    body.append('contact_email', payload.contact_email)
    body.append('contact_phone', payload.contact_phone)
    body.append('contact_emails', JSON.stringify(payload.contact_emails))
    body.append('contact_phones', JSON.stringify(payload.contact_phones))
    body.append('timezone', payload.timezone)
    body.append('default_currency', payload.default_currency)
    body.append('tags', JSON.stringify(payload.tags))

    const logo = await compressImage(fields.logo, {
      maxWidth: 800,
      maxHeight: 800,
      quality: 0.8,
      maxBytes: 200 * 1024,
    })
    body.append('logo', logo)

    return normalizeMyTenant(
      await apiRequest(
        path,
        ownerPortalOpts({
          method: 'PATCH',
          body,
        })
      )
    )
  }

  return normalizeMyTenant(
    await apiRequest(
      path,
      ownerPortalOpts({
        method: 'PATCH',
        body: JSON.stringify(payload),
      })
    )
  )
}

export async function activateMyTenant(tenantId) {
  const path =
    tenantId == null || tenantId === ''
      ? 'api/platform/my/tenants/activate/'
      : `api/platform/my/tenants/${tenantId}/activate/`

  return apiRequest(
    path,
    ownerPortalOpts({
      method: 'POST',
    })
  )
}
