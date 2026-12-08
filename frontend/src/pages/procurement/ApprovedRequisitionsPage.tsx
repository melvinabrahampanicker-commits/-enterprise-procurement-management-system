import { useState } from 'react'
import { requisitionApi } from '../../api/endpoints'
import { useAsync } from '../../hooks/useAsync'
import { Alert, Card, PageHeader, Pagination } from '../../components/ui'
import { RequisitionTable } from '../../components/widgets'

export default function ApprovedRequisitionsPage() {
  const [page, setPage] = useState(0)
  const { data, error, loading } = useAsync(() => requisitionApi.eligible({ page, size: 15 }), [page])

  return (
    <>
      <PageHeader
        title="Approved Requisitions Awaiting Purchasing"
        subtitle="Fully approved requests ready to be converted into purchase orders."
      />
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}
      <Card flush>
        <RequisitionTable
          rows={data?.content}
          loading={loading}
          basePath="/procurement/requisitions"
          showRequester
          emptyTitle="No requisitions awaiting purchase orders"
        />
        <Pagination page={data} onChange={setPage} />
      </Card>
    </>
  )
}
