import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { listOwners } from '../../api/owner'
import { isTenantAuthenticated } from '../api/tenantAuth'
import {
  addGroupMembers,
  listGroupMembers,
  listRoles,
  removeGroupMember,
} from '../api/rolesApi'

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

  async function loadBase() {
    setIsLoading(true)
    setErrorMessage('')
    try {
      const [roleList, ownerList] = await Promise.all([
        listRoles({ page: 1, pageSize: 100 }),
        listOwners(),
      ])
      setRoles(roleList)
      setUsers(ownerList)
      const firstGroup =
        roleList[0]?.id != null ? String(roleList[0].id) : ''
      setSelectedGroupId((prev) => prev || firstGroup)
      setSelectedUserId((prev) =>
        prev || (ownerList[0]?.id != null ? String(ownerList[0].id) : '')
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

  useEffect(() => {
    if (!canAccess) return undefined
    loadBase()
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

  const content = (
    <>
      {isLoading ? (
        <p className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-500">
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
        Add or remove users from permission groups.
      </p>
      <div className="mt-6">{content}</div>
    </div>
  )
}

export default RoleAssignments
