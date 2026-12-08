import { dashboardApi } from '../../api/endpoints'
import { useAsync } from '../../hooks/useAsync'
import { Alert, Card, DataTable, PageHeader, PageLoader, type Column } from '../../components/ui'
import { BarCard } from '../../components/widgets'
import { money } from '../../utils/format'
import type { ChartPoint } from '../../types'

export default function SpendingReportPage() {
  const { data, error, loading } = useAsync(() => dashboardApi.spending(), [])

  const columns: Column<ChartPoint>[] = [
    { header: 'Department', cell: (c) => <span className="font-semibold text-navy-900">{c.label}</span> },
    { header: 'Approved & Ordered Spend', className: 'text-right', cell: (c) => money(c.value) },
  ]

  const total = (data ?? []).reduce((acc, cur) => acc + cur.value, 0)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Department Expenditure Report"
        subtitle="Total spending commitments aggregated from approved and ordered requisitions."
      />
      {error && <Alert tone="error">{error}</Alert>}
      {loading ? (
        <PageLoader />
      ) : (
        <>
          <BarCard title="Spend by Department" data={data} currency />
          <Card title="Summary Breakdown" flush>
            <DataTable
              columns={columns}
              rows={data}
              rowKey={(c) => c.label}
            />
            <div className="flex justify-between border-t border-navy-100 bg-navy-50/60 px-4 py-3 font-bold text-navy-900">
              <span>Total Procurement Spend</span>
              <span>{money(total)}</span>
            </div>
          </Card>
        </>
      )}
    </div>
  )
}
