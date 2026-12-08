import { useState } from 'react'
import { approvalApi } from '../../api/endpoints'
import { useAsync } from '../../hooks/useAsync'
import { Alert, Card, PageHeader, Pagination } from '../../components/ui'
import { RequisitionTable } from '../../components/widgets'

export default function FinanceReviewsPage() {
  const [page, setPage] = useState(0)
  const { data, error, loading } = useAsync(() => approvalApi.pending('finance', { page, size: 15 }), [page])

  return (
    <>
      <PageHeader
        title="Pending Financial Reviews"
        subtitle="High-value requisitions assigned to you for budget and compliance review."
      />
      <Alert tone="info" className="mb-4">
        Budget verification note: Review requisition justification, estimated total and department allocation before recording your financial concurrence.
      </Alert>
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}
      <Card flush>
        <RequisitionTable
          rows={data?.content}
          loading={loading}
          basePath="/finance/requisitions"
          showRequester
          emptyTitle="No requisitions awaiting financial review"
        />
        <Pagination page={data} onChange={setPage} />
      </Card>
    </>
  )
}
