import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { FiEye, FiEyeOff } from 'react-icons/fi'
import {
  createOpsAdmin,
  deleteOpsAdmin,
  listOpsAdmins,
  updateOpsAdmin,
} from '../../api/opsAdmins'
import { isTenantAuthenticated } from '../api/tenantAuth'
import {
  addGroupMembers,
  listGroupMembers,
  listRoles,
  listUsers,
  removeGroupMember,
} from '../api/rolesApi'

const EMPTY_OPS = {
  first_name: '',
  last_name: '',
  email: '',
  phone: '',
  password: '',
  is_active: true,
}

function memberLabel(user) {
  return (
    user?.full_name ||
    [user?.first_name, user?.last_name].filter(Boolean).join(' ').trim() ||
    user?.email ||
    `User ${user?.id}`
  )
}

function RoleAssignments({ embedded = false }) {
  const canAccess = isTenantAuthenticated()
  const [roles, setRoles] = useState([])
  const [users, setUsers] = useState([])
  const [members, setMembers] = useState([])
  const [selectedGroupId, setSelectedGroupId] = useState('')
  const [selectedUserId, setSelectedUserId] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [statusMessage, setStatusMessage] = useState('')

  const [opsAdmins, setOpsAdmins] = useState([])
  const [isLoadingOps, setIsLoadingOps] = useState(true)
  const [opsFormOpen, setOpsFormOpen] = useState(false)
  const [opsForm, setOpsForm] = useState(EMPTY_OPS)
  const [editingOpsId, setEditingOpsId] = useState(null)
  const [isSavingOps, setIsSavingOps] = useState(false)
  const [opsError, setOpsError] = useState('')
  const [opsStatus, setOpsStatus] = useState('')
  const [showOpsPassword, setShowOpsPassword] = useState(false)

  async function loadBase() {
    setIsLoading(true)
    setErrorMessage('')
    try {
      const [roleList, userList] = await Promise.all([
        listRoles({ page: 1, pageSize: 100 }),
        listUsers({ page: 1, pageSize: 100 }),
      ])
      setRoles(roleList)
      setUsers(userList)
      const firstGroup = roleList[0]?.id != null ? String(roleList[0].id) : ''
      setSelectedGroupId((prev) => prev || firstGroup)
      setSelectedUserId((prev) =>
        prev || (userList[0]?.id != null ? String(userList[0].id) : ''),
      )
    } catch (error) {
      setErrorMessage(error.message || 'Could not load assignment data.')
    } finally {
      setIsLoading(false)
    }
  }

  async function loadMembers(groupId) {
    if (!groupId) {
      setMembers([])
      return
    }
    setErrorMessage('')
    try {
      setMembers(await listGroupMembers(groupId))
    } catch (error) {
      setMembers([])
      setErrorMessage(error.message || 'Could not load group members.')
    }
  }

  async function loadOpsAdmins() {
    setIsLoadingOps(true)
    setOpsError('')
    try {
      setOpsAdmins(await listOpsAdmins())
    } catch (error) {
      setOpsAdmins([])
      setOpsError(error.message || 'Could not load ops admins.')
    } finally {
      setIsLoadingOps(false)
    }
  }

  useEffect(() => {
    if (!canAccess) return undefined
    loadBase()
    loadOpsAdmins()
    return undefined
  }, [canAccess])

  useEffect(() => {
    if (!canAccess || !selectedGroupId) return undefined
    loadMembers(selectedGroupId)
    return undefined
  }, [canAccess, selectedGroupId])

  if (!canAccess && !embedded) {
    return <Navigate to="/login" replace />
  }

  async function handleAssign(event) {
    event.preventDefault()
    if (!selectedGroupId || !selectedUserId) return
    setIsSaving(true)
    setErrorMessage('')
    setStatusMessage('')
    try {
      await addGroupMembers(selectedGroupId, [selectedUserId])
      setStatusMessage('Member added to group.')
      await loadMembers(selectedGroupId)
    } catch (error) {
      setErrorMessage(error.message || 'Could not add member.')
    } finally {
      setIsSaving(false)
    }
  }

  async function handleRemove(userId) {
    if (!window.confirm('Remove this member from the group?')) return
    setIsSaving(true)
    setErrorMessage('')
    try {
      await removeGroupMember(selectedGroupId, userId)
      setStatusMessage('Member removed.')
      await loadMembers(selectedGroupId)
    } catch (error) {
      setErrorMessage(error.message || 'Could not remove member.')
    } finally {
      setIsSaving(false)
    }
  }

  function openAddOpsAdmin() {
    setEditingOpsId(null)
    setOpsForm(EMPTY_OPS)
    setShowOpsPassword(false)
    setOpsError('')
    setOpsStatus('')
    setOpsFormOpen(true)
  }

  function startEditOps(admin) {
    setEditingOpsId(admin.id)
    setOpsForm({
      first_name: admin.first_name || '',
      last_name: admin.last_name || '',
      email: admin.email || '',
      phone: admin.phone || '',
      password: '',
      is_active: admin.is_active !== false,
    })
    setShowOpsPassword(false)
    setOpsError('')
    setOpsStatus('')
    setOpsFormOpen(true)
  }

  function resetOpsForm() {
    setEditingOpsId(null)
    setOpsForm(EMPTY_OPS)
    setShowOpsPassword(false)
    setOpsFormOpen(false)
  }

  async function handleSaveOps(event) {
    event.preventDefault()
    setIsSavingOps(true)
    setOpsError('')
    setOpsStatus('')
    try {
      if (editingOpsId) {
        await updateOpsAdmin(editingOpsId, {
          first_name: opsForm.first_name,
          last_name: opsForm.last_name,
          phone: opsForm.phone,
          is_active: opsForm.is_active,
        })
        setOpsStatus('Ops admin updated.')
      } else {
        if (!opsForm.password || opsForm.password.length < 6) {
          setOpsError('Password must be at least 6 characters.')
          setIsSavingOps(false)
          return
        }
        await createOpsAdmin({
          email: opsForm.email,
          password: opsForm.password,
          first_name: opsForm.first_name,
          middle_name: '',
          last_name: opsForm.last_name,
          phone: opsForm.phone,
          is_active: opsForm.is_active,
        })
        setOpsStatus('Ops admin added.')
      }
      resetOpsForm()
      await loadOpsAdmins()
      await loadBase()
    } catch (error) {
      setOpsError(error.message || 'Could not save ops admin.')
    } finally {
      setIsSavingOps(false)
    }
  }

  async function handleDeleteOps(opsAdminId) {
    if (!window.confirm('Remove this ops admin?')) return
    setIsSavingOps(true)
    setOpsError('')
    try {
      await deleteOpsAdmin(opsAdminId)
      if (editingOpsId === opsAdminId) resetOpsForm()
      setOpsStatus('Ops admin removed.')
      await loadOpsAdmins()
    } catch (error) {
      setOpsError(error.message || 'Could not remove ops admin.')
    } finally {
      setIsSavingOps(false)
    }
  }

  const content = (
    <>
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Ops admins</h2>
            <p className="mt-1 text-sm text-slate-600">
              Create tenant users with the Ops Manager role.
            </p>
          </div>
          <button
            type="button"
            onClick={openAddOpsAdmin}
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-teal-700 px-5 text-sm font-semibold text-white hover:bg-teal-800"
          >
            Add ops admin
          </button>
        </div>

        {isLoadingOps ? (
          <p className="mt-4 text-sm text-slate-500">Loading ops admins…</p>
        ) : null}

        {opsError ? (
          <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">
            {opsError}
          </p>
        ) : null}

        {opsStatus ? (
          <p className="mt-4 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-sm text-teal-800" role="status">
            {opsStatus}
          </p>
        ) : null}

        {!isLoadingOps && opsAdmins.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">No ops admins yet.</p>
        ) : null}

        {opsAdmins.length > 0 ? (
          <ul className="mt-4 space-y-3">
            {opsAdmins.map((admin) => (
              <li
                key={admin.id || admin.email}
                className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-200 px-3 py-3"
              >
                <div>
                  <p className="font-semibold text-slate-900">
                    {admin.full_name || admin.email}
                  </p>
                  {admin.email ? (
                    <p className="text-sm text-slate-500">{admin.email}</p>
                  ) : null}
                  {admin.phone ? (
                    <p className="text-sm text-slate-500">{admin.phone}</p>
                  ) : null}
                  <p className="mt-1 text-xs font-medium text-slate-500">
                    {admin.is_active ? 'Active' : 'Inactive'}
                    {admin.role ? ` · ${admin.role}` : ''}
                  </p>
                </div>
                <div className="flex gap-2">
                  {admin.id ? (
                    <>
                      <button
                        type="button"
                        className="rounded-full border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                        onClick={() => startEditOps(admin)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={isSavingOps}
                        className="rounded-full border border-rose-200 px-3 py-1.5 text-sm font-semibold text-rose-700 hover:bg-rose-50"
                        onClick={() => handleDeleteOps(admin.id)}
                      >
                        Remove
                      </button>
                    </>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        ) : null}

        {opsFormOpen ? (
          <form
            onSubmit={handleSaveOps}
            className="mt-4 space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4"
          >
            <h3 className="text-sm font-semibold text-slate-900">
              {editingOpsId ? 'Edit ops admin' : 'Add ops admin'}
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="ops-first-name" className="block text-sm font-semibold text-slate-800">
                  First name
                </label>
                <input
                  id="ops-first-name"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5"
                  value={opsForm.first_name}
                  onChange={(event) =>
                    setOpsForm((prev) => ({ ...prev, first_name: event.target.value }))
                  }
                  required
                />
              </div>
              <div>
                <label htmlFor="ops-last-name" className="block text-sm font-semibold text-slate-800">
                  Last name
                </label>
                <input
                  id="ops-last-name"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5"
                  value={opsForm.last_name}
                  onChange={(event) =>
                    setOpsForm((prev) => ({ ...prev, last_name: event.target.value }))
                  }
                  required
                />
              </div>
            </div>
            {!editingOpsId ? (
              <>
                <div>
                  <label htmlFor="ops-email" className="block text-sm font-semibold text-slate-800">
                    Email
                  </label>
                  <input
                    id="ops-email"
                    type="email"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5"
                    value={opsForm.email}
                    onChange={(event) =>
                      setOpsForm((prev) => ({ ...prev, email: event.target.value }))
                    }
                    required
                  />
                </div>
                <div>
                  <label htmlFor="ops-password" className="block text-sm font-semibold text-slate-800">
                    Password
                  </label>
                  <div className="relative mt-1">
                    <input
                      id="ops-password"
                      type={showOpsPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 pr-11"
                      value={opsForm.password}
                      onChange={(event) =>
                        setOpsForm((prev) => ({ ...prev, password: event.target.value }))
                      }
                      required
                    />
                    <button
                      type="button"
                      className="absolute inset-y-0 right-0 inline-flex w-11 items-center justify-center text-slate-500 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 rounded-r-xl"
                      onClick={() => setShowOpsPassword((prev) => !prev)}
                      aria-label={showOpsPassword ? 'Hide password' : 'Show password'}
                    >
                      {showOpsPassword ? (
                        <FiEyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <FiEye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              </>
            ) : null}
            <div>
              <label htmlFor="ops-phone" className="block text-sm font-semibold text-slate-800">
                Mobile number
              </label>
              <input
                id="ops-phone"
                type="tel"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5"
                value={opsForm.phone}
                onChange={(event) =>
                  setOpsForm((prev) => ({ ...prev, phone: event.target.value }))
                }
                required
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={opsForm.is_active}
                onChange={(event) =>
                  setOpsForm((prev) => ({ ...prev, is_active: event.target.checked }))
                }
              />
              Active
            </label>
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={isSavingOps}
                className="inline-flex min-h-11 items-center justify-center rounded-full bg-teal-700 px-5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
              >
                {isSavingOps
                  ? 'Saving…'
                  : editingOpsId
                    ? 'Update ops admin'
                    : 'Create ops admin'}
              </button>
              <button
                type="button"
                className="inline-flex min-h-11 items-center justify-center rounded-full border border-slate-200 px-5 text-sm font-semibold text-slate-700 hover:bg-white"
                onClick={resetOpsForm}
              >
                Cancel
              </button>
            </div>
          </form>
        ) : null}
      </section>

      {isLoading ? (
        <p className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-500">
          Loading…
        </p>
      ) : null}

      {errorMessage ? (
        <p className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700" role="alert">
          {errorMessage}
        </p>
      ) : null}

      {statusMessage ? (
        <p className="mt-4 rounded-2xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-800" role="status">
          {statusMessage}
        </p>
      ) : null}

      <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <label htmlFor="assignment-group" className="block text-sm font-semibold text-slate-800">
          Permission group
        </label>
        <select
          id="assignment-group"
          className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5"
          value={selectedGroupId}
          onChange={(event) => setSelectedGroupId(event.target.value)}
        >
          <option value="">Select group</option>
          {roles.map((role) => (
            <option key={role.id || role.name} value={String(role.id)}>
              {role.name || `Group ${role.id}`}
            </option>
          ))}
        </select>

        {!selectedGroupId ? (
          <p className="mt-4 text-sm text-slate-500">Choose a group to list members.</p>
        ) : members.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">No members in this group.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {members.map((item) => {
              const user = item?.user || item
              const id = user?.id ?? item?.user_id ?? item?.id
              return (
                <li
                  key={id}
                  className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-200 px-3 py-3"
                >
                  <div>
                    <p className="font-semibold text-slate-900">{memberLabel(user)}</p>
                    {user?.email ? (
                      <p className="text-sm text-slate-500">{user.email}</p>
                    ) : null}
                  </div>
                  {id != null ? (
                    <button
                      type="button"
                      disabled={isSaving}
                      className="rounded-full border border-rose-200 px-3 py-1.5 text-sm font-semibold text-rose-700 hover:bg-rose-50"
                      onClick={() => handleRemove(id)}
                    >
                      Remove
                    </button>
                  ) : null}
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <form
        onSubmit={handleAssign}
        className="mt-4 space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <h2 className="text-base font-semibold text-slate-900">Add member</h2>

        <div>
          <label htmlFor="assign-group" className="block text-sm font-semibold text-slate-800">
            Group
          </label>
          <select
            id="assign-group"
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5"
            value={selectedGroupId}
            onChange={(event) => setSelectedGroupId(event.target.value)}
            required
          >
            <option value="">Select group</option>
            {roles.map((role) => (
              <option key={role.id || role.name} value={String(role.id)}>
                {role.name || `Group ${role.id}`}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="assign-user" className="block text-sm font-semibold text-slate-800">
            User
          </label>
          <select
            id="assign-user"
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5"
            value={selectedUserId}
            onChange={(event) => setSelectedUserId(event.target.value)}
            required
          >
            <option value="">Select user</option>
            {users.map((user) => (
              <option key={user.id || user.email} value={String(user.id)}>
                {memberLabel(user)}
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          disabled={isSaving}
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-teal-700 px-5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
        >
          {isSaving ? 'Adding…' : 'Add to group'}
        </button>
      </form>
    </>
  )

  if (embedded) return content

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-teal-700">
        Access
      </p>
      <h1 className="mt-2 text-2xl font-bold text-slate-900">Assignments</h1>
      <p className="mt-2 text-sm text-slate-600">
        Manage ops admins and permission group members.
      </p>
      <div className="mt-6">{content}</div>
    </div>
  )
}

export default RoleAssignments
