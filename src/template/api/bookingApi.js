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
  const typedList = asList(data)
  if (typedList.length > 0 || !pkgType) return typedList

  // Typed filter empty — retry without package_type so OPD/IN_HOUSE mismatches still surface packages
  const { data: untypedData } = await axios.get(`${getCareBaseUrl()}/api/billing/packages/`, {
    headers,
    params: {
      object_id: objectId,
      is_active: true,
    },
  })
  return asList(untypedData)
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

/**
 * Contact bookings (no-package service requests)
 * POST /api/billing/contact-bookings/
 * Body: { patient, service, address, start_date, end_date, description }
 */
export async function createContactBooking(payload = {}) {
  const { data } = await axios.post(
    `${getCareBaseUrl()}/api/billing/contact-bookings/`,
    {
      patient: Number(payload.patient),
      service: Number(payload.service),
      address: String(payload.address || '').trim(),
      start_date: String(payload.start_date || '').trim(),
      end_date: String(payload.end_date || '').trim(),
      description: String(payload.description || '').trim(),
    },
    { headers: authHeaders(true) },
  )
  return data
}

/** GET /api/billing/contact-bookings/ */
export async function listContactBookings(params = {}) {
  const { data } = await axios.get(`${getCareBaseUrl()}/api/billing/contact-bookings/`, {
    headers: authHeaders(),
    params,
  })
  return data
}

/** GET /api/billing/contact-bookings/{id}/ */
export async function getContactBooking(contactBookingId) {
  const { data } = await axios.get(
    `${getCareBaseUrl()}/api/billing/contact-bookings/${contactBookingId}/`,
    { headers: authHeaders() },
  )
  return data
}

/** PATCH /api/billing/contact-bookings/{id}/ */
export async function updateContactBooking(contactBookingId, payload) {
  const { data } = await axios.patch(
    `${getCareBaseUrl()}/api/billing/contact-bookings/${contactBookingId}/`,
    payload,
    { headers: authHeaders(true) },
  )
  return data
}

/** DELETE /api/billing/contact-bookings/{id}/ */
export async function deleteContactBooking(contactBookingId) {
  const { data } = await axios.delete(
    `${getCareBaseUrl()}/api/billing/contact-bookings/${contactBookingId}/`,
    { headers: authHeaders() },
  )
  return data
}
