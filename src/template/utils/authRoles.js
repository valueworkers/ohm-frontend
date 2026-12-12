/** Normalized auth role helpers from `user_type` / `primary_role` / `role`. */

export const USER_TYPES = {
  MASTER_ADMIN: 'MASTER_ADMIN',
  SUPER_ADMIN: 'SUPER_ADMIN',
  TENANT_ADMIN: 'TENANT_ADMIN',
  VSRE_OWNER: 'VSRE_OWNER',
  VSRE_MANAGER: 'VSRE_MANAGER',
  VSRE_STAFF: 'VSRE_STAFF',
  OPS_MANAGER: 'OPS_MANAGER',
  OPS_ADMIN: 'OPS_ADMIN',
  CUSTOMER: 'CUSTOMER',
}

function normalizeRoleCode(role) {
  if (role == null || role === '') return ''
  return String(role)
    .trim()
    .replace(/[\s-]+/g, '_')
    .toUpperCase()
}

export const getUserType = (userOrType) => {
  if (userOrType == null) return ''
  if (typeof userOrType === 'string') return normalizeRoleCode(userOrType)
  return normalizeRoleCode(
    userOrType?.user_type ||
      userOrType?.primary_role ||
      userOrType?.role ||
      userOrType?.role_code ||
      ''
  )
}

export const isMasterAdmin = (userOrType) => {
  const type = getUserType(userOrType)
  return type === USER_TYPES.MASTER_ADMIN || type === USER_TYPES.SUPER_ADMIN
}

export const isVsreOwner = (userOrType) => getUserType(userOrType) === USER_TYPES.VSRE_OWNER

/** Customer portal users (signup / booking customers). */
export const isCustomer = (userOrType) => getUserType(userOrType) === USER_TYPES.CUSTOMER

/** Ops Admin / Ops Manager — no Roles & Assignments menu access. */
export const isOpsRole = (userOrType) => {
  const type = getUserType(userOrType)
  return type === USER_TYPES.OPS_ADMIN || type === USER_TYPES.OPS_MANAGER
}

export const isTenantAdmin = (userOrType) => {
  const type = getUserType(userOrType)
  return (
    type === USER_TYPES.TENANT_ADMIN ||
    type === USER_TYPES.VSRE_OWNER ||
    type === USER_TYPES.MASTER_ADMIN ||
    type === USER_TYPES.SUPER_ADMIN ||
    type === USER_TYPES.OPS_MANAGER ||
    type === 'OWNER' ||
    type === 'ADMIN' ||
    type === 'TENANT_OWNER' ||
    type === 'OPS_ADMIN'
  )
}

/** Full dashboard / owner-level privileges for tenant workspace admins. */
export const hasOwnerPrivileges = (userOrType) => isTenantAdmin(userOrType)

/** Manage staff access: owner, tenant admin, master admin, or manager. */
export const canManageStaff = (userOrType) => {
  const type = getUserType(userOrType)
  return (
    isTenantAdmin(userOrType) ||
    type === USER_TYPES.VSRE_MANAGER
  )
}

/** Internal care portal users (owner, master admin, manager, staff). */
export const isCareStaffUser = (userOrType) => {
  const type = getUserType(userOrType)
  return (
    isTenantAdmin(userOrType) ||
    type === USER_TYPES.VSRE_MANAGER ||
    type === USER_TYPES.VSRE_STAFF
  )
}
