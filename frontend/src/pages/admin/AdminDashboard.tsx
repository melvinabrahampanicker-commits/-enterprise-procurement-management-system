import { Link } from 'react-router-dom'
import { Building2, UserCheck, Users } from 'lucide-react'
import { dashboardApi } from '../../api/endpoints'
import { useAsync } from '../../hooks/useAsync'
import { Alert, Card, EmptyState, PageHeader, PageLoader, StatCard } from '../../components/ui'
import { BarCard } from '../../components/widgets'
import { dateTime, humanize } from '../../utils/format'

export default function AdminDashboard() {
  const { data, error, loading } = useAsync(() => dashboardApi.get('admin'), [])
  const c = data?.counts
  return (
    <>
      <PageHeader title="Administration dashboard" subtitle="Accounts, access and configuration."
        actions={<Link to="/admin/users" className="btn-primary"><Users className="h-4 w-4" aria-hidden />Manage users</Link>} />
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}
      {loading && !data ? <PageLoader /> : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Total users" value={c?.totalUsers ?? 0} icon={<Users className="h-5 w-5" />} />
            <StatCard label="Active users" value={c?.activeUsers ?? 0} icon={<UserCheck className="h-5 w-5" />} tone="green" />
            <StatCard label="Departments" value={c?.departments ?? 0} icon={<Building2 className="h-5 w-5" />} tone="slate" />
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <BarCard title="Users by role" data={data?.chartPrimary?.map((p) => ({ ...p, label: humanize(p.label).replace('Procurement Officer', 'Procurement').replace('Finance Controller', 'Finance') }))} />
            <Card title="Recent account & configuration activity" actions={<Link to="/admin/audit" className="text-sm font-medium text-brand-700 hover:underline">Audit log</Link>}>
              {data?.activity.length ? (
                <ul className="divide-y divide-navy-100">
                  {data.activity.map((a, i) => (
                    <li key={i} className="py-2.5"><p className="text-sm font-medium text-navy-800">{humanize(a.label)}</p><p className="text-xs text-navy-500">{a.detail} - {dateTime(a.at)}</p></li>
                  ))}
                </ul>
              ) : <EmptyState title="No activity recorded yet" />}
            </Card>
          </div>
        </div>
      )}
    </>
  )
}
