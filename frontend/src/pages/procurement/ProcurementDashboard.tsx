import { Link } from 'react-router-dom'
import { AlertTriangle, Building2, ClipboardCheck, PackageCheck, ShoppingCart, Truck } from 'lucide-react'
import { dashboardApi } from '../../api/endpoints'
import { useAsync } from '../../hooks/useAsync'
import { Alert, Card, EmptyState, PageHeader, PageLoader, StatCard } from '../../components/ui'
import { BarCard, RequisitionTable } from '../../components/widgets'
import { dateTime } from '../../utils/format'

export default function ProcurementDashboard() {
  const { data, error, loading } = useAsync(() => dashboardApi.get('procurement'), [])
  const c = data?.counts
  return (
    <>
      <PageHeader title="Procurement dashboard" subtitle="Approved demand, open orders and supplier activity."
        actions={<Link to="/procurement/suppliers" className="btn-secondary"><Building2 className="h-4 w-4" aria-hidden />Supplier directory</Link>} />
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}
      {loading && !data ? <PageLoader /> : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <StatCard label="Approved - awaiting purchasing" value={c?.awaitingPurchasing ?? 0} icon={<ClipboardCheck className="h-5 w-5" />} tone="amber" />
            <StatCard label="Active purchase orders" value={c?.activeOrders ?? 0} icon={<ShoppingCart className="h-5 w-5" />} />
            <StatCard label="Awaiting supplier acknowledgement" value={c?.awaitingAcknowledgement ?? 0} icon={<PackageCheck className="h-5 w-5" />} tone="slate" />
            <StatCard label="Pending deliveries" value={c?.pendingDeliveries ?? 0} icon={<Truck className="h-5 w-5" />} tone="green" />
            <StatCard label="Overdue orders" value={c?.overdue ?? 0} icon={<AlertTriangle className="h-5 w-5" />} tone="red" />
            <StatCard label="Active suppliers" value={c?.suppliers ?? 0} icon={<Building2 className="h-5 w-5" />} tone="slate" />
          </div>
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              <Card title="Ready for purchase order" flush actions={<Link to="/procurement/requisitions" className="text-sm font-medium text-brand-700 hover:underline">View all</Link>}>
                <RequisitionTable rows={data?.recentRequisitions} basePath="/procurement/requisitions" showRequester emptyTitle="No approved requisitions are waiting" />
              </Card>
              <BarCard title="Approved spend by department" data={data?.chartPrimary} currency />
            </div>
            <Card title="Recent purchasing activity">
              {data?.activity.length ? (
                <ul className="divide-y divide-navy-100">
                  {data.activity.map((a, i) => (
                    <li key={i} className="py-2.5"><p className="text-sm font-medium text-navy-800">{a.label}</p><p className="text-xs text-navy-500">{a.detail} - {dateTime(a.at)}</p></li>
                  ))}
                </ul>
              ) : <EmptyState title="No purchasing activity yet" />}
            </Card>
          </div>
        </div>
      )}
    </>
  )
}
