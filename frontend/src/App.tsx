import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth/AuthContext'
import { ProtectedRoute, PublicRoute, RoleGuard } from './routes/guards'
import AppLayout from './layouts/AppLayout'
import LoginPage from './pages/auth/LoginPage'
import { NotFoundPage, UnauthorizedPage } from './pages/auth/ErrorPages'
import ProfilePage from './pages/auth/ProfilePage'
import { defaultDashboard } from './utils/roles'

// Requester
import RequesterDashboard from './pages/requester/RequesterDashboard'
import RequisitionListPage from './pages/requester/RequisitionListPage'
import RequisitionFormPage from './pages/requester/RequisitionFormPage'
import RequisitionDetailPage from './pages/requester/RequisitionDetailPage'

// Approver
import ApproverDashboard from './pages/approver/ApproverDashboard'
import ApprovalQueuePage from './pages/approver/ApprovalQueuePage'
import ApprovalHistoryPage from './pages/approver/ApprovalHistoryPage'

// Procurement
import ProcurementDashboard from './pages/procurement/ProcurementDashboard'
import ApprovedRequisitionsPage from './pages/procurement/ApprovedRequisitionsPage'
import PurchaseOrdersPage from './pages/procurement/PurchaseOrdersPage'
import PurchaseOrderDetailPage from './pages/procurement/PurchaseOrderDetailPage'
import SuppliersPage from './pages/procurement/SuppliersPage'
import SpendingReportPage from './pages/procurement/SpendingReportPage'

// Finance
import FinanceDashboard from './pages/finance/FinanceDashboard'
import FinanceReviewsPage from './pages/finance/FinanceReviewsPage'
import FinanceHistoryPage from './pages/finance/FinanceHistoryPage'

// Admin
import AdminDashboard from './pages/admin/AdminDashboard'
import UserManagementPage from './pages/admin/UserManagementPage'
import DepartmentManagementPage from './pages/admin/DepartmentManagementPage'
import RoleCataloguePage from './pages/admin/RoleCataloguePage'
import ApprovalPolicyPage from './pages/admin/ApprovalPolicyPage'
import AuditLogPage from './pages/admin/AuditLogPage'

// Supplier
import SupplierDashboard from './pages/supplier/SupplierDashboard'
import SupplierOrdersPage from './pages/supplier/SupplierOrdersPage'
import SupplierOrderDetailPage from './pages/supplier/SupplierOrderDetailPage'
import SupplierDeliveryUpdatesPage from './pages/supplier/SupplierDeliveryUpdatesPage'
import SupplierHistoryPage from './pages/supplier/SupplierHistoryPage'
import SupplierProfilePage from './pages/supplier/SupplierProfilePage'

function HomeRedirect() {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  return <Navigate to={defaultDashboard(user.roles, user.dashboardPath)} replace />
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Public Routes */}
          <Route element={<PublicRoute />}>
            <Route path="/login" element={<LoginPage />} />
          </Route>

          {/* Authenticated Application */}
          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/" element={<HomeRedirect />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/unauthorized" element={<UnauthorizedPage />} />

              {/* Requester Routes */}
              <Route element={<RoleGuard roles={['REQUESTER']} />}>
                <Route path="/requester/dashboard" element={<RequesterDashboard />} />
                <Route path="/requester/requisitions" element={<RequisitionListPage />} />
                <Route path="/requester/requisitions/new" element={<RequisitionFormPage />} />
                <Route path="/requester/requisitions/:id" element={<RequisitionDetailPage />} />
                <Route path="/requester/requisitions/:id/edit" element={<RequisitionFormPage />} />
              </Route>

              {/* Approver Routes */}
              <Route element={<RoleGuard roles={['APPROVER']} />}>
                <Route path="/approver/dashboard" element={<ApproverDashboard />} />
                <Route path="/approver/queue" element={<ApprovalQueuePage />} />
                <Route path="/approver/history" element={<ApprovalHistoryPage />} />
                <Route path="/approver/requisitions/:id" element={<RequisitionDetailPage />} />
              </Route>

              {/* Procurement Routes */}
              <Route element={<RoleGuard roles={['PROCUREMENT_OFFICER']} />}>
                <Route path="/procurement/dashboard" element={<ProcurementDashboard />} />
                <Route path="/procurement/requisitions" element={<ApprovedRequisitionsPage />} />
                <Route path="/procurement/requisitions/:id" element={<RequisitionDetailPage />} />
                <Route path="/procurement/orders" element={<PurchaseOrdersPage />} />
                <Route path="/procurement/orders/:id" element={<PurchaseOrderDetailPage />} />
                <Route path="/procurement/suppliers" element={<SuppliersPage />} />
                <Route path="/procurement/spending" element={<SpendingReportPage />} />
              </Route>

              {/* Finance Routes */}
              <Route element={<RoleGuard roles={['FINANCE_CONTROLLER']} />}>
                <Route path="/finance/dashboard" element={<FinanceDashboard />} />
                <Route path="/finance/reviews" element={<FinanceReviewsPage />} />
                <Route path="/finance/history" element={<FinanceHistoryPage />} />
                <Route path="/finance/requisitions/:id" element={<RequisitionDetailPage />} />
                <Route path="/finance/spending" element={<SpendingReportPage />} />
              </Route>

              {/* Admin Routes */}
              <Route element={<RoleGuard roles={['ADMIN']} />}>
                <Route path="/admin/dashboard" element={<AdminDashboard />} />
                <Route path="/admin/users" element={<UserManagementPage />} />
                <Route path="/admin/departments" element={<DepartmentManagementPage />} />
                <Route path="/admin/roles" element={<RoleCataloguePage />} />
                <Route path="/admin/settings" element={<ApprovalPolicyPage />} />
                <Route path="/admin/audit" element={<AuditLogPage />} />
              </Route>

              {/* Supplier Portal Routes */}
              <Route element={<RoleGuard roles={['SUPPLIER']} />}>
                <Route path="/supplier/dashboard" element={<SupplierDashboard />} />
                <Route path="/supplier/orders" element={<SupplierOrdersPage />} />
                <Route path="/supplier/orders/:id" element={<SupplierOrderDetailPage />} />
                <Route path="/supplier/delivery-updates" element={<SupplierDeliveryUpdatesPage />} />
                <Route path="/supplier/history" element={<SupplierHistoryPage />} />
                <Route path="/supplier/profile" element={<SupplierProfilePage />} />
              </Route>
            </Route>
          </Route>

          {/* 404 Fallback */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
