import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { FiDownload, FiFileText, FiPlus, FiSearch, FiTrash2, FiX } from 'react-icons/fi'
import { fetchCatalogResources } from '../../api/catalog'
import { fetchPatients, patientFullName } from '../../api/patients'
import { formatPriceRange, getProduct, listProducts } from '../../api/products'
import { resolveCurrentTenantSlug } from '../../../utils/tenantHeader'
import { useTenant } from '../../tenantContext'
import { downloadExcelTable } from '../../utils/exportExcel'
import { normalizeUom, UOM_OPTIONS, uomLabel } from '../../utils/gstLines'
import { btnPrimary, btnSecondary, fieldClass, labelClass } from '../../utils/ui'
import InvoiceDocumentPreview from '../wix-ui/InvoiceDocumentPreview'
import Modal from '../wix-ui/Modal'

const SearchPick = ({
  id,
  label,
  items,
  value,
  onChange,
  getLabel,
  getHint,
  placeholder = 'Search patient…',
  hasMore = false,
  loadingMore = false,
  onReachEnd,
  onQueryChange,
}) => {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [menuPos, setMenuPos] = useState(null)
  const loadingLock = useRef(false)
  const anchorRef = useRef(null)
  const selected = items.find((i) => String(i.id) === String(value))
  const serverDriven = typeof onReachEnd === 'function' || typeof onQueryChange === 'function'

  const filtered = useMemo(() => {
    if (serverDriven) return items
    const needle = q.trim().toLowerCase()
    if (!needle) return items.slice(0, 80)
    return items
      .filter((item) => {
        const hay = [
          getLabel(item),
          getHint?.(item),
          item?.patient_id,
          item?.phone,
          item?.email,
          item?.locality,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        return hay.includes(needle)
      })
      .slice(0, 100)
  }, [items, q, getLabel, getHint, serverDriven])

  useEffect(() => {
    if (!onQueryChange) return undefined
    const t = window.setTimeout(() => onQueryChange(q), 300)
    return () => window.clearTimeout(t)
  }, [q, onQueryChange])

  useEffect(() => {
    loadingLock.current = false
  }, [loadingMore, items.length])

  useLayoutEffect(() => {
    if (!open) {
      setMenuPos(null)
      return undefined
    }
    const update = () => {
      const el = anchorRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const spaceBelow = window.innerHeight - rect.bottom
      const openUp = spaceBelow < 180 && rect.top > spaceBelow
      const maxH = Math.min(200, Math.max(120, openUp ? rect.top - 12 : spaceBelow - 12))
      setMenuPos({
        top: openUp ? undefined : rect.bottom + 4,
        bottom: openUp ? window.innerHeight - rect.top + 4 : undefined,
        left: rect.left,
        width: rect.width,
        maxHeight: maxH,
      })
    }
    update()
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
    }
  }, [open, filtered.length])

  const maybeLoadMore = useCallback(
    (el) => {
      if (!onReachEnd || !hasMore || loadingMore || loadingLock.current || !el) return
      const nearEnd = el.scrollTop + el.clientHeight >= el.scrollHeight - 28
      const noScrollRoom = el.scrollHeight <= el.clientHeight + 4
      if (nearEnd || noScrollRoom) {
        loadingLock.current = true
        onReachEnd()
      }
    },
    [onReachEnd, hasMore, loadingMore]
  )

  const handleScroll = (e) => {
    maybeLoadMore(e.currentTarget)
  }

  useEffect(() => {
    if (!open || !hasMore || loadingMore) return undefined
    const id = window.setTimeout(() => {
      const el = document.querySelector(`[data-search-pick-menu="${id}"]`)
      if (el) maybeLoadMore(el)
    }, 50)
    return () => window.clearTimeout(id)
  }, [open, hasMore, loadingMore, items.length, id, maybeLoadMore])

  const closeSoon = () => window.setTimeout(() => setOpen(false), 120)

  const menu =
    open && menuPos && typeof document !== 'undefined'
      ? createPortal(
          <ul
            data-search-pick-menu={id}
            className="z-[200] overflow-auto rounded-lg border border-stone-200 bg-white py-0.5 shadow-lg"
            role="listbox"
            style={{
              position: 'fixed',
              top: menuPos.top,
              bottom: menuPos.bottom,
              left: menuPos.left,
              width: menuPos.width,
              maxHeight: menuPos.maxHeight,
            }}
            onScroll={handleScroll}
            onMouseDown={(e) => e.preventDefault()}
          >
            {filtered.length === 0 && !loadingMore ? (
              <li className="px-2.5 py-1.5 text-xs text-stone-500">No matches</li>
            ) : (
              filtered.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    role="option"
                    className="flex w-full items-baseline gap-1.5 truncate px-2.5 py-1 text-left text-xs hover:bg-brand-50"
                    onClick={() => {
                      onChange(String(item.id))
                      setQ('')
                      setOpen(false)
                    }}
                  >
                    <span className="min-w-0 truncate font-medium text-stone-900">
                      {getLabel(item)}
                    </span>
                    {getHint?.(item) ? (
                      <span className="shrink-0 text-[10px] text-stone-400">
                        · {getHint(item)}
                      </span>
                    ) : null}
                  </button>
                </li>
              ))
            )}
            {loadingMore ? (
              <li className="px-2.5 py-1 text-center text-[10px] text-stone-500">Loading…</li>
            ) : null}
            {!loadingMore && hasMore && filtered.length > 0 ? (
              <li className="px-2.5 py-1 text-center text-[10px] text-stone-400">Scroll for more</li>
            ) : null}
          </ul>,
          document.body
        )
      : null

  return (
    <div className="relative min-w-[12rem] flex-1">
      <label className={labelClass} htmlFor={id}>
        {label}
      </label>
      {selected && !open ? (
        <button
          type="button"
          id={id}
          ref={anchorRef}
          className={`${fieldClass} flex h-9 items-center justify-between gap-2 py-1.5 text-left text-sm`}
          onClick={() => {
            setQ('')
            setOpen(true)
          }}
        >
          <span className="min-w-0 truncate text-sm">
            <span className="font-medium text-stone-900">{getLabel(selected)}</span>
            {getHint?.(selected) ? (
              <span className="text-stone-400"> · {getHint(selected)}</span>
            ) : null}
          </span>
          <FiSearch className="h-3.5 w-3.5 shrink-0 text-stone-400" aria-hidden />
        </button>
      ) : (
        <div className="relative" ref={anchorRef}>
          <FiSearch
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400"
            aria-hidden
          />
          <input
            id={id}
            autoFocus={open}
            className={`${fieldClass} h-9 py-1.5 pl-8 text-sm`}
            placeholder={placeholder}
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setOpen(true)
            }}
            onFocus={() => setOpen(true)}
            onBlur={closeSoon}
          />
        </div>
      )}
      {menu}
    </div>
  )
}

const todayIso = () => new Date().toISOString().slice(0, 10)

const monthKey = (dateStr) => {
  const d = String(dateStr || '').slice(0, 7)
  return /^\d{4}-\d{2}$/.test(d) ? d : todayIso().slice(0, 7)
}

const storageKey = (slug) =>
  `sc_inventory_map_v1_${String(slug || 'default').trim() || 'default'}`

const readMaps = (slug) => {
  try {
    const raw = localStorage.getItem(storageKey(slug))
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

const writeMaps = (slug, rows) => {
  localStorage.setItem(storageKey(slug), JSON.stringify(rows))
}

const numPrice = (raw) => {
  const n = Number(String(raw ?? '').replace(/[^\d.]/g, ''))
  return Number.isFinite(n) ? n : 0
}

const rateFromProduct = (p) =>
  numPrice(
    p?.price ??
      p?.actualPriceRange?.minValue?.amount ??
      p?.price?.actualPrice?.amount ??
      p?.priceData?.price,
  )

const variantLabel = (v) =>
  (v?.choices || []).map((c) => c.choiceName || c.name || '').filter(Boolean).join(' / ') ||
  'Default'

const normalizeVariants = (detail) => {
  const list = Array.isArray(detail?.variants) ? detail.variants : []
  return list
    .filter((v) => v?.visible !== false)
    .map((v) => ({
      id: String(v.id ?? variantLabel(v)),
      label: variantLabel(v),
      rate: numPrice(v.price),
    }))
}

const emptyForm = () => ({
  date: todayIso(),
  patientId: '',
  patientName: '',
  patientCode: '',
  resourceId: '',
  resourceName: '',
  variantId: '',
  variantLabel: '',
  qty: '1',
  rate: '',
  note: '',
})

const money = (n) =>
  Number.isFinite(Number(n))
    ? Number(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : '0.00'

/**
 * Resource Booking — daily patient↔resource map + month-end usage.
 * Persists in localStorage until a booking API ships (wix-resources guide).
 */
function ResourceBooking() {
  const tenantSlug = resolveCurrentTenantSlug()
  const {
    name: tenantName,
    email: tenantEmail,
    phone: tenantPhone,
    logo: tenantLogo,
    profile: tenantProfile,
  } = useTenant()
  const [mainTab, setMainTab] = useState('daily') // daily | invoice
  const [maps, setMaps] = useState(() => readMaps(tenantSlug))
  const [resources, setResources] = useState([])
  const [patients, setPatients] = useState([])
  const [patientQuery, setPatientQuery] = useState('')
  const [patientPage, setPatientPage] = useState(1)
  const [patientHasMore, setPatientHasMore] = useState(true)
  const [loadingMeta, setLoadingMeta] = useState(true)
  const [loadingPatients, setLoadingPatients] = useState(false)
  const patientBusy = useRef(false)
  const patientQueryRef = useRef('')
  const patientPageRef = useRef(1)
  const patientHasMoreRef = useRef(true)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [filterDate, setFilterDate] = useState(todayIso())
  const [invoiceMonth, setInvoiceMonth] = useState(todayIso().slice(0, 7))
  const [invoicePatientId, setInvoicePatientId] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [variants, setVariants] = useState([])
  const [variantsLoading, setVariantsLoading] = useState(false)
  const [pdfOpen, setPdfOpen] = useState(false)
  const [invoiceDoc, setInvoiceDoc] = useState(null)
  const [invoiceReceived, setInvoiceReceived] = useState(0)

  const reloadMaps = useCallback(() => {
    setMaps(readMaps(tenantSlug))
  }, [tenantSlug])

  const loadResources = useCallback(async () => {
    const [productRes, catalogRes] = await Promise.all([
      listProducts({ limit: 250 }).catch(() => ({ products: [] })),
      fetchCatalogResources(null, { page: 1, pageSize: 250 }).catch(() => ({ results: [] })),
    ])
    const productList = (productRes?.products || []).map((p) => ({
      id: String(p.id),
      name: p.name || p.title || 'Resource',
      label: p.name || p.title || 'Resource',
      rate: rateFromProduct(p),
      priceLabel: formatPriceRange(p),
      hasVariants: Boolean(p.hasVariants),
      source: 'product',
    }))
    const catalogList = (catalogRes?.results || []).map((r) => ({
      id: `cat-${r.id}`,
      name: r.name || r.label || 'Resource',
      label: r.name || r.label || 'Resource',
      rate: 0,
      priceLabel: '—',
      hasVariants: false,
      source: 'catalog',
    }))
    const productNames = new Set(productList.map((p) => p.name.toLowerCase()))
    setResources([
      ...productList,
      ...catalogList.filter((c) => !productNames.has(c.name.toLowerCase())),
    ])
  }, [])

  const loadPatients = useCallback(async ({ append = false, search = '', page = 1 } = {}) => {
    if (patientBusy.current) return
    patientBusy.current = true
    setLoadingPatients(true)
    try {
      const q = String(search || '').trim()
      const data = await fetchPatients(null, {
        page,
        pageSize: 40,
        search: q || undefined,
        ordering: 'first_name',
      })
      const batch = data.results || []
      setPatients((prev) => {
        if (!append) return batch
        const byId = new Map(prev.map((p) => [String(p.id), p]))
        for (const p of batch) byId.set(String(p.id), p)
        return [...byId.values()]
      })
      patientQueryRef.current = q
      patientPageRef.current = page
      const more = Boolean(data.next) && batch.length > 0
      patientHasMoreRef.current = more
      setPatientQuery(q)
      setPatientPage(page)
      setPatientHasMore(more)
    } finally {
      patientBusy.current = false
      setLoadingPatients(false)
    }
  }, [])

  const loadMorePatients = useCallback(() => {
    if (!patientHasMoreRef.current || patientBusy.current) return
    loadPatients({
      append: true,
      search: patientQueryRef.current,
      page: patientPageRef.current + 1,
    })
  }, [loadPatients])

  const searchPatients = useCallback(
    (q) => {
      loadPatients({ search: q, page: 1, append: false })
    },
    [loadPatients]
  )

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setLoadingMeta(true)
      setError('')
      try {
        await Promise.all([loadResources(), loadPatients({ page: 1 })])
        if (!cancelled) reloadMaps()
      } catch (e) {
        if (!cancelled) setError(e?.message || 'Could not load booking data.')
      } finally {
        if (!cancelled) setLoadingMeta(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [loadResources, loadPatients, reloadMaps])

  const patientLabel = useCallback((p) => patientFullName(p), [])
  const patientHint = useCallback(
    (p) => String(p.patient_id || p.phone || p.email || '').trim(),
    []
  )

  const dailyRows = useMemo(
    () => maps.filter((m) => String(m.date) === String(filterDate)),
    [maps, filterDate]
  )

  const invoiceLines = useMemo(() => {
    if (!invoicePatientId || !invoiceMonth) return []
    const month = monthKey(invoiceMonth)
    const lines = maps.filter(
      (m) =>
        String(m.patientId) === String(invoicePatientId) &&
        String(m.date || '').startsWith(month)
    )
    const byResource = new Map()
    for (const m of lines) {
      const key = `${m.resourceId}::${m.variantId || m.variantLabel || ''}`
      const prev = byResource.get(key) || {
        resourceId: m.resourceId,
        resourceName: m.itemName || m.resourceName,
        kind: m.kind || 'catalog',
        variantLabel: m.variantLabel || m.specification || '—',
        unit: m.uom || m.unit || 'PCS',
        uom: m.uom || m.unit || 'PCS',
        hsn_sac: m.hsn_sac || '9993',
        specification: m.specification || m.variantLabel || '',
        discount_percent: Number(m.discount_percent) || 0,
        gstRate: Number(m.gstRate) || 0,
        rate: Number(m.rate) || Number(m.unit_price) || 0,
        qty: 0,
        taxableAmount: 0,
        amount: 0,
      }
      const lineTaxable =
        Number(m.taxableAmount) || (Number(m.qty) || 0) * (Number(m.rate) || Number(m.unit_price) || 0)
      const lineGrand = Number(m.amount) || lineTaxable
      prev.qty += Number(m.qty) || 0
      prev.taxableAmount += lineTaxable
      prev.amount += lineGrand
      byResource.set(key, prev)
    }
    return [...byResource.values()]
  }, [maps, invoicePatientId, invoiceMonth])

  const invoiceTotal = useMemo(
    () => invoiceLines.reduce((sum, r) => sum + (Number(r.amount) || 0), 0),
    [invoiceLines]
  )

  const invoiceDocTotals = useMemo(() => {
    const lines = invoiceDoc?.lines || []
    const subtotal = lines.reduce((s, ln) => {
      const taxable =
        ln.taxable != null
          ? Number(ln.taxable)
          : (Number(ln.qty) || 0) * (Number(ln.unitPrice) || 0)
      return s + (Number.isFinite(taxable) ? taxable : 0)
    }, 0)
    const total = lines.reduce((s, ln) => s + (Number(ln.total) || 0), 0)
    return {
      subtotal,
      cgst: 0,
      sgst: 0,
      igst: 0,
      gst: 0,
      total: total || subtotal,
      intraState: null,
    }
  }, [invoiceDoc])

  const openMapModal = () => {
    setForm({ ...emptyForm(), date: filterDate || todayIso() })
    setVariants([])
    setPatientQuery('')
    setStatus('')
    setError('')
    setModalOpen(true)
  }

  const closeModal = () => {
    setModalOpen(false)
    setForm(emptyForm())
    setVariants([])
  }

  const selectPatient = (p) => {
    setForm((prev) => ({
      ...prev,
      patientId: String(p.id),
      patientName: patientFullName(p),
      patientCode: String(p.patient_id || p.id || ''),
    }))
    setPatientQuery(patientFullName(p))
  }

  const loadVariantsFor = async (resourceId) => {
    if (!resourceId) {
      setVariants([])
      return
    }
    const row = resources.find((r) => String(r.id) === String(resourceId))
    if (row?.source === 'catalog' || String(resourceId).startsWith('cat-')) {
      setVariants([])
      setForm((prev) => ({
        ...prev,
        resourceId: String(resourceId),
        resourceName: row?.name || row?.label || '',
        variantId: '',
        variantLabel: '',
        rate: String(row?.rate || 0),
      }))
      return
    }
    setVariantsLoading(true)
    try {
      const detail = await getProduct(resourceId)
      const list = normalizeVariants(detail)
      setVariants(list)
      const first = list[0]
      setForm((prev) => ({
        ...prev,
        resourceId: String(resourceId),
        resourceName: row?.name || detail?.name || prev.resourceName,
        variantId: first?.id || '',
        variantLabel: first?.label || '',
        rate: String(first?.rate ?? row?.rate ?? 0),
      }))
    } catch {
      setVariants([])
      setForm((prev) => ({
        ...prev,
        resourceId: String(resourceId),
        resourceName: row?.name || row?.label || '',
        variantId: '',
        variantLabel: '',
        rate: String(row?.rate || 0),
      }))
    } finally {
      setVariantsLoading(false)
    }
  }

  const selectResource = (id) => {
    loadVariantsFor(id)
  }

  const selectVariant = (variantId) => {
    const v = variants.find((row) => String(row.id) === String(variantId))
    setForm((prev) => ({
      ...prev,
      variantId: String(variantId || ''),
      variantLabel: v?.label || '',
      rate: v ? String(v.rate) : prev.rate,
    }))
  }

  const saveMapping = (e) => {
    e.preventDefault()
    setError('')
    const qty = Number(form.qty)
    const rate = Number(form.rate)
    if (!form.patientId) {
      setError('Select a patient.')
      return
    }
    if (!form.resourceId) {
      setError('Select a resource.')
      return
    }
    if (variants.length && !form.variantId) {
      setError('Select a variant.')
      return
    }
    if (!form.date) {
      setError('Date is required.')
      return
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setError('Quantity must be greater than 0.')
      return
    }
    if (!Number.isFinite(rate) || rate < 0) {
      setError('Enter a valid unit rate.')
      return
    }

    const displayName = form.variantLabel
      ? `${form.resourceName} (${form.variantLabel})`
      : form.resourceName

    const nextRow = {
      id: `map-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      date: form.date,
      patientId: form.patientId,
      patientName: form.patientName,
      patientCode: form.patientCode,
      resourceId: form.resourceId,
      resourceName: displayName,
      variantId: form.variantId,
      variantLabel: form.variantLabel,
      qty,
      rate,
      amount: qty * rate,
      taxableAmount: qty * rate,
      note: String(form.note || '').trim(),
      kind: 'catalog',
      itemName: form.resourceName,
      specification: form.variantLabel || '',
      hsn_sac: '9993',
      uom: 'PCS',
      unit_price: rate,
      discount_percent: 0,
      gstMode: 'na',
      gstRate: 0,
      createdAt: new Date().toISOString(),
    }
    const next = [nextRow, ...maps]
    writeMaps(tenantSlug, next)
    setMaps(next)
    setStatus('Mapping saved (local draft).')
    setFilterDate(form.date)
    closeModal()
  }

  const deleteMapping = (id) => {
    if (!window.confirm('Remove this mapping?')) return
    const next = maps.filter((m) => m.id !== id)
    writeMaps(tenantSlug, next)
    setMaps(next)
    setStatus('Mapping removed.')
  }

  const invoicePatient = useMemo(
    () => patients.find((p) => String(p.id) === String(invoicePatientId)) || null,
    [patients, invoicePatientId]
  )

  const buildInvoiceDoc = () => {
    const monthEnd = invoiceMonth
      ? new Date(
          Number(invoiceMonth.slice(0, 4)),
          Number(invoiceMonth.slice(5, 7)),
          0
        ).toISOString()
      : ''
    const patientCode = String(
      invoicePatient?.patient_id || invoicePatient?.id || 'DRAFT'
    )
    const sellerAddress =
      [
        tenantProfile?.address,
        tenantProfile?.city,
        tenantProfile?.state,
        tenantProfile?.pincode || tenantProfile?.postal_code,
      ]
        .map((v) => String(v || '').trim())
        .filter(Boolean)
        .join(', ') ||
      String(tenantProfile?.raw?.address || tenantProfile?.description || '').trim() ||
      ''

    return {
      sellerName: String(
        tenantName ||
          String(tenantSlug || '')
            .replace(/[_-]+/g, ' ')
            .replace(/\b\w/g, (c) => c.toUpperCase()) ||
          'Organization'
      ).trim(),
      sellerAddress,
      sellerPhone: String(tenantPhone || '').trim(),
      sellerGstin: String(
        tenantProfile?.gstin || tenantProfile?.raw?.gstin || ''
      ).trim(),
      sellerEmail: String(tenantEmail || '').trim(),
      logoUrl: String(tenantLogo || '').trim(),
      number: `INV-${invoiceMonth || '—'}-${patientCode}`,
      date: monthEnd,
      dueDate: '',
      terms:
        'Payment as agreed for resource usage this billing month.\nSubject to laws of India.',
      notes: `Resource usage for ${invoiceMonth || '—'}. Generated from Resource Booking.`,
      billToName: invoicePatient ? patientFullName(invoicePatient) : '—',
      billToAttention: patientCode,
      billToEmail: invoicePatient?.email || '',
      billToAddress: invoicePatient?.address || invoicePatient?.locality || '',
      billToPhone: invoicePatient?.phone || invoicePatient?.mobile || '',
      yourRef: invoiceMonth || '',
      lines: invoiceLines.map((r) => ({
        id: `${r.resourceId}-${r.variantLabel}`,
        kind: r.kind || 'catalog',
        item: r.resourceName,
        specification: r.specification || r.variantLabel || '',
        hsn: r.hsn_sac || '9993',
        qty: r.qty,
        uom: normalizeUom(r.uom || r.unit || 'PCS'),
        unitPrice: r.rate,
        discountPct: Number(r.discount_percent) || 0,
        gstRate: Number(r.gstRate) || 0,
        taxable: r.taxableAmount,
        total: r.amount,
      })),
    }
  }

  const exportInvoiceExcel = () => {
    if (!invoicePatient || !invoiceLines.length) {
      setError('Select a patient and month with usage to export.')
      return
    }
    setError('')
    try {
      const code = String(invoicePatient.patient_id || invoicePatient.id || 'patient')
      downloadExcelTable(
        `inventory-invoice-${code}-${invoiceMonth}`,
        [
          'Kind',
          'Item',
          'Specification',
          'HSN/SAC',
          'UOM',
          'Qty',
          'Unit price',
          'Disc %',
          'GST %',
          'Total',
        ],
        [
          ...invoiceLines.map((r) => [
            r.kind || 'catalog',
            r.resourceName,
            r.variantLabel || r.specification || '—',
            r.hsn_sac || '—',
            uomLabel(r.uom || r.unit),
            r.qty,
            r.rate,
            Number(r.discount_percent) || 0,
            Number(r.gstRate) || 0,
            r.amount,
          ]),
          ['', '', '', '', '', '', '', '', 'Total', invoiceTotal],
        ]
      )
      setStatus('Excel downloaded.')
    } catch (err) {
      setError(err?.message || 'Export failed.')
    }
  }

  const exportInvoicePdf = () => {
    if (!invoicePatient || !invoiceLines.length) {
      setError('Select a patient and month with usage to open PDF.')
      return
    }
    setError('')
    setInvoiceReceived(0)
    setInvoiceDoc(buildInvoiceDoc())
    setPdfOpen(true)
  }

  const printInvoicePdf = () => {
    window.print()
  }

  const recordInvoicePayment = () => {
    setStatus(
      'Record payment API is not ready yet. WhatsApp and Email can still be used to send this invoice.'
    )
  }

  const patchInvoiceDoc = (key, value) => {
    setInvoiceDoc((d) => (d ? { ...d, [key]: value } : d))
  }

  const patchInvoiceLine = (lineId, key, value) => {
    setInvoiceDoc((d) => {
      if (!d) return d
      return {
        ...d,
        lines: (d.lines || []).map((ln) => {
          if (ln.id !== lineId) return ln
          const next = { ...ln, [key]: value }
          const qty = Number(next.qty) || 0
          const price = Number(next.unitPrice) || 0
          const disc = Math.min(100, Math.max(0, Number(next.discountPct) || 0))
          const gstPct = Number(next.gstRate) || 0
          next.taxable = Math.round(qty * price * (1 - disc / 100) * 100) / 100
          next.total = Math.round(next.taxable * (1 + gstPct / 100) * 100) / 100
          return next
        }),
      }
    })
  }

  const onInvoiceLogoFile = (file) => {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      patchInvoiceDoc('logoUrl', String(reader.result || ''))
    }
    reader.readAsDataURL(file)
  }

  const tabBtn = (id, label) => (
    <button
      key={id}
      type="button"
      onClick={() => setMainTab(id)}
      className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
        mainTab === id
          ? 'bg-indigo-600 text-white'
          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
      }`}
    >
      {label}
    </button>
  )

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Resource Booking</h3>
          <p className="text-[11px] text-slate-500">
            Local draft until inventory API ships · tenant {tenantSlug || 'default'}
          </p>
        </div>
        <div className="flex gap-1.5">
          {tabBtn('daily', 'Daily mapping')}
          {tabBtn('invoice', 'Month-end invoice')}
        </div>
      </div>

      {error ? (
        <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700" role="alert">
          {error}
        </p>
      ) : null}
      {status ? (
        <p className="rounded-md border border-teal-200 bg-teal-50 px-3 py-2 text-xs text-teal-800" role="status">
          {status}
        </p>
      ) : null}

      {loadingMeta ? (
        <p className="rounded-md border border-dashed border-slate-200 px-3 py-6 text-center text-xs text-slate-500">
          Loading patients and resources…
        </p>
      ) : null}

      {!loadingMeta && mainTab === 'daily' ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-end gap-2">
            <label className="text-[11px] font-medium text-slate-500">
              Date
              <input
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="mt-0.5 block rounded-md border border-slate-200 px-2.5 py-1.5 text-sm"
              />
            </label>
            <button
              type="button"
              onClick={openMapModal}
              className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <FiPlus className="h-3.5 w-3.5" aria-hidden />
              Map resource
            </button>
          </div>

          {dailyRows.length === 0 ? (
            <p className="rounded-md border border-dashed border-slate-200 px-3 py-6 text-center text-xs text-slate-500">
              No mappings for this date.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 rounded-md border border-slate-200">
              {dailyRows.map((row) => (
                <li key={row.id} className="flex flex-wrap items-start justify-between gap-2 px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900">{row.patientName}</p>
                    <p className="text-[11px] text-slate-500">
                      {row.resourceName} · qty {row.qty} · ₹{money(row.amount)}
                      {row.note ? ` · ${row.note}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteMapping(row.id)}
                    className="rounded p-1.5 text-rose-600 hover:bg-rose-50"
                    aria-label="Remove mapping"
                  >
                    <FiTrash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      {!loadingMeta && mainTab === 'invoice' ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-end gap-2">
            <label className="text-[11px] font-medium text-slate-500">
              Month
              <input
                type="month"
                value={invoiceMonth}
                onChange={(e) => setInvoiceMonth(e.target.value)}
                className="mt-0.5 block rounded-md border border-slate-200 px-2.5 py-1.5 text-sm"
              />
            </label>
            <SearchPick
              id="invoice-patient"
              label="Patient"
              items={patients}
              value={invoicePatientId}
              onChange={setInvoicePatientId}
              getLabel={patientLabel}
              getHint={patientHint}
              placeholder="Search patient by name or ID…"
              hasMore={patientHasMore}
              loadingMore={loadingPatients}
              onReachEnd={loadMorePatients}
              onQueryChange={searchPatients}
            />
            <button
              type="button"
              onClick={exportInvoicePdf}
              disabled={!invoiceLines.length}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <FiFileText className="h-3.5 w-3.5" aria-hidden />
              PDF
            </button>
            <button
              type="button"
              onClick={exportInvoiceExcel}
              disabled={!invoiceLines.length}
              className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <FiDownload className="h-3.5 w-3.5" aria-hidden />
              Excel
            </button>
          </div>

          {!invoicePatientId ? (
            <p className="rounded-md border border-dashed border-slate-200 px-3 py-6 text-center text-xs text-slate-500">
              Select a patient to review month-end usage, then export PDF or Excel.
            </p>
          ) : invoiceLines.length === 0 ? (
            <p className="rounded-md border border-dashed border-slate-200 px-3 py-6 text-center text-xs text-slate-500">
              No usage for this patient in {invoiceMonth}.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-md border border-slate-200">
              <table className="min-w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Kind</th>
                    <th className="px-3 py-2 font-semibold">Item</th>
                    <th className="px-3 py-2 font-semibold">Spec</th>
                    <th className="px-3 py-2 font-semibold">HSN</th>
                    <th className="px-3 py-2 font-semibold">UOM</th>
                    <th className="px-3 py-2 font-semibold">Qty</th>
                    <th className="px-3 py-2 font-semibold">Rate</th>
                    <th className="px-3 py-2 font-semibold">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {invoiceLines.map((row, i) => (
                    <tr
                      key={`${row.resourceId}-${row.variantLabel}-${i}`}
                      className="border-t border-slate-100"
                    >
                      <td className="px-3 py-2 text-slate-600">{row.kind || 'catalog'}</td>
                      <td className="px-3 py-2 text-slate-800">{row.resourceName}</td>
                      <td className="px-3 py-2 text-slate-600">
                        {row.variantLabel || row.specification || '—'}
                      </td>
                      <td className="px-3 py-2 text-slate-600">{row.hsn_sac || '9993'}</td>
                      <td className="px-3 py-2 text-slate-600">
                        {uomLabel(row.uom || row.unit)}
                      </td>
                      <td className="px-3 py-2 text-slate-700">{row.qty}</td>
                      <td className="px-3 py-2 text-slate-700">₹{money(row.rate)}</td>
                      <td className="px-3 py-2 text-slate-900">₹{money(row.amount)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-slate-200 bg-slate-50">
                    <td className="px-3 py-2 font-semibold" colSpan={7}>
                      Total
                    </td>
                    <td className="px-3 py-2 font-semibold">₹{money(invoiceTotal)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      ) : null}

      {modalOpen ? (
        <div
          className="fixed inset-0 z-[9999] flex items-end justify-center bg-slate-900/40 p-2 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="resource-map-title"
        >
          <button type="button" className="absolute inset-0" aria-label="Close" onClick={closeModal} />
          <form
            onSubmit={saveMapping}
            className="relative w-full max-w-lg space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h4 id="resource-map-title" className="text-sm font-semibold text-slate-900">
                Map resource
              </h4>
              <button type="button" onClick={closeModal} className="rounded p-1 text-slate-500 hover:bg-slate-50">
                <FiX className="h-4 w-4" />
              </button>
            </div>

            <label className="block text-[11px] font-medium text-slate-500">
              Date
              <input
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm((prev) => ({ ...prev, date: e.target.value }))}
                className="mt-0.5 w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-sm"
              />
            </label>

            <SearchPick
              id="map-patient-search"
              label="Patient"
              items={patients}
              value={form.patientId}
              onChange={(id) => {
                const p = patients.find((row) => String(row.id) === String(id))
                if (p) selectPatient(p)
              }}
              getLabel={patientLabel}
              getHint={patientHint}
              placeholder="Search patient by name or ID…"
              hasMore={patientHasMore}
              loadingMore={loadingPatients}
              onReachEnd={loadMorePatients}
              onQueryChange={searchPatients}
            />

            <label className="block text-[11px] font-medium text-slate-500">
              Resource
              <select
                required
                value={form.resourceId}
                onChange={(e) => selectResource(e.target.value)}
                className="mt-0.5 w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-sm"
              >
                <option value="">Select resource</option>
                {resources.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name || r.label}
                    {r.priceLabel && r.priceLabel !== '—' ? ` · ${r.priceLabel}` : ''}
                  </option>
                ))}
              </select>
            </label>

            {variantsLoading ? (
              <p className="text-[11px] text-slate-400">Loading variants…</p>
            ) : variants.length ? (
              <label className="block text-[11px] font-medium text-slate-500">
                Variant
                <select
                  required
                  value={form.variantId}
                  onChange={(e) => selectVariant(e.target.value)}
                  className="mt-0.5 w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-sm"
                >
                  {variants.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label} · ₹{money(v.rate)}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}

            <div className="grid grid-cols-2 gap-2">
              <label className="block text-[11px] font-medium text-slate-500">
                Qty
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  required
                  value={form.qty}
                  onChange={(e) => setForm((prev) => ({ ...prev, qty: e.target.value }))}
                  className="mt-0.5 w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </label>
              <label className="block text-[11px] font-medium text-slate-500">
                Unit rate
                <input
                  type="number"
                  min="0"
                  step="any"
                  required
                  value={form.rate}
                  onChange={(e) => setForm((prev) => ({ ...prev, rate: e.target.value }))}
                  className="mt-0.5 w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </label>
            </div>

            <label className="block text-[11px] font-medium text-slate-500">
              Note
              <input
                type="text"
                value={form.note}
                onChange={(e) => setForm((prev) => ({ ...prev, note: e.target.value }))}
                className="mt-0.5 w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-sm"
              />
            </label>

            <p className="text-[11px] text-slate-500">
              Line total: ₹{money((Number(form.qty) || 0) * (Number(form.rate) || 0))}
            </p>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={closeModal}
                className="rounded-md px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                Save mapping
              </button>
            </div>
          </form>
        </div>
      ) : null}

      <Modal
        open={pdfOpen}
        title="Invoice PDF editor"
        full
        onClose={() => {
          setPdfOpen(false)
          setInvoiceDoc(null)
        }}
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className={btnSecondary}
              onClick={() => {
                setPdfOpen(false)
                setInvoiceDoc(null)
              }}
            >
              Close
            </button>
            <button type="button" className={btnPrimary} onClick={printInvoicePdf}>
              <FiFileText className="h-4 w-4" aria-hidden />
              Print / Save PDF
            </button>
          </div>
        }
      >
        {invoiceDoc ? (
          <div className="grid max-h-[75vh] gap-4 lg:grid-cols-2">
            <div className="inventory-invoice-print min-h-0 overflow-y-auto rounded-xl border border-stone-200 bg-stone-50 p-2">
              <InvoiceDocumentPreview
                sellerName={invoiceDoc.sellerName}
                sellerAddress={invoiceDoc.sellerAddress}
                sellerPhone={invoiceDoc.sellerPhone}
                sellerGstin={invoiceDoc.sellerGstin}
                sellerEmail={invoiceDoc.sellerEmail}
                logoUrl={invoiceDoc.logoUrl}
                number={invoiceDoc.number}
                date={invoiceDoc.date || undefined}
                dueDate={invoiceDoc.dueDate || ''}
                terms={invoiceDoc.terms}
                billToName={invoiceDoc.billToName}
                billToAttention={invoiceDoc.billToAttention}
                billToEmail={invoiceDoc.billToEmail}
                billToPhone={invoiceDoc.billToPhone}
                billToAddress={invoiceDoc.billToAddress}
                yourRef={invoiceDoc.yourRef}
                notes={invoiceDoc.notes}
                lines={invoiceDoc.lines}
                subtotal={invoiceDocTotals.subtotal}
                cgstTotal={invoiceDocTotals.cgst}
                sgstTotal={invoiceDocTotals.sgst}
                igstTotal={invoiceDocTotals.igst}
                gstAmount={invoiceDocTotals.gst}
                total={invoiceDocTotals.total}
                received={invoiceReceived}
                intraState={invoiceDocTotals.intraState}
                statusLabel="Resource booking invoice"
                showComplianceBadges={false}
                showLead={false}
                electronicSignature
                patientPayActions
                onRecordPayment={recordInvoicePayment}
              />
            </div>

            <div className="min-h-0 space-y-4 overflow-y-auto pr-1">
              <section className="space-y-3 rounded-xl border border-stone-200 bg-white p-4">
                <p className="text-[11px] font-bold uppercase tracking-wide text-stone-400">
                  Header & logo
                </p>
                <div className="flex flex-wrap items-start gap-3">
                  {invoiceDoc.logoUrl ? (
                    <img
                      src={invoiceDoc.logoUrl}
                      alt=""
                      className="h-14 w-14 rounded-lg border border-stone-200 bg-white object-contain"
                    />
                  ) : (
                    <span className="flex h-14 w-14 items-center justify-center rounded-lg bg-ink text-xs font-bold text-white">
                      Logo
                    </span>
                  )}
                  <div className="min-w-0 flex-1 space-y-2">
                    <input
                      type="file"
                      accept="image/*"
                      className="block w-full text-xs text-stone-600 file:mr-2 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-brand-800"
                      onChange={(e) => onInvoiceLogoFile(e.target.files?.[0])}
                    />
                    <input
                      className={fieldClass}
                      placeholder="Or paste logo URL"
                      value={invoiceDoc.logoUrl?.startsWith('data:') ? '' : invoiceDoc.logoUrl}
                      onChange={(e) => patchInvoiceDoc('logoUrl', e.target.value)}
                    />
                  </div>
                </div>
                <div>
                  <label className={labelClass} htmlFor="inv-doc-seller">
                    Organization name
                  </label>
                  <input
                    id="inv-doc-seller"
                    className={fieldClass}
                    value={invoiceDoc.sellerName}
                    onChange={(e) => patchInvoiceDoc('sellerName', e.target.value)}
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor="inv-doc-addr">
                    Address
                  </label>
                  <textarea
                    id="inv-doc-addr"
                    rows={2}
                    className={fieldClass}
                    value={invoiceDoc.sellerAddress}
                    onChange={(e) => patchInvoiceDoc('sellerAddress', e.target.value)}
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className={labelClass} htmlFor="inv-doc-phone">
                      Phone
                    </label>
                    <input
                      id="inv-doc-phone"
                      className={fieldClass}
                      value={invoiceDoc.sellerPhone}
                      onChange={(e) => patchInvoiceDoc('sellerPhone', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className={labelClass} htmlFor="inv-doc-email">
                      Email
                    </label>
                    <input
                      id="inv-doc-email"
                      className={fieldClass}
                      value={invoiceDoc.sellerEmail}
                      onChange={(e) => patchInvoiceDoc('sellerEmail', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className={labelClass} htmlFor="inv-doc-gstin">
                      GSTIN
                    </label>
                    <input
                      id="inv-doc-gstin"
                      className={fieldClass}
                      value={invoiceDoc.sellerGstin}
                      onChange={(e) => patchInvoiceDoc('sellerGstin', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className={labelClass} htmlFor="inv-doc-number">
                      Invoice #
                    </label>
                    <input
                      id="inv-doc-number"
                      className={fieldClass}
                      value={invoiceDoc.number}
                      onChange={(e) => patchInvoiceDoc('number', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className={labelClass} htmlFor="inv-doc-ref">
                      Your ref.
                    </label>
                    <input
                      id="inv-doc-ref"
                      className={fieldClass}
                      value={invoiceDoc.yourRef || ''}
                      onChange={(e) => patchInvoiceDoc('yourRef', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className={labelClass} htmlFor="inv-doc-due">
                      Due date
                    </label>
                    <input
                      id="inv-doc-due"
                      type="date"
                      className={fieldClass}
                      value={String(invoiceDoc.dueDate || '').slice(0, 10)}
                      onChange={(e) => patchInvoiceDoc('dueDate', e.target.value)}
                    />
                  </div>
                </div>
              </section>

              <section className="space-y-3 rounded-xl border border-stone-200 bg-white p-4">
                <p className="text-[11px] font-bold uppercase tracking-wide text-stone-400">
                  Bill to
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className={labelClass} htmlFor="inv-doc-billto">
                      Patient / client
                    </label>
                    <input
                      id="inv-doc-billto"
                      className={fieldClass}
                      value={invoiceDoc.billToName}
                      onChange={(e) => patchInvoiceDoc('billToName', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className={labelClass} htmlFor="inv-doc-attn">
                      Attention / code
                    </label>
                    <input
                      id="inv-doc-attn"
                      className={fieldClass}
                      value={invoiceDoc.billToAttention}
                      onChange={(e) => patchInvoiceDoc('billToAttention', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className={labelClass} htmlFor="inv-doc-bill-email">
                      Email
                    </label>
                    <input
                      id="inv-doc-bill-email"
                      type="email"
                      className={fieldClass}
                      value={invoiceDoc.billToEmail}
                      onChange={(e) => patchInvoiceDoc('billToEmail', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className={labelClass} htmlFor="inv-doc-bill-phone">
                      Phone (WhatsApp)
                    </label>
                    <input
                      id="inv-doc-bill-phone"
                      className={fieldClass}
                      value={invoiceDoc.billToPhone || ''}
                      onChange={(e) => patchInvoiceDoc('billToPhone', e.target.value)}
                      placeholder="10-digit mobile"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={labelClass} htmlFor="inv-doc-bill-addr">
                      Address
                    </label>
                    <textarea
                      id="inv-doc-bill-addr"
                      rows={2}
                      className={fieldClass}
                      value={invoiceDoc.billToAddress}
                      onChange={(e) => patchInvoiceDoc('billToAddress', e.target.value)}
                    />
                  </div>
                </div>
              </section>

              <section className="space-y-3 rounded-xl border border-stone-200 bg-white p-4">
                <p className="text-[11px] font-bold uppercase tracking-wide text-stone-400">
                  Line items
                </p>
                <div className="space-y-3">
                  {(invoiceDoc.lines || []).map((ln) => (
                    <div
                      key={ln.id}
                      className="space-y-2 rounded-lg border border-stone-100 bg-stone-50/80 p-3"
                    >
                      <div className="grid gap-2 sm:grid-cols-2">
                        <div>
                          <label className={labelClass}>Item</label>
                          <input
                            className={fieldClass}
                            value={ln.item}
                            onChange={(e) => patchInvoiceLine(ln.id, 'item', e.target.value)}
                          />
                        </div>
                        <div>
                          <label className={labelClass}>Specification</label>
                          <input
                            className={fieldClass}
                            value={ln.specification}
                            onChange={(e) =>
                              patchInvoiceLine(ln.id, 'specification', e.target.value)
                            }
                          />
                        </div>
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        <div>
                          <label className={labelClass}>HSN/SAC</label>
                          <input
                            className={fieldClass}
                            value={ln.hsn}
                            onChange={(e) => patchInvoiceLine(ln.id, 'hsn', e.target.value)}
                          />
                        </div>
                        <div>
                          <label className={labelClass}>UOM</label>
                          <select
                            className={fieldClass}
                            value={ln.uom}
                            onChange={(e) => patchInvoiceLine(ln.id, 'uom', e.target.value)}
                          >
                            {UOM_OPTIONS.map((u) => (
                              <option key={u.value} value={u.value}>
                                {u.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className={labelClass}>Qty</label>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            className={fieldClass}
                            value={ln.qty}
                            onChange={(e) => patchInvoiceLine(ln.id, 'qty', e.target.value)}
                          />
                        </div>
                        <div>
                          <label className={labelClass}>Unit price</label>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            className={fieldClass}
                            value={ln.unitPrice}
                            onChange={(e) =>
                              patchInvoiceLine(ln.id, 'unitPrice', e.target.value)
                            }
                          />
                        </div>
                        <div>
                          <label className={labelClass}>Disc %</label>
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="0.01"
                            className={fieldClass}
                            value={ln.discountPct ?? 0}
                            onChange={(e) =>
                              patchInvoiceLine(ln.id, 'discountPct', e.target.value)
                            }
                          />
                        </div>
                        <div>
                          <label className={labelClass}>GST %</label>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            className={fieldClass}
                            value={ln.gstRate ?? 0}
                            onChange={(e) =>
                              patchInvoiceLine(ln.id, 'gstRate', Number(e.target.value) || 0)
                            }
                          />
                        </div>
                      </div>
                      <p className="text-right text-xs font-semibold tabular-nums text-ink">
                        Total · ₹{money(ln.total ?? ln.taxable)}
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              <section className="space-y-3 rounded-xl border border-stone-200 bg-white p-4">
                <div>
                  <label className={labelClass} htmlFor="inv-doc-notes">
                    Notes
                  </label>
                  <textarea
                    id="inv-doc-notes"
                    rows={2}
                    className={fieldClass}
                    value={invoiceDoc.notes}
                    onChange={(e) => patchInvoiceDoc('notes', e.target.value)}
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor="inv-doc-terms">
                    Terms
                  </label>
                  <textarea
                    id="inv-doc-terms"
                    rows={3}
                    className={fieldClass}
                    value={invoiceDoc.terms}
                    onChange={(e) => patchInvoiceDoc('terms', e.target.value)}
                  />
                </div>
              </section>
            </div>
          </div>
        ) : null}
      </Modal>

      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          .inventory-invoice-print, .inventory-invoice-print * { visibility: visible !important; }
          .inventory-invoice-print {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-height: none !important;
            overflow: visible !important;
          }
        }
      `}</style>
    </div>
  )
}

export default ResourceBooking
