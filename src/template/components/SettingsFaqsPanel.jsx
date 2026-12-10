import { useCallback, useEffect, useState } from 'react'
import { FiEdit2, FiLoader, FiPlus, FiTrash2, FiX } from 'react-icons/fi'
import {
  createFaqTopic,
  deleteFaqTopic,
  listFaqTopics,
  updateFaqTopic,
} from '../api/faqApi'

const emptyQa = () => ({ question: '', answer: '' })

const emptyForm = () => ({
  id: null,
  topic: '',
  qanda: [emptyQa()],
})

const friendlyError = (error) => {
  const data = error?.response?.data || error?.data
  if (typeof data === 'string' && data.trim()) return data
  if (data?.detail) return String(data.detail)
  if (data?.message) return String(data.message)
  if (data && typeof data === 'object') {
    const parts = []
    Object.entries(data).forEach(([key, value]) => {
      if (Array.isArray(value) && value[0]) parts.push(`${key}: ${value[0]}`)
      else if (typeof value === 'string') parts.push(value)
    })
    if (parts.length) return parts.join(', ')
  }
  return error?.message || 'Something went wrong. Please try again.'
}

function SettingsFaqsPanel() {
  const [topics, setTopics] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [status, setStatus] = useState({ type: '', message: '' })
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [formError, setFormError] = useState('')
  const [deletingId, setDeletingId] = useState(null)

  const loadTopics = useCallback(async () => {
    setIsLoading(true)
    setLoadError('')
    try {
      const rows = await listFaqTopics({ ordering: 'topic' })
      setTopics(rows)
    } catch (error) {
      setTopics([])
      setLoadError(friendlyError(error))
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadTopics()
  }, [loadTopics])

  const openCreate = () => {
    setForm(emptyForm())
    setFormError('')
    setStatus({ type: '', message: '' })
    setShowForm(true)
  }

  const openEdit = (topic) => {
    setForm({
      id: topic.id,
      topic: topic.topic || '',
      qanda:
        Array.isArray(topic.qanda) && topic.qanda.length
          ? topic.qanda.map((qa) => ({
              question: qa.question || '',
              answer: qa.answer || '',
            }))
          : [emptyQa()],
    })
    setFormError('')
    setStatus({ type: '', message: '' })
    setShowForm(true)
  }

  const closeForm = () => {
    if (isSaving) return
    setShowForm(false)
    setForm(emptyForm())
    setFormError('')
  }

  const updateQa = (index, field, value) => {
    setForm((prev) => ({
      ...prev,
      qanda: prev.qanda.map((row, i) => (i === index ? { ...row, [field]: value } : row)),
    }))
  }

  const addQaRow = () => {
    setForm((prev) => ({ ...prev, qanda: [...prev.qanda, emptyQa()] }))
  }

  const removeQaRow = (index) => {
    setForm((prev) => {
      if (prev.qanda.length <= 1) return prev
      return { ...prev, qanda: prev.qanda.filter((_, i) => i !== index) }
    })
  }

  const handleSave = async (event) => {
    event.preventDefault()
    const topic = String(form.topic || '').trim()
    const qanda = form.qanda
      .map((row) => ({
        question: String(row.question || '').trim(),
        answer: String(row.answer || '').trim(),
      }))
      .filter((row) => row.question && row.answer)

    if (!topic) {
      setFormError('Topic is required.')
      return
    }
    if (!qanda.length) {
      setFormError('Add at least one question and answer.')
      return
    }

    setIsSaving(true)
    setFormError('')
    setStatus({ type: '', message: '' })
    try {
      if (form.id != null) {
        await updateFaqTopic(form.id, { topic, qanda })
        setStatus({ type: 'success', message: 'FAQ topic updated.' })
      } else {
        await createFaqTopic({ topic, qanda })
        setStatus({ type: 'success', message: 'FAQ topic created.' })
      }
      setShowForm(false)
      setForm(emptyForm())
      await loadTopics()
    } catch (error) {
      setFormError(friendlyError(error))
    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async (topic) => {
    if (!topic?.id) return
    const ok = window.confirm(`Delete FAQ topic “${topic.topic}”?`)
    if (!ok) return

    setDeletingId(topic.id)
    setStatus({ type: '', message: '' })
    try {
      await deleteFaqTopic(topic.id)
      setStatus({ type: 'success', message: 'FAQ topic deleted.' })
      if (String(form.id) === String(topic.id)) closeForm()
      await loadTopics()
    } catch (error) {
      setStatus({ type: 'error', message: friendlyError(error) })
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="space-y-4 p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">FAQ&apos;s</h2>
          <p className="mt-1 text-sm text-slate-500">
            Manage FAQ topics and Q&amp;A shown on the home page.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-700"
        >
          <FiPlus className="h-4 w-4" />
          Add FAQ topic
        </button>
      </div>

      {status.message ? (
        <div
          className={`rounded-xl border px-3 py-2 text-sm ${
            status.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
          role="status"
        >
          {status.message}
        </div>
      ) : null}

      {showForm ? (
        <form
          onSubmit={handleSave}
          className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-800">
              {form.id != null ? 'Edit FAQ topic' : 'New FAQ topic'}
            </h3>
            <button
              type="button"
              onClick={closeForm}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              aria-label="Close form"
            >
              <FiX className="h-4 w-4" />
            </button>
          </div>

          {formError ? (
            <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {formError}
            </div>
          ) : null}

          <label className="mb-3 block">
            <span className="mb-1 block text-xs font-semibold text-slate-600">Topic</span>
            <input
              type="text"
              value={form.topic}
              onChange={(e) => setForm((prev) => ({ ...prev, topic: e.target.value }))}
              placeholder="Home Healthcare & Nursing"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              disabled={isSaving}
              required
            />
          </label>

          <div className="space-y-3">
            {form.qanda.map((row, index) => (
              <div
                key={`qa-${index}`}
                className="rounded-xl border border-slate-200 bg-white p-3"
              >
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Q&amp;A {index + 1}
                  </p>
                  {form.qanda.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => removeQaRow(index)}
                      className="text-xs font-semibold text-rose-600 hover:text-rose-700"
                      disabled={isSaving}
                    >
                      Remove
                    </button>
                  ) : null}
                </div>
                <label className="mb-2 block">
                  <span className="mb-1 block text-xs font-medium text-slate-600">Question</span>
                  <input
                    type="text"
                    value={row.question}
                    onChange={(e) => updateQa(index, 'question', e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                    disabled={isSaving}
                    required
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-slate-600">Answer</span>
                  <textarea
                    value={row.answer}
                    onChange={(e) => updateQa(index, 'answer', e.target.value)}
                    rows={3}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                    disabled={isSaving}
                    required
                  />
                </label>
              </div>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={addQaRow}
              disabled={isSaving}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <FiPlus className="h-3.5 w-3.5" />
              Add Q&amp;A
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              {isSaving ? <FiLoader className="h-3.5 w-3.5 animate-spin" /> : null}
              {form.id != null ? 'Save changes' : 'Create topic'}
            </button>
          </div>
        </form>
      ) : null}

      {isLoading ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-10 text-center text-sm text-slate-500">
          Loading FAQ topics…
        </div>
      ) : loadError ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-6 text-sm text-rose-700">
          <p>{loadError}</p>
          <button
            type="button"
            onClick={loadTopics}
            className="mt-3 text-sm font-semibold text-rose-800 underline"
          >
            Retry
          </button>
        </div>
      ) : topics.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-4 py-10 text-center text-sm text-slate-500">
          No FAQ topics yet. Add one to show on the home page.
        </div>
      ) : (
        <ul className="space-y-3">
          {topics.map((topic) => (
            <li
              key={topic.id || topic.topic}
              className="rounded-2xl border border-slate-200 bg-white p-4"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-slate-900">{topic.topic}</h3>
                  <p className="mt-1 text-xs text-slate-500">
                    {topic.qanda.length} question{topic.qanda.length === 1 ? '' : 's'}
                  </p>
                  <ul className="mt-2 space-y-1">
                    {topic.qanda.slice(0, 2).map((qa) => (
                      <li key={qa.id || qa.question} className="truncate text-xs text-slate-600">
                        • {qa.question}
                      </li>
                    ))}
                    {topic.qanda.length > 2 ? (
                      <li className="text-xs font-medium text-slate-500">
                        +{topic.qanda.length - 2} more
                      </li>
                    ) : null}
                  </ul>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(topic)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <FiEdit2 className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(topic)}
                    disabled={deletingId === topic.id}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-60"
                  >
                    {deletingId === topic.id ? (
                      <FiLoader className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <FiTrash2 className="h-3.5 w-3.5" />
                    )}
                    Delete
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default SettingsFaqsPanel
