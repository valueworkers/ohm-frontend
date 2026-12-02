import { useEffect, useState } from 'react'
import {
  createCatalogResource,
  deleteCatalogResource,
  fetchCatalogResources,
  updateCatalogResource,
} from '../../api/catalog'

function ResourcesDashboard() {
  const [resources, setResources] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [statusMessage, setStatusMessage] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState({ name: '', description: '', is_active: true })

  async function loadResources() {
    setIsLoading(true)
    setErrorMessage('')
    try {
      const { results } = await fetchCatalogResources(null, { page: 1, pageSize: 100 })
      setResources(results)
    } catch (error) {
      setResources([])
      setErrorMessage(error.message || 'Could not load resources.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadResources()
  }, [])

  function resetForm() {
    setEditingId(null)
    setForm({ name: '', description: '', is_active: true })
  }

  function startEdit(row) {
    setEditingId(row.id)
    setForm({
      name: row.name || row.label || '',
      description: row.raw?.description || row.description || '',
      is_active: row.raw?.is_active !== false,
    })
    setStatusMessage('')
  }

  async function handleSave(event) {
    event.preventDefault()
    setIsSaving(true)
    setErrorMessage('')
    setStatusMessage('')
    try {
      if (editingId) {
        await updateCatalogResource(null, editingId, form)
        setStatusMessage('Resource updated.')
      } else {
        await createCatalogResource(null, form)
        setStatusMessage('Resource created.')
      }
      resetForm()
      await loadResources()
    } catch (error) {
      setErrorMessage(error.message || 'Could not save resource.')
    } finally {
      setIsSaving(false)
    }
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this resource?')) return
    setIsSaving(true)
    setErrorMessage('')
    try {
      await deleteCatalogResource(null, id)
      if (editingId === id) resetForm()
      setStatusMessage('Resource deleted.')
      await loadResources()
    } catch (error) {
      setErrorMessage(error.message || 'Could not delete resource.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Resources</h2>
          <p className="text-sm text-slate-500">Manage catalog resources for packages and services.</p>
        </div>
        <button
          type="button"
          onClick={loadResources}
          className="rounded-full border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Refresh
        </button>
      </div>

      {errorMessage ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">
          {errorMessage}
        </p>
      ) : null}
      {statusMessage ? (
        <p className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-800" role="status">
          {statusMessage}
        </p>
      ) : null}

      {isLoading ? (
        <p className="rounded-xl border border-slate-200 bg-white px-4 py-6 text-center text-sm text-slate-500">
          Loading resources…
        </p>
      ) : resources.length === 0 ? (
        <p className="rounded-xl border border-slate-200 bg-white px-4 py-6 text-center text-sm text-slate-500">
          No resources yet. Create one below.
        </p>
      ) : (
        <ul className="space-y-2">
          {resources.map((row) => (
            <li
              key={row.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3"
            >
              <div>
                <p className="font-semibold text-slate-900">{row.name || row.label}</p>
                {row.raw?.description ? (
                  <p className="text-sm text-slate-500">{row.raw.description}</p>
                ) : null}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="rounded-full border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  onClick={() => startEdit(row)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  className="rounded-full border border-rose-200 px-3 py-1.5 text-sm font-semibold text-rose-700 hover:bg-rose-50"
                  onClick={() => handleDelete(row.id)}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form
        onSubmit={handleSave}
        className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
      >
        <h3 className="text-base font-semibold text-slate-900">
          {editingId ? 'Edit resource' : 'Add resource'}
        </h3>
        <div>
          <label htmlFor="resource-name" className="block text-sm font-semibold text-slate-800">
            Name
          </label>
          <input
            id="resource-name"
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5"
            value={form.name}
            onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
            required
          />
        </div>
        <div>
          <label htmlFor="resource-description" className="block text-sm font-semibold text-slate-800">
            Description
          </label>
          <textarea
            id="resource-description"
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5"
            rows={3}
            value={form.description}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, description: event.target.value }))
            }
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex min-h-10 items-center rounded-full bg-teal-700 px-5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
          >
            {isSaving ? 'Saving…' : editingId ? 'Update resource' : 'Create resource'}
          </button>
          {editingId ? (
            <button
              type="button"
              className="inline-flex min-h-10 items-center rounded-full border border-slate-200 px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              onClick={resetForm}
            >
              Cancel
            </button>
          ) : null}
        </div>
      </form>
    </div>
  )
}

export default ResourcesDashboard
