import { useState } from 'react'
import ResourceBooking from './ResourceBooking'
import ResourcesPage from './ResourcesPage'

const SUB_TABS = [
  { id: 'resources', label: 'Resources' },
  { id: 'booking', label: 'Resource Booking' },
]

function ResourcesDashboard() {
  const [subTab, setSubTab] = useState('resources')

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1">
        {SUB_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
              subTab === tab.id
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {subTab === 'resources' ? <ResourcesPage /> : <ResourceBooking />}
    </div>
  )
}

export default ResourcesDashboard
