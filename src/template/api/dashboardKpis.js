/**
 * GET /api/analytics/dashboard-kpis/?period=&start_date=&end_date=
 */
import api from './axiosClient'

const cleanParams = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v != null),
  )

const num = (v) => {
  if (v == null || v === '') return 0
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}

/** UI metric key → possible API field names (snake_case / camelCase). */
const FIELD_ALIASES = {
  newStaffOnboarded: [
    'new_staff_onboarded',
    'newStaffOnboarded',
    'new_staff',
    'staff_onboarded',
  ],
  newCustomersOnboarded: [
    'new_customers_onboarded',
    'newCustomersOnboarded',
    'new_customers',
    'customers_onboarded',
    'active_patients',
  ],
  bookingsCreated: ['bookings_created', 'bookingsCreated', 'created_bookings'],
  bookingsFulfilled: [
    'bookings_fulfilled',
    'bookingsFulfilled',
    'fulfilled_bookings',
  ],
  bookingsPreclosed: [
    'bookings_preclosed',
    'bookingsPreclosed',
    'preclosed_bookings',
  ],
  amountCollected: [
    'amount_collected',
    'amountCollected',
    'revenue',
    'total_collected',
  ],
  staffPayout: ['staff_payout', 'staffPayout', 'payout_amount'],
  spendOther: [
    'spend_other',
    'spendOther',
    'spend_other_than_staff_payout',
    'other_spend',
  ],
  staffAbsent: ['staff_absent', 'staffAbsent', 'absent_staff'],
}

function pickField(source, aliases) {
  if (!source || typeof source !== 'object') return 0
  for (const key of aliases) {
    if (source[key] != null && source[key] !== '') return num(source[key])
  }
  return 0
}

function unwrapKpiPayload(data) {
  if (!data || typeof data !== 'object') return {}
  if (data.kpis && typeof data.kpis === 'object') return data.kpis
  if (data.metrics && typeof data.metrics === 'object') return data.metrics
  if (data.data && typeof data.data === 'object' && !Array.isArray(data.data)) {
    return unwrapKpiPayload(data.data)
  }
  if (data.results && typeof data.results === 'object' && !Array.isArray(data.results)) {
    return data.results
  }
  return data
}

/** Normalize API row → UI metric keys used by Kpis.jsx */
export function normalizeDashboardKpis(raw) {
  const source = unwrapKpiPayload(raw)
  const out = {}
  for (const [uiKey, aliases] of Object.entries(FIELD_ALIASES)) {
    out[uiKey] = pickField(source, aliases)
  }
  return out
}

/**
 * @param {{ period: string, startDate: string, endDate: string }} opts
 * period: daily | weekly | monthly | quarterly | yearly
 */
export async function fetchDashboardKpis({
  period,
  startDate,
  endDate,
  tenantSlug,
} = {}) {
  const params = cleanParams({
    period: String(period || '').trim().toLowerCase(),
    start_date: startDate,
    end_date: endDate,
  })
  const { data } = await api.get('api/analytics/dashboard-kpis/', { params })
  return normalizeDashboardKpis(data)
}

/**
 * Fetch one KPI row per date range (for cards + breakdown table).
 * @param {Array<{ from: string, to: string }>} ranges
 * @param {string} period
 */
export async function fetchDashboardKpiStats(ranges = [], period = 'monthly') {
  const list = Array.isArray(ranges) ? ranges : []
  if (list.length === 0) return []

  return Promise.all(
    list.map(({ from, to }) =>
      fetchDashboardKpis({
        period,
        startDate: from,
        endDate: to,
      }),
    ),
  )
}
