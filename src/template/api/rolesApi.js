/**
 * Accounts → Groups / Permissions / Users (Apidog)
 * Canonical tenant paths are under /api/auth/...
 * (Apidog also mirrors some as /api/groups/ etc.)
 *
 * Roles UI        → /api/auth/groups/
 * Assignments UI  → /api/auth/groups/{id}/users/
 * Permissions     → /api/auth/permissions/
 * User picker     → /api/auth/users/
 */
import { apiRequest } from '../../api/client'

function asList(data) {
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.results)) return data.results
  if (Array.isArray(data?.groups)) return data.groups
  if (Array.isArray(data?.permissions)) return data.permissions
  if (Array.isArray(data?.members)) return data.members
  if (Array.isArray(data?.users)) return data.users
  if (Array.isArray(data?.data)) return data.data
  return []
}

function toPermissionIds(permissions) {
  if (!Array.isArray(permissions)) return []
  return permissions
    .map((item) => {
      if (typeof item === 'number' && Number.isFinite(item)) return item
      if (typeof item === 'string' && /^\d+$/.test(item.trim())) {
        return Number(item.trim())
      }
      const id = item?.id ?? item?.permission_id
      const num = Number(id)
      return Number.isFinite(num) ? num : null
    })
    .filter((id) => id != null)
}

function groupWriteBody(payload) {
  return {
    name: String(payload.name || '').trim(),
    permissions: toPermissionIds(payload.permissions),
  }
}

/** GET /api/auth/groups/ — List permission groups */
export async function listRoles({ page = 1, pageSize = 100 } = {}) {
  const data = await apiRequest(
    `api/auth/groups/?page=${encodeURIComponent(page)}&page_size=${encodeURIComponent(pageSize)}`,
    { auth: true }
  )
  return asList(data)
}

/** GET /api/auth/groups/{groupId}/ */
export async function getRole(groupId) {
  return apiRequest(`api/auth/groups/${groupId}/`, { auth: true })
}

/** POST /api/auth/groups/ — Create permission group */
export async function createRole(payload) {
  return apiRequest('api/auth/groups/', {
    auth: true,
    method: 'POST',
    body: JSON.stringify(groupWriteBody(payload)),
  })
}

/** PATCH /api/auth/groups/{groupId}/ — Update permission group */
export async function updateRole(groupId, payload) {
  return apiRequest(`api/auth/groups/${groupId}/`, {
    auth: true,
    method: 'PATCH',
    body: JSON.stringify(groupWriteBody(payload)),
  })
}

/** PUT /api/auth/groups/{recordId}/ */
export async function putRole(groupId, payload) {
  return apiRequest(`api/auth/groups/${groupId}/`, {
    auth: true,
    method: 'PUT',
    body: JSON.stringify(groupWriteBody(payload)),
  })
}

/** DELETE /api/auth/groups/{groupId}/ */
export async function deleteRole(groupId) {
  return apiRequest(`api/auth/groups/${groupId}/`, {
    auth: true,
    method: 'DELETE',
  })
}

/** GET /api/auth/permissions/ */
export async function listPermissions({
  page = 1,
  pageSize = 100,
  search = '',
} = {}) {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  })
  if (search) params.set('search', search)

  const data = await apiRequest(`api/auth/permissions/?${params}`, { auth: true })
  return asList(data)
}

/** GET /api/auth/permissions/grouped/ */
export async function listPermissionsGrouped() {
  return apiRequest('api/auth/permissions/grouped/', { auth: true })
}

/** GET /api/auth/users/ — workspace users for assignment picker */
export async function listUsers({ page = 1, pageSize = 100, search = '' } = {}) {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  })
  if (search) params.set('search', search)
  const data = await apiRequest(`api/auth/users/?${params}`, { auth: true })
  return asList(data)
}

/** GET /api/auth/groups/{groupId}/users/ */
export async function listGroupMembers(groupId) {
  const data = await apiRequest(`api/auth/groups/${groupId}/users/`, { auth: true })
  return asList(data)
}

/** POST /api/auth/groups/{groupId}/users/ — { user_ids: [] } */
export async function addGroupMembers(groupId, userIds) {
  const ids = (Array.isArray(userIds) ? userIds : [userIds])
    .map((id) => Number(id))
    .filter((id) => Number.isFinite(id))

  return apiRequest(`api/auth/groups/${groupId}/users/`, {
    auth: true,
    method: 'POST',
    body: JSON.stringify({ user_ids: ids }),
  })
}

/** DELETE /api/auth/groups/{groupId}/users/?user_id= */
export async function removeGroupMember(groupId, userId) {
  return apiRequest(
    `api/auth/groups/${groupId}/users/?user_id=${encodeURIComponent(String(userId))}`,
    { auth: true, method: 'DELETE' }
  )
}

/** @deprecated Prefer listGroupMembers / addGroupMembers / removeGroupMember */
export async function listRoleAssignments(userId) {
  return listGroupMembers(userId)
}

export async function createRoleAssignment() {
  throw new Error('Use addGroupMembers(groupId, userIds) instead.')
}

export async function deleteRoleAssignment() {
  throw new Error('Use removeGroupMember(groupId, userId) instead.')
}
