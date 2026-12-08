import { Link, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Package,
  ShoppingCart,
  Truck,
} from 'lucide-react'
import { supplierApi } from '../../api/endpoints'
import { useAsync } from '../../hooks/useAsync'
import {
  Alert,
  Card,
  DataTable,
  EmptyState,
  PageHeader,
  PageLoader,
  StatCard,
  StatusBadge,
  type Column,
} from '../../components/ui'
import { BarCard } from '../../components/widgets'
import { dateOnly, dateTime, humanize, money } from '../../utils/format'
import type { PurchaseOrder } from '../../types'

export default function SupplierDashboard() {
  const navigate = useNavigate()
  const { data, error, loading } = useAsync(() => supplierApi.dashboard(), [])
  const c = data?.counts

  const recentColumns: Column<PurchaseOrder>[] = [
    {
      header: 'PO Number',
      cell: (po) => (
        <Link
          to={`/supplier/orders/${po.id}`}
          onClick={(e) => e.stopPropagation()}
          className="font-semibold text-brand-700 hover:underline"
        >
          {po.poNumber}
        </Link>
      ),
    },
    { header: 'Order Date', cell: (po) => dateOnly(po.createdAt) },
    { header: 'Expected Delivery', cell: (po) => dateOnly(po.expectedDelivery) },
    { header: 'Amount', className: 'text-right', cell: (po) => money(po.totalAmount, po.currency) },
    { header: 'Status', cell: (po) => <StatusBadge status={po.status} /> },
  ]

  const deadlineColumns: Column<PurchaseOrder>[] = [
    {
      header: 'PO Number',
      cell: (po) => (
        <Link
          to={`/supplier/orders/${po.id}`}
          onClick={(e) => e.stopPropagation()}
          className="font-semibold text-brand-700 hover:underline"
        >
          {po.poNumber}
        </Link>
      ),
    },
    {
      header: 'Expected Delivery',
      cell: (po) => (
        <span className="flex items-center gap-1.5">
          {dateOnly(po.expectedDelivery)}
          {po.overdue && (
            <span className="inline-flex items-center gap-0.5 rounded bg-red-100 px-1.5 py-0.5 text-[11px] font-semibold text-red-700">
              <AlertTriangle className="h-3 w-3" /> Overdue
            </span>
          )}
        </span>
      ),
    },
    { header: 'Est. Delivery', cell: (po) => dateOnly(po.estimatedDeliveryDate) },
    { header: 'Status', cell: (po) => <StatusBadge status={po.status} /> },
  ]

  return (
    <>
      <PageHeader
        title="Supplier Portal Dashboard"
        subtitle="Track purchase orders, acknowledge new orders, manage dispatches and monitor delivery deadlines."
        actions={
          <>
            <Link to="/supplier/delivery-updates" className="btn-secondary">
              <Truck className="h-4 w-4" aria-hidden /> Delivery Updates
            </Link>
            <Link to="/supplier/orders" className="btn-primary">
              <ShoppingCart className="h-4 w-4" aria-hidden /> View All Orders
            </Link>
          </>
        }
      />
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}
      {loading && !data ? (
        <PageLoader />
      ) : (
        <div className="space-y-6">
          {/* KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            <StatCard
              label="Total Orders Received"
              value={c?.totalOrders ?? 0}
              icon={<ShoppingCart className="h-5 w-5" />}
              tone="brand"
            />
            <StatCard
              label="Awaiting Acknowledgement"
              value={c?.awaitingAcknowledgement ?? 0}
              icon={<Clock className="h-5 w-5" />}
              tone="amber"
            />
            <StatCard
              label="Acknowledged Orders"
              value={c?.acknowledged ?? 0}
              icon={<ClipboardCheck className="h-5 w-5" />}
              tone="brand"
            />
            <StatCard
              label="Awaiting Dispatch"
              value={c?.awaitingDispatch ?? 0}
              icon={<Package className="h-5 w-5" />}
              tone="slate"
            />
            <StatCard
              label="Orders In Transit"
              value={c?.inTransit ?? 0}
              icon={<Truck className="h-5 w-5" />}
              tone="brand"
            />
            <StatCard
              label="Orders Delivered"
              value={c?.delivered ?? 0}
              icon={<CheckCircle2 className="h-5 w-5" />}
              tone="green"
            />
            <StatCard
              label="Overdue Deliveries"
              value={c?.overdue ?? 0}
              icon={<AlertTriangle className="h-5 w-5" />}
              tone="red"
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              <Card
                title="Recently Received Purchase Orders"
                flush
                actions={
                  <Link to="/supplier/orders" className="text-sm font-medium text-brand-700 hover:underline">
                    View all
                  </Link>
                }
              >
                <DataTable
                  columns={recentColumns}
                  rows={data?.recentOrders}
                  rowKey={(po) => po.id}
                  onRowClick={(po) => navigate(`/supplier/orders/${po.id}`)}
                  empty={<EmptyState title="No purchase orders received yet" />}
                />
              </Card>

              <Card
                title="Upcoming Delivery Deadlines"
                flush
                actions={
                  <Link to="/supplier/delivery-updates" className="text-sm font-medium text-brand-700 hover:underline">
                    Manage deliveries
                  </Link>
                }
              >
                <DataTable
                  columns={deadlineColumns}
                  rows={data?.upcomingDeliveries}
                  rowKey={(po) => po.id}
                  onRowClick={(po) => navigate(`/supplier/orders/${po.id}`)}
                  empty={<EmptyState title="No upcoming delivery deadlines" />}
                />
              </Card>
            </div>

            <div className="space-y-6">
              <BarCard
                title="Purchase Orders by Fulfilment Stage"
                data={data?.ordersByStatus}
                emptyText="No order activity yet."
              />

              <Card
                title="Recent Supplier Activity"
                actions={
                  <Link to="/supplier/history" className="text-xs font-medium text-brand-700 hover:underline">
                    Full history
                  </Link>
                }
              >
                {data?.recentActivity && data.recentActivity.length > 0 ? (
                  <ul className="divide-y divide-navy-100">
                    {data.recentActivity.map((act) => (
                      <li key={act.id} className="py-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <Link
                            to={`/supplier/orders/${act.purchaseOrderId}`}
                            className="text-sm font-semibold text-brand-700 hover:underline"
                          >
                            {act.poNumber}
                          </Link>
                          <StatusBadge status={act.newStatus} />
                        </div>
                        <p className="mt-0.5 text-xs text-navy-700">
                          {act.remarks || humanize(act.action)}
                        </p>
                        <p className="mt-0.5 text-[11px] text-navy-400">
                          {act.actorName ?? 'System'} - {dateTime(act.createdAt)}
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState title="No recent supplier activity" />
                )}
              </Card>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

