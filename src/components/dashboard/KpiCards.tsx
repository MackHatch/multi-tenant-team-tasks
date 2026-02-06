type KpiCardsProps = {
  kpis: {
    totalTasks: number
    draftCount: number
    submittedCount: number
    approvedCount: number
    rejectedCount: number
    pendingMyApprovalsCount: number
  }
}

export function KpiCards({ kpis }: KpiCardsProps) {
  const cards = [
    {
      label: 'Total Tasks',
      value: kpis.totalTasks,
      color: 'bg-blue-500',
    },
    {
      label: 'Draft',
      value: kpis.draftCount,
      color: 'bg-gray-500',
    },
    {
      label: 'Submitted',
      value: kpis.submittedCount,
      color: 'bg-yellow-500',
    },
    {
      label: 'Approved',
      value: kpis.approvedCount,
      color: 'bg-green-500',
    },
    {
      label: 'Rejected',
      value: kpis.rejectedCount,
      color: 'bg-red-500',
    },
  ]

  // Add pending approvals card if count > 0
  if (kpis.pendingMyApprovalsCount > 0) {
    cards.push({
      label: 'Pending Approvals',
      value: kpis.pendingMyApprovalsCount,
      color: 'bg-orange-500',
    })
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {cards.map((card) => (
        <div
          key={card.label}
          className="bg-white rounded-lg shadow border border-gray-200 p-6"
        >
          <div className="flex items-center">
            <div className={`${card.color} rounded-lg p-3 mr-4`}>
              <svg
                className="h-6 w-6 text-white"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium text-gray-600">{card.label}</p>
              <p className="text-2xl font-bold text-gray-900">{card.value}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}
