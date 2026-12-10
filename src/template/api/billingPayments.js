import axios from 'axios'
import { getCareBaseUrl } from '../utils/axiosConfig'

const money2 = (value) => {
  const n = Number(value)
  return (Number.isFinite(n) ? n : 0).toFixed(2)
}

const jsonHeaders = () => {
  const accessToken = localStorage.getItem('access_token')
  if (!accessToken) throw new Error('Please log in to continue.')
  return {
    Authorization: `Bearer ${accessToken}`,
    Accept: 'application/json',
    'Content-Type': 'application/json',
  }
}

const authHeaders = () => {
  const accessToken = localStorage.getItem('access_token')
  if (!accessToken) throw new Error('Please log in to continue.')
  return {
    Authorization: `Bearer ${accessToken}`,
    Accept: 'application/json',
  }
}

const cleanParams = (params = {}) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v != null))

/** Dropdown option: keep API `name` so labels are never bare IDs. */
export const normalizePatientDropdownOption = (pat = {}, idx = 0) => {
  const id = pat.id ?? pat.patient_id ?? `p_${idx}`
  const name =
    pat.name ||
    pat.full_name ||
    pat.patient_name ||
    [pat.first_name, pat.last_name].filter(Boolean).join(' ').trim() ||
    `Patient #${id}`
  const uid = pat.user_id || pat.customer_id
  return {
    id,
    label: uid ? `${name} (Customer ID: ${uid})` : name,
    name,
  }
}

const formatDateOnlyCompact = (value) => {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

const formatAmountPlain = (amount) => {
  const n = Number(amount)
  const safe = Number.isFinite(n) ? n : 0
  return safe.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** Match OHM invoice dropdown label. */
export const normalizeInvoiceDropdownOption = (inv = {}, idx = 0) => {
  const invoiceId = inv.id ?? inv.invoice_id ?? `inv_${idx}`
  const invoiceNo = inv.invoice_number || `Invoice #${invoiceId}`
  const patientName = inv.patient_name ? ` — ${inv.patient_name}` : ''
  const start = formatDateOnlyCompact(inv.period_start)
  const end = formatDateOnlyCompact(inv.period_end)
  const period = start && end ? ` (${start} to ${end})` : ''
  const hasTotal = inv.total_amount != null && inv.total_amount !== ''
  const total = hasTotal ? ` | Total: ₹${formatAmountPlain(inv.total_amount)}` : ''
  return {
    id: invoiceId,
    label: `${invoiceNo}${patientName}${period}${total}`,
  }
}

/**
 * Collections → Add Payment
 * POST /api/billing/payments/create-unmapped/
 */
export async function createUnmappedPayment({
  amount,
  method,
  paid_date,
  reference = '',
  patient_id,
  is_verified = true,
}) {
  const payload = {
    amount: money2(amount),
    method,
    paid_date: String(paid_date || '').replace('T', ' '),
    is_verified: Boolean(is_verified),
    reference: reference == null ? '' : String(reference),
  }
  if (patient_id != null && patient_id !== '') {
    payload.patient_id = Number(patient_id)
  }

  const { data } = await axios.post(
    `${getCareBaseUrl()}/api/billing/payments/create-unmapped/`,
    payload,
    { headers: jsonHeaders() },
  )
  return data
}

/**
 * Analytics → Unmapped Payments
 * GET /api/billing/payments/unmapped-payments/?page=&page_size=
 */
export async function fetchUnmappedPayments({ url, params } = {}) {
  const config = { headers: authHeaders() }

  if (url) {
    const { data } = await axios.get(url, config)
    return data
  }

  const query = cleanParams({
    page: 1,
    page_size: 40,
    ...(params || {}),
  })

  const { data } = await axios.get(`${getCareBaseUrl()}/api/billing/payments/unmapped-payments/`, {
    ...config,
    params: query,
  })
  return data
}

/**
 * GET /api/billing/patients/patient_dropdown/?search=
 */
export async function fetchBillingPatientsDropdown({ search = '', signal } = {}) {
  const params = cleanParams({ search: String(search || '').trim() })
  const { data } = await axios.get(`${getCareBaseUrl()}/api/billing/patients/patient_dropdown/`, {
    headers: authHeaders(),
    params: Object.keys(params).length ? params : undefined,
    signal,
  })
  const raw = Array.isArray(data) ? data : Array.isArray(data?.results) ? data.results : []
  return raw.map(normalizePatientDropdownOption)
}

/**
 * GET /api/billing/invoices/dropdown/?patient=&search=
 */
export async function fetchBillingInvoicesDropdown({ patient, search = '', signal } = {}) {
  const params = cleanParams({
    patient: patient != null && patient !== '' ? String(patient) : undefined,
    search: String(search || '').trim() || undefined,
  })
  const { data } = await axios.get(`${getCareBaseUrl()}/api/billing/invoices/dropdown/`, {
    headers: authHeaders(),
    params: Object.keys(params).length ? params : undefined,
    signal,
  })
  const raw = Array.isArray(data) ? data : Array.isArray(data?.results) ? data.results : []
  return raw.map(normalizeInvoiceDropdownOption)
}

/**
 * PATCH /api/billing/payments/bulk-map-payments/
 * Body = array of { id, patient, invoice, amount? }
 */
export async function bulkMapPayments(mappings) {
  const { data } = await axios.patch(
    `${getCareBaseUrl()}/api/billing/payments/bulk-map-payments/`,
    mappings,
    { headers: jsonHeaders() },
  )
  return data
}
