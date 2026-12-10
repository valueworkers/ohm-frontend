/** Content → Contacts — /api/content/contacts/ */
import { apiRequest } from '../../api/client'
import { formatSitePhoneDisplay } from '../constants/siteContact'

export const CONTENT_CONTACTS_PATH = 'api/content/contacts/'
export const CONTACTS_UPDATED_EVENT = 'faq-contacts-updated'

const SUPPORT_PLATFORMS = new Set(['other', 'phone'])

const asList = (data) => {
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.results)) return data.results
  if (Array.isArray(data?.data?.results)) return data.data.results
  if (Array.isArray(data?.data)) return data.data
  if (data && typeof data === 'object' && (data.mobile_number || data.email || data.url || data.id)) {
    return [data]
  }
  return []
}

const unwrap = (data) => data?.data || data

const normalizeTelHref = (phone) => {
  const digits = String(phone || '').replace(/\D/g, '')
  return digits ? `tel:+${digits.startsWith('91') ? digits : `91${digits}`}` : ''
}

const normalizeWhatsAppHref = (phone) => {
  const digits = String(phone || '').replace(/\D/g, '')
  if (!digits) return ''
  const withCountry = digits.startsWith('91') ? digits : `91${digits}`
  return `https://wa.me/${withCountry}`
}

export const formatMobileNumber = (phone) => {
  const digits = String(phone || '').replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('91') && digits.length >= 12) return `+${digits}`
  const local = digits.slice(-10)
  return local ? `+91${local}` : ''
}

export const phoneDigitsFromValue = (phone) => {
  const digits = String(phone || '').replace(/\D/g, '')
  if (!digits) return ''
  return digits.slice(-10)
}

export const normalizePlatformValue = (value) => {
  const raw = String(value || '').trim().toLowerCase()
  if (raw === 'x' || raw === 'twitter/x') return 'twitter'
  if (raw === 'qoura') return 'quora'
  if (raw === 'phone') return 'phone'
  return raw || 'other'
}

const isHttpUrl = (url) => {
  const value = String(url || '').trim().toLowerCase()
  return value.startsWith('http://') || value.startsWith('https://')
}

const isTelUrl = (url) => String(url || '').trim().toLowerCase().startsWith('tel:')

export const isSupportContactRow = (item) => {
  const platform = normalizePlatformValue(item?.platform)
  const hasContactFields = Boolean(item?.mobile_number || item?.email)
  if (!hasContactFields) return false
  if (!SUPPORT_PLATFORMS.has(platform)) return false
  const url = String(item?.url || '').trim()
  return !url || isTelUrl(url)
}

export const isSocialContactRow = (item) => isHttpUrl(item?.url)

export const normalizeContactEntry = (row = {}) => ({
  id: row.id ?? null,
  display_name: String(row.display_name || '').trim(),
  mobile_number: String(row.mobile_number || '').trim(),
  email: String(row.email || '').trim(),
  platform: normalizePlatformValue(row.platform),
  url: String(row.url || '').trim(),
  created_at: row.created_at || '',
  updated_at: row.updated_at || '',
  raw: row,
})

export const emptyFaqContactsView = () => ({
  displayName: '',
  phone: '',
  phoneDisplay: '',
  phoneTel: '',
  whatsappUrl: '',
  email: '',
  socialLinks: [],
})

export const mapContactsToView = (payload) => {
  const list = asList(payload).map(normalizeContactEntry)
  const support = list.find((item) => isSupportContactRow(item)) || null
  const socialLinks = list
    .filter((item) => isSocialContactRow(item))
    .map((item) => ({
      id: item.id ?? null,
      displayName: item.display_name,
      platform: item.platform,
      url: item.url,
    }))
    .filter((item) => item.url)

  const phone = support?.mobile_number || ''
  const email = support?.email || ''
  const phoneTel = phone ? normalizeTelHref(phone) : ''
  const whatsappUrl = phone ? normalizeWhatsAppHref(phone) : ''

  return {
    displayName: support?.display_name || '',
    phone,
    phoneDisplay: phone ? formatSitePhoneDisplay(phone) : '',
    phoneTel,
    whatsappUrl,
    email,
    socialLinks,
  }
}

let contactsCache = null
let contactsInflight = null

export const invalidateContactsCache = () => {
  contactsCache = null
}

export const notifyContactsUpdated = () => {
  invalidateContactsCache()
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(CONTACTS_UPDATED_EVENT))
  }
}

/** GET /api/content/contacts/ */
export async function listContacts({ platform = '', search = '', ordering = 'display_name', useCache = false } = {}) {
  if (useCache && contactsCache) return contactsCache

  const params = new URLSearchParams()
  if (platform) params.set('platform', platform)
  if (search) params.set('search', search)
  if (ordering) params.set('ordering', ordering)
  const query = params.toString()
  const path = query ? `${CONTENT_CONTACTS_PATH}?${query}` : CONTENT_CONTACTS_PATH
  const data = await apiRequest(path, { auth: true })
  const rows = asList(data).map(normalizeContactEntry)
  contactsCache = rows
  return rows
}

/** Public surfaces (home/nav) — same list, Bearer optional if logged out */
export async function fetchPublicContacts({ force = false } = {}) {
  if (!force && contactsCache) {
    return mapContactsToView(contactsCache)
  }
  if (!force && contactsInflight) return contactsInflight

  contactsInflight = listContacts({ ordering: '-created_at' })
    .then((rows) => {
      const view = mapContactsToView(rows)
      return view
    })
    .catch(() => emptyFaqContactsView())
    .finally(() => {
      contactsInflight = null
    })

  return contactsInflight
}

/** POST /api/content/contacts/ */
export async function createContact(payload) {
  const body = {
    display_name: String(payload.display_name || '').trim(),
    mobile_number: String(payload.mobile_number || '').trim(),
    email: String(payload.email || '').trim(),
    platform: String(payload.platform || 'other').trim().toLowerCase(),
  }
  const url = String(payload.url || '').trim()
  if (url) body.url = url

  const data = await apiRequest(CONTENT_CONTACTS_PATH, {
    auth: true,
    method: 'POST',
    body: JSON.stringify(body),
  })
  notifyContactsUpdated()
  return normalizeContactEntry(unwrap(data))
}

/** PATCH /api/content/contacts/:id/ */
export async function updateContact(contactId, payload) {
  const id = String(contactId || '').trim()
  if (!id) throw new Error('Contact id is required.')
  const body = {}
  if (payload.display_name != null) body.display_name = String(payload.display_name).trim()
  if (payload.mobile_number != null) body.mobile_number = String(payload.mobile_number).trim()
  if (payload.email != null) body.email = String(payload.email).trim()
  if (payload.platform != null) body.platform = String(payload.platform).trim().toLowerCase()
  if (payload.url != null && String(payload.url).trim()) {
    body.url = String(payload.url).trim()
  }

  const data = await apiRequest(`${CONTENT_CONTACTS_PATH}${encodeURIComponent(id)}/`, {
    auth: true,
    method: 'PATCH',
    body: JSON.stringify(body),
  })
  notifyContactsUpdated()
  return normalizeContactEntry(unwrap(data))
}

/** DELETE /api/content/contacts/:id/ */
export async function deleteContact(contactId) {
  const id = String(contactId || '').trim()
  if (!id) throw new Error('Contact id is required.')
  await apiRequest(`${CONTENT_CONTACTS_PATH}${encodeURIComponent(id)}/`, {
    auth: true,
    method: 'DELETE',
  })
  notifyContactsUpdated()
  return { id }
}

export function buildSupportContactPayload({ displayName, phone, email, platform = 'other' }) {
  return {
    display_name: String(displayName || '').trim(),
    mobile_number: formatMobileNumber(phone),
    email: String(email || '').trim(),
    platform: String(platform || 'other').trim().toLowerCase(),
  }
}

export function buildSocialContactPayload({
  displayName,
  platform,
  url,
  mobileNumber = '',
  email = '',
}) {
  const mobile_number = formatMobileNumber(mobileNumber) || String(mobileNumber || '').trim()
  return {
    display_name: String(displayName || '').trim(),
    mobile_number,
    email: String(email || '').trim(),
    platform: normalizePlatformValue(platform),
    url: String(url || '').trim(),
  }
}
