import { api, ensureCsrfCookie } from './client'
import type {
  ApprovalHistory, AuditLog, ChartPoint, CurrentUser, Dashboard, Department, Item, PageResponse, Policy,
  PurchaseOrder, PurchaseOrderHistory, PurchaseOrderStatus, Requisition, RequisitionStatus, RequisitionSummary, Reviewer, RoleInfo,
  RoleName, Supplier, SupplierDashboard, SupplierProfile, User,
} from '../types'

const d = <T,>(p: Promise<{ data: T }>) => p.then((r) => r.data)

export const authApi = {
  async login(email: string, password: string) {
    await ensureCsrfCookie()
    return d<CurrentUser>(api.post('/auth/login', { email, password }))
  },
  logout: () => api.post('/auth/logout').then(() => undefined),
  me: () => d<CurrentUser>(api.get('/auth/me')),
}

export const userApi = {
  list: (params: Record<string, unknown>) => d<PageResponse<User>>(api.get('/users', { params })),
  create: (body: { fullName: string; email: string; departmentId?: number | null; supplierId?: number | null; roles: RoleName[]; temporaryPassword: string }) =>
    d<User>(api.post('/users', body)),
  update: (id: number, body: { fullName?: string; departmentId?: number; supplierId?: number | null; active?: boolean; roles?: RoleName[] }) =>
    d<User>(api.patch(`/users/${id}`, body)),
  reviewers: (role: RoleName) => d<Reviewer[]>(api.get('/users/reviewers', { params: { role } })),
  changePassword: (currentPassword: string, newPassword: string) =>
    api.patch('/users/me/password', { currentPassword, newPassword }).then(() => undefined),
}

export const orgApi = {
  departments: () => d<Department[]>(api.get('/departments')),
  createDepartment: (body: { name: string; description?: string; active?: boolean }) => d<Department>(api.post('/departments', body)),
  updateDepartment: (id: number, body: { name: string; description?: string; active?: boolean }) =>
    d<Department>(api.patch(`/departments/${id}`, body)),
  roles: () => d<RoleInfo[]>(api.get('/roles')),
  policy: () => d<Policy>(api.get('/settings/approval-policy')),
  updatePolicy: (body: { financeReviewRequired: boolean; financeThreshold: number; allowSelfApproval: boolean }) =>
    d<Policy>(api.put('/settings/approval-policy', body)),
  auditLogs: (params: Record<string, unknown>) => d<PageResponse<AuditLog>>(api.get('/audit-logs', { params })),
}

export interface RequisitionInput { title: string; justification?: string; items: Item[] }

export const requisitionApi = {
  mine: (params: { status?: RequisitionStatus | ''; q?: string; page?: number; size?: number }) =>
    d<PageResponse<RequisitionSummary>>(api.get('/requisitions/mine', { params: { ...params, status: params.status || undefined } })),
  get: (id: number | string) => d<Requisition>(api.get(`/requisitions/${id}`)),
  create: (body: RequisitionInput) => d<Requisition>(api.post('/requisitions', body)),
  update: (id: number, body: RequisitionInput) => d<Requisition>(api.put(`/requisitions/${id}`, body)),
  submit: (id: number, body: { approverId: number; financeReviewerId?: number | null }) =>
    d<Requisition>(api.post(`/requisitions/${id}/submit`, body)),
  cancel: (id: number) => d<Requisition>(api.post(`/requisitions/${id}/cancel`)),
  eligible: (params: { page?: number; size?: number }) =>
    d<PageResponse<RequisitionSummary>>(api.get('/requisitions/eligible-for-ordering', { params })),
}

export const approvalApi = {
  pending: (stage: 'manager' | 'finance', params: { page?: number; size?: number }) =>
    d<PageResponse<RequisitionSummary>>(api.get(`/approvals/${stage}/pending`, { params })),
  history: (stage: 'manager' | 'finance', params: { page?: number; size?: number }) =>
    d<PageResponse<ApprovalHistory>>(api.get(`/approvals/${stage}/history`, { params })),
  decide: (stage: 'manager' | 'finance', id: number, body: { decision: 'APPROVED' | 'REJECTED'; comment?: string }) =>
    d<Requisition>(api.post(`/approvals/${stage}/${id}/decision`, body)),
}

export interface SupplierInput {
  name: string; contactName?: string; contactEmail?: string; contactPhone?: string; address?: string; taxId?: string; active?: boolean
}

export const procurementApi = {
  suppliers: (params: { q?: string; active?: boolean | ''; page?: number; size?: number }) =>
    d<PageResponse<Supplier>>(api.get('/suppliers', { params: { ...params, active: params.active === '' ? undefined : params.active } })),
  createSupplier: (body: SupplierInput) => d<Supplier>(api.post('/suppliers', body)),
  updateSupplier: (id: number, body: SupplierInput) => d<Supplier>(api.put(`/suppliers/${id}`, body)),
  orders: (params: { status?: PurchaseOrderStatus | ''; page?: number; size?: number }) =>
    d<PageResponse<PurchaseOrder>>(api.get('/purchase-orders', { params: { ...params, status: params.status || undefined } })),
  order: (id: number | string) => d<PurchaseOrder>(api.get(`/purchase-orders/${id}`)),
  createOrder: (body: { requisitionId: number; supplierId: number; expectedDelivery?: string | null; deliveryAddress?: string | null; deliveryInstructions?: string | null }) =>
    d<PurchaseOrder>(api.post('/purchase-orders', body)),
  updateOrderStatus: (id: number, status: PurchaseOrderStatus, remarks?: string) =>
    d<PurchaseOrder>(api.patch(`/purchase-orders/${id}/status`, { status, remarks })),
}

export const supplierApi = {
  dashboard: () => d<SupplierDashboard>(api.get('/supplier/dashboard')),
  orders: (params: {
    q?: string
    status?: PurchaseOrderStatus | ''
    deliveryStatus?: string
    fromDate?: string
    toDate?: string
    page?: number
    size?: number
    sort?: string
    direction?: 'asc' | 'desc'
  }) =>
    d<PageResponse<PurchaseOrder>>(
      api.get('/supplier/orders', {
        params: {
          ...params,
          q: params.q || undefined,
          status: params.status || undefined,
          deliveryStatus: params.deliveryStatus || undefined,
          fromDate: params.fromDate || undefined,
          toDate: params.toDate || undefined,
        },
      }),
    ),
  order: (id: number | string) => d<PurchaseOrder>(api.get(`/supplier/orders/${id}`)),
  acknowledge: (id: number, body?: { estimatedDeliveryDate?: string | null; remarks?: string }) =>
    d<PurchaseOrder>(api.post(`/supplier/orders/${id}/acknowledge`, body ?? {})),
  decline: (id: number, body: { reason: string }) =>
    d<PurchaseOrder>(api.post(`/supplier/orders/${id}/decline`, body)),
  dispatch: (id: number, body: {
    dispatchDate?: string | null
    estimatedDeliveryDate?: string | null
    trackingNumber: string
    carrier?: string | null
    deliveryNotes?: string | null
  }) => d<PurchaseOrder>(api.post(`/supplier/orders/${id}/dispatch`, body)),
  deliveryUpdate: (id: number, body: {
    status: PurchaseOrderStatus
    dispatchDate?: string | null
    estimatedDeliveryDate?: string | null
    trackingNumber?: string | null
    carrier?: string | null
    deliveryNotes?: string | null
  }) => d<PurchaseOrder>(api.post(`/supplier/orders/${id}/delivery-update`, body)),
  confirmDelivery: (id: number, body?: { deliveryNotes?: string | null }) =>
    d<PurchaseOrder>(api.post(`/supplier/orders/${id}/confirm-delivery`, body ?? {})),
  orderHistory: (id: number | string) => d<PurchaseOrderHistory[]>(api.get(`/supplier/orders/${id}/history`)),
  history: (params?: { page?: number; size?: number }) =>
    d<PageResponse<PurchaseOrderHistory>>(api.get('/supplier/history', { params })),
  profile: () => d<SupplierProfile>(api.get('/supplier/profile')),
  updateProfile: (body: {
    contactName?: string | null
    contactEmail?: string | null
    contactPhone?: string | null
    address?: string | null
    taxId?: string | null
  }) => d<SupplierProfile>(api.put('/supplier/profile', body)),
}

export const dashboardApi = {
  get: (kind: 'requester' | 'approver' | 'procurement' | 'finance' | 'admin') => d<Dashboard>(api.get(`/dashboard/${kind}`)),
  spending: () => d<ChartPoint[]>(api.get('/reports/spending-by-department')),
}
