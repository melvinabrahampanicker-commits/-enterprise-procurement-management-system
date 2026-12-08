import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from 'recharts'
import { Link, useNavigate } from 'react-router-dom'
import type { ChartPoint, RequisitionSummary } from '../types'
import { Card, DataTable, EmptyState, StatusBadge, type Column } from './ui'
import { dateOnly, humanize, money } from '../utils/format'

const PALETTE = ['#3A0F34', '#5C1A53', '#85297A', '#A83E9C', '#C96FB8', '#240821']

export function BarCard({ title, data, currency, emptyText = 'No data yet.' }: {
  title: string; data: ChartPoint[] | undefined; currency?: boolean; emptyText?: string
}) {
  const rows = (data ?? []).map((d) => ({ ...d, label: d.label.length > 18 ? humanize(d.label) : d.label }))
  const hasData = rows.some((r) => r.value > 0)
  return (
    <Card title={title}>
      {!hasData ? <EmptyState title={emptyText} /> : (
        <div className="h-64" role="img" aria-label={title}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#BFCAD3" />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#3A0F34' }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#3A0F34' }} axisLine={false} tickLine={false}
                tickFormatter={(v: number) => (currency ? `${Math.round(v / 1000)}k` : String(v))} width={42} />
              <Tooltip formatter={(v: number) => (currency ? money(v) : v)} cursor={{ fill: '#CED6DC' }} />
              <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={48}>
                {rows.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  )
}

export function PieCard({ title, data }: { title: string; data: ChartPoint[] | undefined }) {
  const rows = (data ?? []).filter((d) => d.value > 0).map((d) => ({ ...d, label: humanize(d.label) }))
  return (
    <Card title={title}>
      {rows.length === 0 ? <EmptyState title="No requisitions yet." /> : (
        <div className="h-64" role="img" aria-label={title}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={rows} dataKey="value" nameKey="label" innerRadius={55} outerRadius={85} paddingAngle={2}>
                {rows.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
              </Pie>
              <Tooltip />
              <Legend verticalAlign="bottom" iconType="circle" wrapperStyle={{ fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  )
}

export function RequisitionTable({ rows, basePath, loading, showRequester, emptyTitle, emptyAction }: {
  rows: RequisitionSummary[] | undefined; basePath: string; loading?: boolean; showRequester?: boolean
  emptyTitle?: string; emptyAction?: React.ReactNode
}) {
  const navigate = useNavigate()
  const columns: Column<RequisitionSummary>[] = [
    { header: 'Reference', cell: (r) => <Link onClick={(e) => e.stopPropagation()} to={`${basePath}/${r.id}`} className="font-semibold text-brand-700 hover:underline">{r.reference}</Link> },
    { header: 'Title', cell: (r) => <span className="line-clamp-1 max-w-xs">{r.title}</span> },
    ...(showRequester ? [{ header: 'Requester', cell: (r: RequisitionSummary) => r.requesterName }] : []),
    { header: 'Department', cell: (r) => r.departmentName ?? '-' },
    { header: 'Amount', className: 'text-right', cell: (r) => money(r.totalAmount, r.currency) },
    { header: 'Submitted', cell: (r) => dateOnly(r.submittedAt) },
    { header: 'Status', cell: (r) => <StatusBadge status={r.status} /> },
  ]
  return (
    <DataTable columns={columns} rows={rows} loading={loading} rowKey={(r) => r.id}
      onRowClick={(r) => navigate(`${basePath}/${r.id}`)}
      empty={<EmptyState title={emptyTitle ?? 'No requisitions'} action={emptyAction} />} />
  )
}
