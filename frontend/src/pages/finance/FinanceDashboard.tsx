import { Link } from 'react-router-dom'
import { CheckCircle2, Wallet, XCircle } from 'lucide-react'
import { dashboardApi } from '../../api/endpoints'
import { useAsync } from '../../hooks/useAsync'
import { Alert, Card, EmptyState, PageHeader, PageLoader, StatCard } from '../../components/ui'
import { BarCard, RequisitionTable } from '../../components/widgets'
import { dateTime } from '../../utils/format'

export default function FinanceDashboard() {
  const { data, error, loading } = useAsync(() => dashboardApi.get('finance'), [])
  const c = data?.counts
  return (
    <>
      <PageHeader title="Finance dashboard" subtitle="Financial reviews assigned to you and approved spend."
        actions={<Link to="/finance/reviews" className="btn-primary"><Wallet className="h-4 w-4" aria-hidden />Open budget reviews</Link>} />
      <Alert tone="info" className="mb-4">Budget records are not yet implemented. Reviews record your decision and comments; the system does not show budget availability or reservations.</Alert>
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}
      {loading && !data ? <PageLoader /> : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Awaiting budget review" value={c?.awaitingReview ?? 0} icon={<Wallet className="h-5 w-5" />} tone="amber" />
            <StatCard label="Approved reviews" value={c?.approvedReviews ?? 0} icon={<CheckCircle2 className="h-5 w-5" />} tone="green" />
            <StatCard label="Rejected reviews" value={c?.rejectedReviews ?? 0} icon={<XCircle className="h-5 w-5" />} tone="red" />
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <BarCard title="Department spending (approved & ordered)" data={data?.chartPrimary} currency emptyText="No approved spend yet." />
            <BarCard title="My assigned requests by amount band" data={data?.chartSecondary} />
          </div>
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <Card title="Awaiting your review" flush>
                <RequisitionTable rows={data?.recentRequisitions} basePath="/finance/requisitions" showRequester emptyTitle="No requests awaiting financial review" />
              </Card>
            </div>
            <Card title="Recent finance decisions">
              {data?.activity.length ? (
                <ul className="divide-y divide-navy-100">
                  {data.activity.map((a, i) => (
                    <li key={i} className="py-2.5"><p className="text-sm font-medium text-navy-800">{a.label}</p><p className="text-xs text-navy-500">{a.detail ? `${a.detail} - ` : ''}{dateTime(a.at)}</p></li>
                  ))}
                </ul>
              ) : <EmptyState title="No decisions recorded yet" />}
            </Card>
          </div>
        </div>
      )}
    </>
  )
}
