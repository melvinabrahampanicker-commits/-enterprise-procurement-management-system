import { useState } from 'react'
import { approvalApi } from '../../api/endpoints'
import { useAsync } from '../../hooks/useAsync'
import { Alert, Card, PageHeader, Pagination } from '../../components/ui'
import { RequisitionTable } from '../../components/widgets'

export default function ApprovalQueuePage() {
  const [page, setPage] = useState(0)
  const { data, error, loading } = useAsync(() => approvalApi.pending('manager', { page, size: 15 }), [page])

  return (
    <>
      <PageHeader
        title="Pending Approval Queue"
        subtitle="Purchase requisitions assigned to you awaiting department manager review."
      />
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}
      <Card flush>
        <RequisitionTable
          rows={data?.content}
          loading={loading}
          basePath="/approver/requisitions"
          showRequester
          emptyTitle="Your queue is clear"
        />
        <Pagination page={data} onChange={setPage} />
      </Card>
    </>
  )
}
