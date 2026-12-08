export type RoleName =
  | 'REQUESTER'
  | 'APPROVER'
  | 'PROCUREMENT_OFFICER'
  | 'FINANCE_CONTROLLER'
  | 'ADMIN'
  | 'SUPPLIER'

export interface DepartmentRef { id: number; name: string }
export interface SupplierRef { id: number; name: string }

export interface CurrentUser {
  id: number
  fullName: string
  email: string
  department: DepartmentRef | null
  supplier?: SupplierRef | null
  roles: RoleName[]
  activeRole: RoleName
  dashboardPath: string
  permissions: string[]
}

export interface User {
  id: number
  fullName: string
  email: string
  department: DepartmentRef | null
  supplier?: SupplierRef | null
  roles: RoleName[]
  active: boolean
  createdAt: string
  updatedAt: string
}

export interface Reviewer { id: number; fullName: string; departmentName: string | null }
export interface Department { id: number; name: string; description: string | null; active: boolean }
export interface RoleInfo { name: RoleName; description: string; permissions: string[]; dashboardPath: string }
export interface Policy {
  id: number; name: string; financeReviewRequired: boolean; financeThreshold: number; allowSelfApproval: boolean
}

export interface PageResponse<T> {
  content: T[]; page: number; size: number; totalElements: number; totalPages: number
}

export type RequisitionStatus =
  | 'DRAFT' | 'PENDING_APPROVAL' | 'PENDING_FINANCE' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'ORDERED'

export interface RequisitionSummary {
  id: number; reference: string; title: string; status: RequisitionStatus; totalAmount: number; currency: string
  requesterName: string; departmentName: string | null; approverName: string | null
  submittedAt: string | null; createdAt: string; updatedAt: string
}

export interface Item { id?: number; description: string; quantity: number; unitPrice: number; lineTotal?: number }

export interface ApprovalRecord {
  id: number; stage: 'MANAGER' | 'FINANCE'; decision: 'APPROVED' | 'REJECTED'
  reviewerId: number; reviewerName: string; comment: string | null; decidedAt: string
}

export interface Requisition {
  id: number; reference: string; title: string; justification: string | null; status: RequisitionStatus
  totalAmount: number; currency: string; requesterId: number; requesterName: string; departmentName: string | null
  approverId: number | null; approverName: string | null; financeReviewerId: number | null
  financeReviewerName: string | null; needsFinanceReview: boolean
  submittedAt: string | null; createdAt: string; updatedAt: string
  items: Item[]; approvals: ApprovalRecord[]; purchaseOrderId: number | null
  purchaseOrder?: PurchaseOrder | null
  actions: Record<string, boolean>
}

export interface ApprovalHistory {
  requisitionId: number; reference: string; title: string; requesterName: string; departmentName: string | null
  totalAmount: number; currency: string; decision: 'APPROVED' | 'REJECTED'; comment: string | null; decidedAt: string
}

export interface Supplier {
  id: number; name: string; contactName: string | null; contactEmail: string | null; contactPhone: string | null
  address: string | null; taxId: string | null; active: boolean; createdAt: string
}

export type PurchaseOrderStatus =
  | 'ISSUED'
  | 'ACKNOWLEDGED'
  | 'DECLINED'
  | 'PREPARING'
  | 'DISPATCHED'
  | 'IN_TRANSIT'
  | 'PARTIALLY_DELIVERED'
  | 'DELIVERED'
  | 'CANCELLED'

export interface PurchaseOrderHistory {
  id: number
  purchaseOrderId: number
  poNumber: string
  actorUserId: number | null
  actorName: string | null
  actorRole: string | null
  action: string
  previousStatus: PurchaseOrderStatus | null
  newStatus: PurchaseOrderStatus
  trackingNumber: string | null
  remarks: string | null
  createdAt: string
}

export interface PurchaseOrder {
  id: number; poNumber: string; requisitionId: number; requisitionReference: string; supplierId: number
  supplierName: string; supplierContactName?: string | null; supplierContactEmail?: string | null
  supplierContactPhone?: string | null; supplierAddress?: string | null
  status: PurchaseOrderStatus; totalAmount: number; currency: string
  expectedDelivery: string | null; overdue: boolean; createdByName: string
  createdByEmail?: string | null; departmentName?: string | null
  acknowledgedAt?: string | null; declinedAt?: string | null; declineReason?: string | null
  dispatchDate?: string | null; estimatedDeliveryDate?: string | null
  trackingNumber?: string | null; carrier?: string | null; deliveryNotes?: string | null
  deliveredAt?: string | null; deliveryAddress?: string | null; deliveryInstructions?: string | null
  createdAt: string; updatedAt: string
  items: Item[]
  history?: PurchaseOrderHistory[]
}

export interface SupplierDashboard {
  counts: Record<string, number>
  ordersByStatus: ChartPoint[]
  recentOrders: PurchaseOrder[]
  upcomingDeliveries: PurchaseOrder[]
  recentActivity: PurchaseOrderHistory[]
}

export interface SupplierProfile {
  id: number
  name: string
  contactName: string | null
  contactEmail: string | null
  contactPhone: string | null
  address: string | null
  taxId: string | null
  active: boolean
  createdAt: string
  updatedAt: string
  userId: number
  userFullName: string
  userEmail: string
}

export interface ChartPoint { label: string; value: number }
export interface ActivityItem { label: string; detail: string; at: string }
export interface Dashboard {
  counts: Record<string, number>
  chartPrimary: ChartPoint[]
  chartSecondary: ChartPoint[]
  recentRequisitions: RequisitionSummary[]
  activity: ActivityItem[]
}

export interface AuditLog {
  id: number; actorUserId: number | null; actorEmail: string | null; action: string; resourceType: string
  resourceId: string | null; timestamp: string; correlationId: string | null; metadata: string | null
}

export interface ApiError {
  status: number; message: string; fieldErrors?: Record<string, string>; correlationId?: string
}
