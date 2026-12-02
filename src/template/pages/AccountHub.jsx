import { useMemo } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import { getAuthSession } from '../../api/auth'
import { isTenantAuthenticated } from '../api/tenantAuth'
import { isCustomer } from '../utils/authRoles'
import OwnerProfile from './OwnerProfile'
import MyTenants from './MyTenants'

function AccountHub() {
  const canAccess = isTenantAuthenticated()
  const session = getAuthSession()
  const customerUser = isCustomer(session?.user)
  const [searchParams, setSearchParams] = useSearchParams()

  const tabs = useMemo(
    () =>
      customerUser
        ? [{ id: 'profile', label: 'Profile' }]
        : [
            { id: 'profile', label: 'Profile' },
            { id: 'tenants', label: 'My tenants' },
          ],
    [customerUser]
  )

  const requestedTab = searchParams.get('tab')
  const activeTab = tabs.some((tab) => tab.id === requestedTab)
    ? requestedTab
    : 'profile'

  if (!canAccess) {
    return <Navigate to="/login" replace />
  }

  if (customerUser && requestedTab === 'tenants') {
    return <Navigate to="/account" replace />
  }

  function selectTab(tabId) {
    setSearchParams(tabId === 'profile' ? {} : { tab: tabId }, { replace: true })
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-teal-700">
        Account
      </p>
      <h1 className="mt-2 text-2xl font-bold text-slate-900">
        {customerUser ? 'Profile' : 'Profile & tenants'}
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        {customerUser
          ? 'Manage your profile details.'
          : 'Manage your profile and organizations.'}
      </p>

      {!customerUser ? (
        <div
          className="mt-6 flex gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1"
          role="tablist"
          aria-label="Profile and tenants"
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`min-h-10 flex-1 rounded-lg px-3 text-sm font-semibold transition-colors ${
                  isActive
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                onClick={() => selectTab(tab.id)}
              >
                {tab.label}
              </button>
            )
          })}
        </div>
      ) : null}

      <div className="mt-6" role="tabpanel">
        {activeTab === 'profile' ? <OwnerProfile embedded /> : null}
        {!customerUser && activeTab === 'tenants' ? <MyTenants embedded /> : null}
      </div>
    </div>
  )
}

export default AccountHub
