import axios from 'axios'
import { getCareBaseUrl } from '../utils/axiosConfig'

const asList = (data) => {
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.results)) return data.results
  if (Array.isArray(data?.data?.results)) return data.data.results
  if (Array.isArray(data?.data)) return data.data
  return []
}

const authHeaders = (withJson = false) => {
  const accessToken = localStorage.getItem('access_token')
  if (!accessToken) throw new Error('Please log in to continue.')
  const headers = {
    Authorization: `Bearer ${accessToken}`,
    Accept: 'application/json',
  }
  if (withJson) headers['Content-Type'] = 'application/json'
  return headers
}

/**
 * Home booking option services
 * GET /api/catalog/public-services/service_dropdown/?service_type=IN_HOUSE|CLIENT_SIDE|OPD
 */
export async function fetchPublicServiceDropdown(serviceType) {
  const params = {}
  const type = String(serviceType || '').trim()
  if (type) params.service_type = type
  const { data } = await axios.get(
    `${getCareBaseUrl()}/api/catalog/public-services/service_dropdown/`,
    {
      headers: { Accept: 'application/json' },
      params,
    },
  )
  return asList(data).map((row) => ({
    ...row,
    id: row.id ?? row.value ?? row.service_id,
    name: row.name || row.label || row.title || '',
  })).filter((s) => s.id != null && s.id !== '')
}

/**
 * Packages for a service or venue.
 * Prefer by_belongs_to (used by admin Location & Package); fall back to packages list filters.
 * GET /api/billing/packages/by_belongs_to/?entity=service|Venue&id=
 * GET /api/billing/packages/?object_id=&package_type=&is_active=true
 */
export async function fetchPackagesByBelongsTo({
  entity,
  id,
  packageType,
} = {}) {
  const headers = authHeaders()
  const objectId = id
  if (objectId == null || objectId === '') return []

  const entityName = String(entity || 'service')
  const entityCandidates = Array.from(
    new Set([
      entityName,
      entityName.toLowerCase() === 'venue' ? 'Venue' : null,
      entityName === 'Venue' ? 'venue' : null,
      entityName.toLowerCase() === 'service' ? 'service' : null,
    ].filter(Boolean)),
  )

  for (const candidate of entityCandidates) {
    try {
      const { data } = await axios.get(
        `${getCareBaseUrl()}/api/billing/packages/by_belongs_to/`,
        {
          headers,
          params: {
            entity: candidate,
            id: objectId,
          },
        },
      )
      const list = asList(data)
      if (list.length > 0) return list
      // Empty is valid for this entity spelling; still try fallbacks below.
      if (candidate === entityCandidates[entityCandidates.length - 1]) {
        // continue to list endpoint fallback
      }
    } catch (err) {
      const status = err?.response?.status
      // Retry other spellings / list fallback for missing route or bad entity.
      if (status && ![400, 404, 405].includes(status)) throw err
    }
  }

  const params = {
    object_id: objectId,
    is_active: true,
  }
  const pkgType = String(packageType || '').trim()
  if (pkgType) params.package_type = pkgType

  const { data } = await axios.get(`${getCareBaseUrl()}/api/billing/packages/`, {
    headers,
    params,
  })
  return asList(data)
}

/**
 * GET /api/billing/availability/?patient_id=&month=&year=
 */
export async function fetchPatientAvailability({ patientId, month, year }) {
  const { data } = await axios.get(`${getCareBaseUrl()}/api/billing/availability/`, {
    headers: authHeaders(),
    params: {
      patient_id: patientId,
      month,
      year,
    },
  })
  return data
}

/**
 * POST /api/billing/bookings/
 */
export async function createBillingBooking(payload) {
  const { data } = await axios.post(
    `${getCareBaseUrl()}/api/billing/bookings/`,
    payload,
    { headers: authHeaders(true) },
  )
  return data
}

/**
 * POST /api/billing/payments/upfront-payment/
 * Requires primary_order_id
 */
export async function submitUpfrontPayment({
  primary_order_id,
  amount,
  method,
  reference,
  paid_date,
}) {
  const { data } = await axios.post(
    `${getCareBaseUrl()}/api/billing/payments/upfront-payment/`,
    {
      primary_order_id: Number(primary_order_id),
      amount: Number(amount).toFixed(2),
      method,
      reference: String(reference || 'upfront-payment').trim() || 'upfront-payment',
      paid_date,
    },
    { headers: authHeaders(true) },
  )
  return data
}
