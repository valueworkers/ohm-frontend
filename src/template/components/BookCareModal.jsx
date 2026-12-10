import { useEffect, useId, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { FiX } from 'react-icons/fi'
import { useTenant } from '../tenantContext'

function isAuthenticated() {
  return Boolean(localStorage.getItem('access_token') || localStorage.getItem('authUser'))
}

function BookCareModal({ open, onClose }) {
  const navigate = useNavigate()
  const { name: brandName } = useTenant()
  const titleId = useId()
  const dialogRef = useRef(null)
  const closeRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const t = window.setTimeout(() => closeRef.current?.focus(), 50)
    return () => {
      document.body.style.overflow = prev
      window.clearTimeout(t)
    }
  }, [open])

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const go = (path, state) => {
    onClose?.()
    if (!isAuthenticated()) {
      navigate('/login', { state: { from: path, bookingState: state } })
      return
    }
    navigate(path, { state })
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-4 bg-black/40"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.()
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-xl book-care-modal-enter"
      >
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3">
          <div>
            <h2 id={titleId} className="text-lg font-bold text-slate-900">
              Book care
            </h2>
            <p className="mt-1 text-sm text-slate-600">Choose where care should begin.</p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 text-slate-600 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
            aria-label="Close"
          >
            <FiX className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3 px-5 pb-5">
          <button
            type="button"
            onClick={() => go('/in-house', { locationType: 'In House' })}
            className="block w-full rounded-xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-teal-500 hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 group"
          >
            <h3 className="text-base font-semibold text-slate-900 group-hover:text-teal-700">
              At {brandName || 'Vaishnavi Medicare'} premises
            </h3>
            <p className="mt-1 text-sm text-slate-600">In-facility nursing and assisted living</p>
          </button>

          <button
            type="button"
            onClick={() => go('/senior-care', { locationType: 'Client Location' })}
            className="block w-full rounded-xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-teal-500 hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 group"
          >
            <h3 className="text-base font-semibold text-slate-900 group-hover:text-teal-700">
              At your location
            </h3>
            <p className="mt-1 text-sm text-slate-600">Home nursing and caregiver support</p>
          </button>
        </div>
      </div>
    </div>
  )
}

export default BookCareModal
