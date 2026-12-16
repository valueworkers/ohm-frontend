export const GST_NOT_APPL = 'na'

export const UOM_OPTIONS = [
  { value: 'PCS', label: 'Pcs' },
  { value: 'NOS', label: 'Nos' },
  { value: 'UNT', label: 'Unit' },
  { value: 'SET', label: 'Set' },
  { value: 'BOX', label: 'Box' },
  { value: 'PAC', label: 'Pack' },
  { value: 'HRS', label: 'Hour' },
  { value: 'DAY', label: 'Day' },
  { value: 'VST', label: 'Visits' },
  { value: 'OTH', label: 'Other' },
]

const UOM_BY_VALUE = Object.fromEntries(UOM_OPTIONS.map((u) => [u.value, u]))
const UOM_BY_LABEL = Object.fromEntries(
  UOM_OPTIONS.map((u) => [u.label.toLowerCase(), u]),
)

export const normalizeUom = (raw) => {
  const s = String(raw || '').trim()
  if (!s) return 'PCS'
  const upper = s.toUpperCase()
  if (UOM_BY_VALUE[upper]) return upper
  const byLabel = UOM_BY_LABEL[s.toLowerCase()]
  return byLabel?.value || 'PCS'
}

export const uomLabel = (raw) => {
  const code = normalizeUom(raw)
  return UOM_BY_VALUE[code]?.label || code
}

export const isManPowerLine = (ln = {}) =>
  Boolean(ln.onRequest) ||
  String(ln.category || ln.kind || '')
    .trim()
    .toLowerCase() === 'manpower'
