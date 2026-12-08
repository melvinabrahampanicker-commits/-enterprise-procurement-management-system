import { orgApi } from '../../api/endpoints'
import { useAsync } from '../../hooks/useAsync'
import { Alert, Card, PageHeader, PageLoader } from '../../components/ui'
import { ROLE_LABEL } from '../../utils/roles'

export default function RoleCataloguePage() {
  const { data: roles, error, loading } = useAsync(() => orgApi.roles(), [])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Role & Privilege Catalogue"
        subtitle="System roles defined in the backend with corresponding permission mappings and default workspaces."
      />
      {error && <Alert tone="error">{error}</Alert>}
      {loading ? (
        <PageLoader />
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {roles?.map((r) => (
            <Card key={r.name} title={ROLE_LABEL[r.name] ?? r.name}>
              <div className="space-y-3">
                <p className="text-sm text-navy-700">{r.description}</p>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-navy-400">Default Workspace</p>
                  <code className="mt-1 block rounded bg-navy-50 px-2 py-1 text-xs font-mono text-brand-700">
                    {r.dashboardPath}
                  </code>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-navy-400">Declared Permissions</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {r.permissions.map((p) => (
                      <span key={p} className="rounded bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">
                        {p}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
