import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { checkSlugAvailability, submitOnboardingRequest } from '../api/onboarding'
import { fetchPlans } from '../api/plans'
import { useReveal } from '../hooks/useReveal'
import { compressImage } from '../utils/compressImage'
import './TenantOnboardingForm.css'

const EMPTY_BRANCH = {
  name: '',
  addressLine1: '',
  addressLine2: '',
  locality: '',
  city: '',
  pincode: '',
}

const GSTIN_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const SLUG_PATTERN = /^[a-z0-9-]{3,}$/

const MAX_CO_OWNERS = 3
const MAX_OPS_ADMINS = 5

const ERP_OPTIONS = [
  'Tally Prime',
  'Zoho',
  'SAP',
  'Microsoft Dynamics 365',
  'ERPNext',
  'Marg',
  'Busy',
  'Oracle NetSuite',
  'Odoo',
  'Sage',
  'Infor',
  'Workday',
  'Epicor',
  'IFS',
  'Acumatica',
  'Ramco',
  'Focus ERP',
  'Others',
  'None',
]

const PAYMENT_PROVIDERS = [
  { id: 'razorpay', label: 'Razorpay' },
  { id: 'cashfree', label: 'Cashfree' },
  { id: 'cash', label: 'Cash (offline)' },
  { id: 'cod', label: 'COD' },
]

const INITIAL_FORM = {
  tenantName: '',
  tenantLogo: null,
  email: '',
  phone: '',
  secondaryEmail: '',
  secondaryPhone: '',
  tertiaryEmail: '',
  tertiaryPhone: '',
  gst: '',
  opsAdminEmails: [''],
  wantsCoOwners: 'no',
  coOwnerEmails: [''],
  branches: [{ ...EMPTY_BRANCH }],
  existingWebsite: '',
  needWebsite: 'no',
  domain: '',
  slug: '',
  needErp: 'no',
  currentErp: '',
  hasOwnPaymentGateway: 'yes',
  existingPaymentProviders: [],
  providedPaymentProviders: [],
  razorpayAccountId: '',
  razorpayKeyId: '',
  cashfreeAppId: '',
  cashfreeSecretKey: '',
  requestedPlan: null,
}

function normalizeSlug(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .replace(/--+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function slugFromOrgName(name) {
  return normalizeSlug(
    String(name || '')
      .trim()
      .toLowerCase()
      .replace(/[\s_]+/g, '-')
  )
}

function isBranchComplete(branch) {
  return (
    branch.name.trim() &&
    branch.addressLine1.trim() &&
    branch.locality.trim() &&
    branch.city.trim() &&
    /^\d{6}$/.test(branch.pincode.trim())
  )
}

function YesNo({ name, legend, value, onChange }) {
  return (
    <fieldset className="yes-no">
      <legend>{legend}</legend>
      <div className="segment" role="radiogroup" aria-label={legend}>
        <label className={`segment-option${value === 'yes' ? ' is-selected' : ''}`}>
          <input
            type="radio"
            name={name}
            value="yes"
            checked={value === 'yes'}
            onChange={() => onChange('yes')}
          />
          Yes
        </label>
        <label className={`segment-option${value === 'no' ? ' is-selected' : ''}`}>
          <input
            type="radio"
            name={name}
            value="no"
            checked={value === 'no'}
            onChange={() => onChange('no')}
          />
          No
        </label>
      </div>
    </fieldset>
  )
}

function TenantOnboardingForm() {
  const sectionRef = useReveal()
  const successTitleId = useId()
  const closeModalRef = useRef(null)
  const [form, setForm] = useState(INITIAL_FORM)
  const [logoPreview, setLogoPreview] = useState('')
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false)
  const [submittedSummary, setSubmittedSummary] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [areBranchesOpen, setAreBranchesOpen] = useState(false)
  const [showExtraContacts, setShowExtraContacts] = useState(false)
  const [plans, setPlans] = useState([])
  const [plansLoading, setPlansLoading] = useState(false)
  const [slugStatus, setSlugStatus] = useState({
    state: 'idle',
    message: '',
  })

  const derivedSlug = useMemo(() => {
    const typed = normalizeSlug(form.slug)
    if (typed) return typed
    return slugFromOrgName(form.tenantName)
  }, [form.tenantName, form.slug])

  const ohmPreviewUrl = derivedSlug ? `${derivedSlug}.o-hm.com` : 'example.o-hm.com'

  function updateField(name, value) {
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  useEffect(() => {
    let cancelled = false
    setPlansLoading(true)
    fetchPlans()
      .then((list) => {
        if (cancelled) return
        setPlans(list)
        setForm((prev) => {
          if (prev.requestedPlan != null) return prev
          const first = list[0]?.id
          return first != null ? { ...prev, requestedPlan: first } : prev
        })
      })
      .catch(() => {
        if (!cancelled) setPlans([])
      })
      .finally(() => {
        if (!cancelled) setPlansLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (form.needWebsite === 'yes') {
      setSlugStatus({ state: 'idle', message: '' })
      return undefined
    }

    const cleanSlug = derivedSlug
    if (!cleanSlug) {
      setSlugStatus({ state: 'idle', message: '' })
      return undefined
    }
    if (cleanSlug.length < 3) {
      setSlugStatus({
        state: 'error',
        message: 'Subdomain must be at least 3 characters.',
      })
      return undefined
    }

    let cancelled = false
    setSlugStatus({ state: 'checking', message: 'Checking availability…' })

    const timer = window.setTimeout(async () => {
      try {
        const result = await checkSlugAvailability(cleanSlug)
        if (cancelled) return
        setSlugStatus({
          state: result.available ? 'available' : 'taken',
          message: result.message,
        })
      } catch (error) {
        if (cancelled) return
        setSlugStatus({
          state: 'error',
          message: error.message || 'Could not check subdomain.',
        })
      }
    }, 450)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [derivedSlug, form.needWebsite])

  function updateBranch(index, field, value) {
    setForm((prev) => ({
      ...prev,
      branches: prev.branches.map((branch, i) =>
        i === index ? { ...branch, [field]: value } : branch
      ),
    }))
  }

  function addBranch() {
    setForm((prev) => ({
      ...prev,
      branches: [...prev.branches, { ...EMPTY_BRANCH }],
    }))
  }

  function removeBranch(index) {
    setForm((prev) => {
      if (prev.branches.length <= 1) return prev
      return {
        ...prev,
        branches: prev.branches.filter((_, i) => i !== index),
      }
    })
  }

  function updateListEmail(field, index, value) {
    setForm((prev) => ({
      ...prev,
      [field]: prev[field].map((email, i) => (i === index ? value : email)),
    }))
  }

  function addListEmail(field, max) {
    setForm((prev) => {
      if (prev[field].length >= max) return prev
      return { ...prev, [field]: [...prev[field], ''] }
    })
  }

  function removeListEmail(field, index) {
    setForm((prev) => ({
      ...prev,
      [field]:
        prev[field].length <= 1
          ? ['']
          : prev[field].filter((_, i) => i !== index),
    }))
  }

  function toggleProvider(field, id) {
    setForm((prev) => {
      const current = prev[field] || []
      const next = current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id]
      return {
        ...prev,
        [field]: next,
        razorpayAccountId:
          field === 'existingPaymentProviders' && !next.includes('razorpay')
            ? ''
            : prev.razorpayAccountId,
        razorpayKeyId:
          field === 'existingPaymentProviders' && !next.includes('razorpay')
            ? ''
            : prev.razorpayKeyId,
        cashfreeAppId:
          field === 'existingPaymentProviders' && !next.includes('cashfree')
            ? ''
            : prev.cashfreeAppId,
        cashfreeSecretKey:
          field === 'existingPaymentProviders' && !next.includes('cashfree')
            ? ''
            : prev.cashfreeSecretKey,
      }
    })
  }

  function toggleAllProviders(field) {
    setForm((prev) => {
      const all = PAYMENT_PROVIDERS.map((p) => p.id)
      const current = prev[field] || []
      const allOn = all.every((id) => current.includes(id))
      const next = allOn ? [] : all
      return {
        ...prev,
        [field]: next,
        ...(field === 'existingPaymentProviders'
          ? {
              razorpayAccountId: next.includes('razorpay')
                ? prev.razorpayAccountId
                : '',
              razorpayKeyId: next.includes('razorpay') ? prev.razorpayKeyId : '',
              cashfreeAppId: next.includes('cashfree') ? prev.cashfreeAppId : '',
              cashfreeSecretKey: next.includes('cashfree')
                ? prev.cashfreeSecretKey
                : '',
            }
          : {}),
      }
    })
  }

  async function handleLogoChange(event) {
    const input = event.target
    const file = input.files?.[0] ?? null

    if (logoPreview) {
      URL.revokeObjectURL(logoPreview)
      setLogoPreview('')
    }

    if (!file) {
      updateField('tenantLogo', null)
      return
    }

    try {
      const compressed = await compressImage(file, {
        maxWidth: 800,
        maxHeight: 800,
        quality: 0.8,
        maxBytes: 200 * 1024,
      })
      updateField('tenantLogo', compressed)
      setLogoPreview(URL.createObjectURL(compressed))
    } catch {
      updateField('tenantLogo', file)
      setLogoPreview(URL.createObjectURL(file))
    }
  }

  function handleCloseSuccessModal() {
    setIsSuccessModalOpen(false)
    setSubmittedSummary(null)
    setForm(INITIAL_FORM)
    setShowExtraContacts(false)
    setAreBranchesOpen(false)
    if (logoPreview) {
      URL.revokeObjectURL(logoPreview)
      setLogoPreview('')
    }
  }

  useEffect(() => {
    if (!isSuccessModalOpen) return undefined
    closeModalRef.current?.focus()
    function onKeyDown(event) {
      if (event.key === 'Escape') handleCloseSuccessModal()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isSuccessModalOpen])

  async function handleSubmit(event) {
    event.preventDefault()
    setErrorMessage('')

    if (!form.tenantName.trim()) {
      setErrorMessage('Organization name is required.')
      return
    }
    if (!form.email.trim() || !EMAIL_PATTERN.test(form.email.trim())) {
      setErrorMessage('Enter a valid primary email.')
      return
    }
    if (!/^\d{10}$/.test(form.phone.trim())) {
      setErrorMessage('Enter a 10-digit primary phone number.')
      return
    }

    for (const [label, value] of [
      ['secondary email', form.secondaryEmail],
      ['tertiary email', form.tertiaryEmail],
    ]) {
      const email = value.trim()
      if (email && !EMAIL_PATTERN.test(email)) {
        setErrorMessage(`Enter a valid ${label}.`)
        return
      }
    }
    for (const [label, value] of [
      ['secondary phone', form.secondaryPhone],
      ['tertiary phone', form.tertiaryPhone],
    ]) {
      const phone = value.trim()
      if (phone && !/^\d{10}$/.test(phone)) {
        setErrorMessage(`Enter a 10-digit ${label}.`)
        return
      }
    }

    const opsAdminEmails = form.opsAdminEmails
      .map((email) => email.trim())
      .filter(Boolean)
    if (opsAdminEmails.some((email) => !EMAIL_PATTERN.test(email))) {
      setErrorMessage('Ops admin emails must be valid.')
      return
    }

    const gst = form.gst.trim().toUpperCase()
    if (gst && !GSTIN_PATTERN.test(gst)) {
      setErrorMessage('Enter a valid 15-character GSTIN.')
      return
    }

    if (form.wantsCoOwners === 'yes') {
      const emails = form.coOwnerEmails.map((email) => email.trim()).filter(Boolean)
      if (!emails.length) {
        setErrorMessage('Add at least one co-owner email.')
        return
      }
      if (emails.some((email) => !EMAIL_PATTERN.test(email))) {
        setErrorMessage('Enter valid co-owner emails.')
        return
      }
    }

    if (!form.branches.some(isBranchComplete)) {
      setAreBranchesOpen(true)
      setErrorMessage(
        'At least one service location is required (branch name, address line 1, locality, city, and 6-digit pincode).'
      )
      return
    }
    const incompleteBranch = form.branches.find(
      (branch) =>
        (branch.name.trim() ||
          branch.addressLine1.trim() ||
          branch.addressLine2.trim() ||
          branch.locality.trim() ||
          branch.city.trim() ||
          branch.pincode.trim()) &&
        !isBranchComplete(branch)
    )
    if (incompleteBranch) {
      setAreBranchesOpen(true)
      setErrorMessage(
        'Complete each service location with branch name, address line 1, locality, city, and 6-digit pincode.'
      )
      return
    }

    if (form.requestedPlan == null || form.requestedPlan === '') {
      setErrorMessage('Select a subscription plan.')
      return
    }

    if (form.needWebsite !== 'yes') {
      if (!derivedSlug || !SLUG_PATTERN.test(derivedSlug)) {
        setErrorMessage('Subdomain must be at least 3 characters (a-z, 0-9, hyphen).')
        return
      }
      if (slugStatus.state === 'checking') {
        setErrorMessage('Please wait while we check subdomain availability.')
        return
      }
      if (slugStatus.state === 'taken' || slugStatus.state === 'error') {
        setErrorMessage(
          slugStatus.message || 'Choose an available subdomain before submitting.'
        )
        return
      }
      if (slugStatus.state !== 'available') {
        setErrorMessage('Choose an available subdomain before submitting.')
        return
      }
    } else if (!form.domain.trim()) {
      setErrorMessage('Enter the domain for your customized website.')
      return
    }

    if (form.hasOwnPaymentGateway === 'yes') {
      if (!(form.existingPaymentProviders || []).length) {
        setErrorMessage('Select at least one payment provider to connect.')
        return
      }
      if (form.existingPaymentProviders.includes('razorpay')) {
        if (!form.razorpayAccountId.trim() || !form.razorpayKeyId.trim()) {
          setErrorMessage('Enter Razorpay account ID and key ID.')
          return
        }
      }
      if (form.existingPaymentProviders.includes('cashfree')) {
        if (!form.cashfreeAppId.trim() || !form.cashfreeSecretKey.trim()) {
          setErrorMessage('Enter Cashfree App ID and secret key.')
          return
        }
      }
    } else if (!(form.providedPaymentProviders || []).length) {
      setErrorMessage('Select at least one payment gateway for us to provide.')
      return
    }

    setIsSubmitting(true)
    try {
      await submitOnboardingRequest({ ...form, gst })
      setSubmittedSummary({
        tenantName: form.tenantName.trim(),
        email: form.email.trim(),
        branchCount: form.branches.filter((branch) => branch.name.trim()).length,
      })
      setIsSuccessModalOpen(true)
    } catch (error) {
      setErrorMessage(error.message || 'Could not submit onboarding request.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section
      ref={sectionRef}
      id="onboarding"
      className="onboarding reveal"
      aria-labelledby="onboarding-heading"
    >
      <div className="onboarding-inner">
        <header className="onboarding-header">
          <p className="onboarding-eyebrow">Get started</p>
          <h2 id="onboarding-heading">Tenant onboarding</h2>
          <p className="onboarding-lead">
            Share a few details about your care organization. We will set up your
            O-HM profile, branches, and optional website.
          </p>
        </header>

        <form className="onboarding-form" onSubmit={handleSubmit}>
          <section className="form-section" aria-labelledby="basics-heading">
            <div className="form-section-head">
              <span className="form-step" aria-hidden="true">
                1
              </span>
              <div>
                <h3 id="basics-heading">Organization basics</h3>
                <p>Who you are and how we can reach you.</p>
              </div>
            </div>

            <div className="form-row form-row-2">
              <div className="form-field">
                <label htmlFor="tenantName">Organization name</label>
                <input
                  id="tenantName"
                  name="tenantName"
                  type="text"
                  required
                  autoComplete="organization"
                  value={form.tenantName}
                  onChange={(event) => updateField('tenantName', event.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="requestedPlan">Subscription plan</label>
                <select
                  id="requestedPlan"
                  name="requestedPlan"
                  required
                  value={form.requestedPlan ?? ''}
                  disabled={plansLoading}
                  onChange={(event) => {
                    const value = event.target.value
                    updateField(
                      'requestedPlan',
                      value === '' ? null : Number(value) || value
                    )
                  }}
                >
                  <option value="">
                    {plansLoading ? 'Loading plans…' : 'Select a plan'}
                  </option>
                  {plans.map((plan) => (
                    <option key={plan.id} value={plan.id}>
                      {plan.name || plan.title || `Plan ${plan.id}`}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-row form-row-2">
              <div className="form-field">
                <label htmlFor="email">Email</label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={form.email}
                  onChange={(event) => updateField('email', event.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="phone">Phone</label>
                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  required
                  inputMode="numeric"
                  autoComplete="tel"
                  maxLength={10}
                  pattern="[0-9]{10}"
                  placeholder="10-digit mobile"
                  title="Enter a 10-digit phone number"
                  value={form.phone}
                  onChange={(event) => {
                    const digits = event.target.value.replace(/\D/g, '').slice(0, 10)
                    updateField('phone', digits)
                  }}
                />
              </div>
            </div>

            <div className="extra-contacts">
              <button
                type="button"
                className="extra-contacts-toggle"
                aria-expanded={showExtraContacts}
                onClick={() => setShowExtraContacts((open) => !open)}
              >
                Secondary & tertiary contacts (optional)
                <span aria-hidden="true">{showExtraContacts ? '−' : '+'}</span>
              </button>
              {showExtraContacts ? (
                <div className="extra-contacts-panel">
                  <div className="form-row form-row-2">
                    <div className="form-field">
                      <label htmlFor="secondaryEmail">Secondary email</label>
                      <input
                        id="secondaryEmail"
                        type="email"
                        autoComplete="email"
                        value={form.secondaryEmail}
                        onChange={(event) =>
                          updateField('secondaryEmail', event.target.value)
                        }
                      />
                    </div>
                    <div className="form-field">
                      <label htmlFor="secondaryPhone">Secondary phone</label>
                      <input
                        id="secondaryPhone"
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        value={form.secondaryPhone}
                        onChange={(event) =>
                          updateField(
                            'secondaryPhone',
                            event.target.value.replace(/\D/g, '').slice(0, 10)
                          )
                        }
                      />
                    </div>
                  </div>
                  <div className="form-row form-row-2">
                    <div className="form-field">
                      <label htmlFor="tertiaryEmail">Tertiary email</label>
                      <input
                        id="tertiaryEmail"
                        type="email"
                        autoComplete="email"
                        value={form.tertiaryEmail}
                        onChange={(event) =>
                          updateField('tertiaryEmail', event.target.value)
                        }
                      />
                    </div>
                    <div className="form-field">
                      <label htmlFor="tertiaryPhone">Tertiary phone</label>
                      <input
                        id="tertiaryPhone"
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        value={form.tertiaryPhone}
                        onChange={(event) =>
                          updateField(
                            'tertiaryPhone',
                            event.target.value.replace(/\D/g, '').slice(0, 10)
                          )
                        }
                      />
                    </div>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="ops-admins-fields">
              <div className="list-header">
                <p className="branches-hint">Ops admin emails (optional)</p>
                {form.opsAdminEmails.length < MAX_OPS_ADMINS ? (
                  <button
                    type="button"
                    className="branch-add"
                    onClick={() => addListEmail('opsAdminEmails', MAX_OPS_ADMINS)}
                  >
                    + Add ops email
                  </button>
                ) : null}
              </div>
              <div className="co-owners-grid">
                {form.opsAdminEmails.map((email, index) => (
                  <div key={index} className="co-owner-row">
                    <div className="form-field">
                      <label htmlFor={`ops-admin-email-${index}`}>
                        Ops admin email {index + 1}
                      </label>
                      <input
                        id={`ops-admin-email-${index}`}
                        type="email"
                        autoComplete="email"
                        placeholder="ops1@example.com"
                        value={email}
                        onChange={(event) =>
                          updateListEmail('opsAdminEmails', index, event.target.value)
                        }
                      />
                    </div>
                    {form.opsAdminEmails.length > 1 ? (
                      <button
                        type="button"
                        className="branch-remove"
                        onClick={() => removeListEmail('opsAdminEmails', index)}
                      >
                        Remove
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>

            <div className="form-row form-row-2 setup-options-row">
              <div className="form-field">
                <label htmlFor="gst">GSTIN (optional)</label>
                <input
                  id="gst"
                  name="gst"
                  type="text"
                  maxLength={15}
                  placeholder="22AAAAA0000A1Z5"
                  spellCheck={false}
                  value={form.gst}
                  onChange={(event) => {
                    const next = event.target.value
                      .toUpperCase()
                      .replace(/[^0-9A-Z]/g, '')
                      .slice(0, 15)
                    updateField('gst', next)
                  }}
                />
              </div>
              <YesNo
                name="wantsCoOwners"
                legend="Co-owners?"
                value={form.wantsCoOwners}
                onChange={(value) => {
                  if (value === 'no') {
                    setForm((prev) => ({
                      ...prev,
                      wantsCoOwners: 'no',
                      coOwnerEmails: [''],
                    }))
                    return
                  }
                  updateField('wantsCoOwners', value)
                }}
              />
            </div>

            {form.wantsCoOwners === 'yes' ? (
              <div className="co-owners-fields conditional-panel">
                <p className="branches-hint">
                  Add up to {MAX_CO_OWNERS} co-owner emails for this organization.
                </p>
                <div className="co-owners-grid">
                  {form.coOwnerEmails.map((email, index) => (
                    <div key={index} className="co-owner-row">
                      <div className="form-field">
                        <label htmlFor={`co-owner-email-${index}`}>
                          Co-owner email {index + 1}
                        </label>
                        <input
                          id={`co-owner-email-${index}`}
                          type="email"
                          required
                          autoComplete="email"
                          value={email}
                          onChange={(event) =>
                            updateListEmail('coOwnerEmails', index, event.target.value)
                          }
                        />
                      </div>
                      {form.coOwnerEmails.length > 1 ? (
                        <button
                          type="button"
                          className="branch-remove"
                          onClick={() => removeListEmail('coOwnerEmails', index)}
                        >
                          Remove
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
                {form.coOwnerEmails.length < MAX_CO_OWNERS ? (
                  <button
                    type="button"
                    className="branch-add"
                    onClick={() => addListEmail('coOwnerEmails', MAX_CO_OWNERS)}
                  >
                    Add another co-owner
                  </button>
                ) : null}
              </div>
            ) : null}

            <div className="form-row">
              <div className="form-field">
                <span className="field-label" id="logo-label">
                  Organization logo (optional)
                </span>
                <label htmlFor="tenantLogo" className="logo-upload">
                  {logoPreview ? (
                    <img
                      src={logoPreview}
                      alt={`Preview of ${form.tenantName || 'organization'} logo`}
                      className="logo-preview"
                    />
                  ) : (
                    <span className="logo-upload-copy">
                      <strong>Choose an image</strong>
                      <span>PNG or JPG, square works best · max ~200KB</span>
                    </span>
                  )}
                  <input
                    id="tenantLogo"
                    name="tenantLogo"
                    type="file"
                    accept="image/*"
                    aria-labelledby="logo-label"
                    onChange={handleLogoChange}
                  />
                </label>
              </div>
            </div>
          </section>

          <section className="form-section" aria-labelledby="locations-heading">
            <div className="form-section-head">
              <span className="form-step" aria-hidden="true">
                2
              </span>
              <div>
                <h3 id="locations-heading">Service locations</h3>
                <p>At least one complete branch is required.</p>
              </div>
            </div>

            <div className={`branches-accordion${areBranchesOpen ? ' is-open' : ''}`}>
              <button
                type="button"
                className="branches-accordion-trigger"
                aria-expanded={areBranchesOpen}
                onClick={() => setAreBranchesOpen((open) => !open)}
              >
                <span className="branches-accordion-title">
                  Branches
                  <span className="required-star" aria-hidden="true">
                    *
                  </span>
                </span>
                <span className="branches-accordion-meta">
                  {form.branches.filter(isBranchComplete).length > 0
                    ? `${form.branches.filter(isBranchComplete).length} added`
                    : 'Required · click to add'}
                </span>
                <span className="branches-accordion-chevron" aria-hidden="true" />
              </button>

              {areBranchesOpen ? (
                <div className="branches-fields">
                  {form.branches.map((branch, index) => (
                    <div key={index} className="branch-block">
                      <div className="branch-block-header">
                        <span>Branch {index + 1}</span>
                        {form.branches.length > 1 ? (
                          <button
                            type="button"
                            className="branch-remove"
                            onClick={() => removeBranch(index)}
                          >
                            Remove
                          </button>
                        ) : null}
                      </div>
                      <div className="form-row">
                        <div className="form-field">
                          <label htmlFor={`branch-name-${index}`}>Name</label>
                          <input
                            id={`branch-name-${index}`}
                            type="text"
                            required={areBranchesOpen}
                            value={branch.name}
                            onChange={(event) =>
                              updateBranch(index, 'name', event.target.value)
                            }
                          />
                        </div>
                      </div>
                      <div className="form-row form-row-2">
                        <div className="form-field">
                          <label htmlFor={`branch-address-line1-${index}`}>
                            Address line 1
                          </label>
                          <input
                            id={`branch-address-line1-${index}`}
                            type="text"
                            required={areBranchesOpen}
                            value={branch.addressLine1}
                            onChange={(event) =>
                              updateBranch(index, 'addressLine1', event.target.value)
                            }
                          />
                        </div>
                        <div className="form-field">
                          <label htmlFor={`branch-address-line2-${index}`}>
                            Address line 2
                          </label>
                          <input
                            id={`branch-address-line2-${index}`}
                            type="text"
                            value={branch.addressLine2}
                            onChange={(event) =>
                              updateBranch(index, 'addressLine2', event.target.value)
                            }
                          />
                        </div>
                      </div>
                      <div className="form-row form-row-3">
                        <div className="form-field">
                          <label htmlFor={`branch-locality-${index}`}>Locality</label>
                          <input
                            id={`branch-locality-${index}`}
                            type="text"
                            required={areBranchesOpen}
                            value={branch.locality}
                            onChange={(event) =>
                              updateBranch(index, 'locality', event.target.value)
                            }
                          />
                        </div>
                        <div className="form-field">
                          <label htmlFor={`branch-city-${index}`}>City</label>
                          <input
                            id={`branch-city-${index}`}
                            type="text"
                            required={areBranchesOpen}
                            value={branch.city}
                            onChange={(event) =>
                              updateBranch(index, 'city', event.target.value)
                            }
                          />
                        </div>
                        <div className="form-field">
                          <label htmlFor={`branch-pincode-${index}`}>Pincode</label>
                          <input
                            id={`branch-pincode-${index}`}
                            type="text"
                            required={areBranchesOpen}
                            inputMode="numeric"
                            maxLength={6}
                            value={branch.pincode}
                            onChange={(event) => {
                              const digits = event.target.value
                                .replace(/\D/g, '')
                                .slice(0, 6)
                              updateBranch(index, 'pincode', digits)
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                  <button type="button" className="branch-add" onClick={addBranch}>
                    + Add branch
                  </button>
                </div>
              ) : null}
            </div>
          </section>

          <section className="form-section" aria-labelledby="website-heading">
            <div className="form-section-head">
              <span className="form-step" aria-hidden="true">
                3
              </span>
              <div>
                <h3 id="website-heading">Website & ERP</h3>
                <p>Domain preference and current systems.</p>
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="existingWebsite">Current website (optional)</label>
              <input
                id="existingWebsite"
                type="url"
                inputMode="url"
                placeholder="https://www.example.com"
                value={form.existingWebsite}
                onChange={(event) => updateField('existingWebsite', event.target.value)}
              />
              <p className="field-hint">
                Your live site today, if you have one — separate from the O-HM address below.
              </p>
            </div>

            <YesNo
              name="needWebsite"
              legend="Do you need a customized website?"
              value={form.needWebsite}
              onChange={(value) => {
                setForm((prev) => ({
                  ...prev,
                  needWebsite: value,
                  domain: value === 'yes' ? prev.domain : '',
                  slug: value === 'no' ? prev.slug : '',
                }))
              }}
            />

            {form.needWebsite === 'yes' ? (
              <div className="form-field conditional-panel">
                <label htmlFor="domain">New website domain</label>
                <input
                  id="domain"
                  type="text"
                  required
                  placeholder="care.example.com"
                  value={form.domain}
                  onChange={(event) => updateField('domain', event.target.value)}
                />
              </div>
            ) : (
              <div className="form-field conditional-panel">
                <label htmlFor="slug">Free subdomain (slug)</label>
                <div className="domain-input-wrap">
                  <input
                    id="slug"
                    type="text"
                    minLength={3}
                    placeholder="subdomain"
                    value={form.slug}
                    onChange={(event) =>
                      updateField('slug', normalizeSlug(event.target.value))
                    }
                    aria-describedby="slug-hint slug-availability"
                    aria-invalid={
                      slugStatus.state === 'taken' || slugStatus.state === 'error'
                    }
                  />
                  <span className="domain-suffix" aria-hidden="true">
                    .o-hm.com
                  </span>
                </div>
                <p id="slug-hint" className="field-hint">
                  {derivedSlug
                    ? `${ohmPreviewUrl} will be your O-HM address${
                        form.slug ? '' : ' (from organization name if left blank)'
                      }`
                    : 'Leave blank to derive from organization name, or type a custom slug.'}
                </p>
                {slugStatus.message ? (
                  <p
                    id="slug-availability"
                    className={`slug-availability is-${slugStatus.state}`}
                    role="status"
                  >
                    {slugStatus.message}
                  </p>
                ) : null}
              </div>
            )}

            <div className="form-row form-row-2 setup-options-row">
              <YesNo
                name="needErp"
                legend="Want us to set up an ERP for your business?"
                value={form.needErp}
                onChange={(value) => {
                  setForm((prev) => ({
                    ...prev,
                    needErp: value,
                    currentErp: '',
                  }))
                }}
              />

              <div className="form-field">
                <label htmlFor="currentErp">
                  {form.needErp === 'yes'
                    ? 'Choose your ERP'
                    : 'Existing ERP you are using'}
                </label>
                <select
                  id="currentErp"
                  value={
                    !form.currentErp
                      ? ''
                      : ERP_OPTIONS.includes(form.currentErp)
                        ? form.currentErp
                        : 'Others'
                  }
                  onChange={(event) => updateField('currentErp', event.target.value)}
                >
                  <option value="">
                    {form.needErp === 'yes' ? 'Select ERP' : 'Select existing ERP'}
                  </option>
                  {ERP_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
                {form.currentErp === 'Others' ||
                (form.currentErp && !ERP_OPTIONS.includes(form.currentErp)) ? (
                  <input
                    className="erp-other-input"
                    type="text"
                    placeholder="Enter ERP name"
                    value={form.currentErp === 'Others' ? '' : form.currentErp}
                    onChange={(event) =>
                      updateField('currentErp', event.target.value.trim() || 'Others')
                    }
                  />
                ) : null}
              </div>
            </div>
          </section>

          <section className="form-section" aria-labelledby="payment-heading">
            <div className="form-section-head">
              <span className="form-step" aria-hidden="true">
                4
              </span>
              <div>
                <h3 id="payment-heading">Payment gateway</h3>
                <p>
                  If you already have an account (e.g. Razorpay), connect it. If not, we
                  can provide one.
                </p>
              </div>
            </div>

            <YesNo
              name="hasOwnPaymentGateway"
              legend="Do you already have your own payment gateway?"
              value={form.hasOwnPaymentGateway}
              onChange={(value) => {
                setForm((prev) => ({
                  ...prev,
                  hasOwnPaymentGateway: value,
                  existingPaymentProviders:
                    value === 'yes' ? prev.existingPaymentProviders : [],
                  providedPaymentProviders:
                    value === 'no' ? prev.providedPaymentProviders : [],
                  razorpayAccountId: value === 'yes' ? prev.razorpayAccountId : '',
                  razorpayKeyId: value === 'yes' ? prev.razorpayKeyId : '',
                  cashfreeAppId: value === 'yes' ? prev.cashfreeAppId : '',
                  cashfreeSecretKey: value === 'yes' ? prev.cashfreeSecretKey : '',
                }))
              }}
            />

            {form.hasOwnPaymentGateway === 'yes' ? (
              <div className="provider-block">
                <div className="list-header">
                  <p className="provider-label">
                    Connect your payment providers
                    <span className="required-star" aria-hidden="true">
                      *
                    </span>
                  </p>
                  <button
                    type="button"
                    className="branch-add"
                    onClick={() => toggleAllProviders('existingPaymentProviders')}
                  >
                    {(form.existingPaymentProviders || []).length ===
                    PAYMENT_PROVIDERS.length
                      ? 'Clear all'
                      : 'Select all'}
                  </button>
                </div>
                <div className="provider-options">
                  {PAYMENT_PROVIDERS.map((provider) => (
                    <label key={`exist-${provider.id}`} className="provider-option">
                      <input
                        type="checkbox"
                        checked={(form.existingPaymentProviders || []).includes(
                          provider.id
                        )}
                        onChange={() =>
                          toggleProvider('existingPaymentProviders', provider.id)
                        }
                      />
                      {provider.label}
                    </label>
                  ))}
                </div>

                {(form.existingPaymentProviders || []).includes('razorpay') ? (
                  <div className="form-row form-row-2">
                    <div className="form-field">
                      <label htmlFor="razorpayAccountId">Razorpay account ID</label>
                      <input
                        id="razorpayAccountId"
                        type="text"
                        required
                        placeholder="acc_xxxxxxxx"
                        value={form.razorpayAccountId}
                        onChange={(event) =>
                          updateField('razorpayAccountId', event.target.value.trim())
                        }
                      />
                    </div>
                    <div className="form-field">
                      <label htmlFor="razorpayKeyId">Razorpay key ID</label>
                      <input
                        id="razorpayKeyId"
                        type="text"
                        required
                        placeholder="rzp_live_xxxxxxxx"
                        value={form.razorpayKeyId}
                        onChange={(event) =>
                          updateField('razorpayKeyId', event.target.value.trim())
                        }
                      />
                    </div>
                  </div>
                ) : null}

                {(form.existingPaymentProviders || []).includes('cashfree') ? (
                  <div className="form-row form-row-2">
                    <div className="form-field">
                      <label htmlFor="cashfreeAppId">Cashfree App ID</label>
                      <input
                        id="cashfreeAppId"
                        type="text"
                        required
                        value={form.cashfreeAppId}
                        onChange={(event) =>
                          updateField('cashfreeAppId', event.target.value.trim())
                        }
                      />
                    </div>
                    <div className="form-field">
                      <label htmlFor="cashfreeSecretKey">Cashfree secret key</label>
                      <input
                        id="cashfreeSecretKey"
                        type="password"
                        required
                        autoComplete="off"
                        value={form.cashfreeSecretKey}
                        onChange={(event) =>
                          updateField('cashfreeSecretKey', event.target.value.trim())
                        }
                      />
                    </div>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="provider-block">
                <div className="list-header">
                  <p className="provider-label">
                    Payment gateways for us to provide
                    <span className="required-star" aria-hidden="true">
                      *
                    </span>
                  </p>
                  <button
                    type="button"
                    className="branch-add"
                    onClick={() => toggleAllProviders('providedPaymentProviders')}
                  >
                    {(form.providedPaymentProviders || []).length ===
                    PAYMENT_PROVIDERS.length
                      ? 'Clear all'
                      : 'Select all'}
                  </button>
                </div>
                <div className="provider-options">
                  {PAYMENT_PROVIDERS.map((provider) => (
                    <label key={`prov-${provider.id}`} className="provider-option">
                      <input
                        type="checkbox"
                        checked={(form.providedPaymentProviders || []).includes(
                          provider.id
                        )}
                        onChange={() =>
                          toggleProvider('providedPaymentProviders', provider.id)
                        }
                      />
                      {provider.label}
                    </label>
                  ))}
                </div>
              </div>
            )}
          </section>

          <div className="form-actions">
            <div className="form-actions-copy">
              <p className="form-actions-note">
                No payment needed now — we will review and follow up by email.
              </p>
              {errorMessage ? (
                <p className="form-error" role="alert">
                  {errorMessage}
                </p>
              ) : null}
            </div>
            <button
              type="submit"
              className="onboarding-submit"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Submitting…' : 'Submit onboarding request'}
            </button>
          </div>
        </form>

        {isSuccessModalOpen && submittedSummary ? (
          <div
            className="onboarding-modal-backdrop"
            role="presentation"
            onClick={handleCloseSuccessModal}
          >
            <div
              className="onboarding-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby={successTitleId}
              onClick={(event) => event.stopPropagation()}
            >
              <p id={successTitleId} className="onboarding-success-title">
                Request received
              </p>
              <p>
                Thanks — we recorded <strong>{submittedSummary.tenantName}</strong>
                {submittedSummary.branchCount > 0
                  ? ` with ${submittedSummary.branchCount} branch${
                      submittedSummary.branchCount === 1 ? '' : 'es'
                    }`
                  : ''}
                . Our team will follow up at {submittedSummary.email}.
              </p>
              <button
                type="button"
                className="onboarding-submit"
                ref={closeModalRef}
                onClick={handleCloseSuccessModal}
              >
                Done
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  )
}

export default TenantOnboardingForm
