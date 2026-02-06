type TaskStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED'

const statusColors: Record<TaskStatus, string> = {
  DRAFT: 'bg-gray-100 text-gray-800',
  SUBMITTED: 'bg-blue-100 text-blue-800',
  APPROVED: 'bg-green-100 text-green-800',
  REJECTED: 'bg-red-100 text-red-800',
}

export function StatusBadge({ status }: { status: TaskStatus }) {
  return (
    <span
      data-testid="status-badge"
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${statusColors[status]}`}
    >
      {status}
    </span>
  )
}
