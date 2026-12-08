# Role-Based Access Control (RBAC)

This document explains how authentication, multi-role authorization, method-level Spring Security rules, frontend route guards, and record/company ownership checks work across **ProcureHub**.

---

## 1. The Six System Roles

`com.procurement.enums.RoleName` is the single source of truth for role names, default dashboard paths, privilege priority, and permission strings:

| Priority | Role (`RoleName`) | Spring Authority | Default Route | Implied Permissions | Scope of Access |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **1** | `ADMIN` | `ROLE_ADMIN` | `/admin/dashboard` | `user:manage`, `department:manage`, `policy:manage`, `audit:read` | User provisioning, role & supplier-company assignment, department management, approval policy configuration, system audit log viewer. |
| **2** | `FINANCE_CONTROLLER` | `ROLE_FINANCE_CONTROLLER` | `/finance/dashboard` | `finance:review`, `report:spending` | Stage-2 budget review queue & history for assigned high-value requisitions; department spending report. |
| **3** | `PROCUREMENT_OFFICER` | `ROLE_PROCUREMENT_OFFICER` | `/procurement/dashboard` | `supplier:manage`, `purchase-order:manage`, `report:spending` | Approved requisition ordering queue, supplier directory CRUD, purchase order issuance & status management, spending report. |
| **4** | `APPROVER` | `ROLE_APPROVER` | `/approver/dashboard` | `approval:decide` | Stage-1 manager approval queue & decision history for requisitions assigned to them. |
| **5** | `REQUESTER` | `ROLE_REQUESTER` | `/requester/dashboard` | `requisition:create`, `requisition:read-own` | Draft, edit, submit, cancel, and track own purchase requisitions and linked PO delivery progress. |
| **6** | `SUPPLIER` | `ROLE_SUPPLIER` | `/supplier/dashboard` | `supplier:portal`, `purchase-order:acknowledge`, `purchase-order:delivery`, `supplier:profile` | External Supplier Portal strictly isolated to their linked `Supplier` company's purchase orders, delivery updates, history, and contact profile. |

### Multi-Role Support & Workspace Switching
- A single `AppUser` can hold multiple `Role` entries via the `user_role` join table.
- On sign-in or session restoration (`UserMapper.toCurrent`), `RoleName.defaultFor(roles)` selects the assigned role with the **highest privilege priority** (lowest priority integer) as `activeRole` and returns its `dashboardPath`.
- In the React SPA (`AppLayout.tsx`), whenever `user.roles.length > 1`, a **Switch workspace** menu appears in the top header, allowing the user to switch between their assigned role dashboards while automatically adapting the sidebar navigation (`BRANCHED_NAV[activeRole]`).

---

## 2. Authentication Flow

```mermaid
sequenceDiagram
    participant SPA as React SPA (AuthContext)
    participant API as AuthController (/api/v1/auth)
    participant Sec as AuthenticationManager & AppUserDetailsService
    participant DB as Database (app_user / user_role)

    SPA->>API: 1. GET /api/v1/auth/csrf
    API-->>SPA: 204 No Content + Set-Cookie: XSRF-TOKEN
    SPA->>API: 2. POST /api/v1/auth/login (email, password + X-XSRF-TOKEN)
    API->>API: LoginAttemptService.isBlocked(email)? (429 if locked)
    API->>Sec: authenticate(UsernamePasswordAuthenticationToken)
    Sec->>DB: findByEmailIgnoreCase(email)
    DB-->>Sec: AppUser + Roles + Supplier + Department
    Sec-->>API: Authenticated AppUserPrincipal (checks active == true & BCrypt)
    API->>API: Invalidate old HttpSession, create fresh session, save SecurityContext
    API->>DB: AuditService.recordAs("LOGIN_SUCCESS")
    API-->>SPA: 200 OK CurrentUserDto + Set-Cookie: JSESSIONID (HttpOnly)
```

1. **Principal Loading (`AppUserDetailsService` & `AppUserPrincipal`):** Loads `AppUser` by case-insensitive email and wraps it in `AppUserPrincipal`, exposing `id`, `email`, `fullName`, `active` (`isEnabled()`), `roles` (mapped to `ROLE_<NAME>` `SimpleGrantedAuthority` instances), and `supplierId` / `supplierName`.
2. **Real-Time Session Refresh (`SessionRefreshFilter`):** Runs before Spring Security's `AuthorizationFilter` on every HTTP request. It reloads `AppUser` from `UserRepository`:
   - If the user was deactivated (`!u.isActive()`) or deleted, it clears `SecurityContextHolder` and invalidates the `HttpSession` immediately.
   - Otherwise, it rebuilds `AppUserPrincipal` with fresh roles and supplier linkage so administrative role edits take effect on the very next request.

---

## 3. Backend Authorization (`SecurityConfig` & `@PreAuthorize`)

### Filter-Chain Baseline (`SecurityConfig.java`)
- **Public endpoints (`permitAll`):**
  - `OPTIONS /**`
  - `/api/v1/auth/login`, `/api/v1/auth/logout`, `/api/v1/auth/csrf`
  - `/actuator/health`, `/v3/api-docs/**`, `/swagger-ui/**`, `/swagger-ui.html`, `/error`
- **All other endpoints:** `.anyRequest().authenticated()` (returns JSON `401 Unauthorized` via custom `authenticationEntryPoint` or `403 Forbidden` via `accessDeniedHandler`).

### Method-Level `@PreAuthorize` Matrix
`@EnableMethodSecurity` activates declarative role checks across all controllers:

| Controller | Endpoint(s) | `@PreAuthorize` Expression |
| :--- | :--- | :--- |
| `UserController` | `/api/v1/users/reviewers` | `hasRole('REQUESTER')` |
| `UserController` | `/api/v1/users`, `/api/v1/users/{id}` | `hasRole('ADMIN')` |
| `OrganizationController` | `POST/PATCH /departments`, `PUT /settings/approval-policy`, `GET /audit-logs` | `hasRole('ADMIN')` |
| `OrganizationController` | `GET /settings/approval-policy` | `hasAnyRole('ADMIN','REQUESTER','FINANCE_CONTROLLER')` |
| `RequisitionController` | `/mine`, `POST /`, `PUT /{id}`, `POST /{id}/submit`, `POST /{id}/cancel` | `hasRole('REQUESTER')` |
| `RequisitionController` | `/eligible-for-ordering` | `hasRole('PROCUREMENT_OFFICER')` |
| `ApprovalController` | `/manager/**` | `hasRole('APPROVER')` |
| `ApprovalController` | `/finance/**` | `hasRole('FINANCE_CONTROLLER')` |
| `ProcurementController` | Class-level default (`/purchase-orders/**`, `POST/PUT /suppliers`) | `hasRole('PROCUREMENT_OFFICER')` |
| `ProcurementController` | `GET /suppliers`, `GET /suppliers/{id}` | `hasAnyRole('PROCUREMENT_OFFICER','ADMIN')` |
| `SupplierPortalController` | Class-level (`/api/v1/supplier/**`) | `hasRole('SUPPLIER')` |
| `DashboardController` | `/dashboard/{role}` | Matching `hasRole(...)` per endpoint |
| `DashboardController` | `/reports/spending-by-department` | `hasAnyRole('FINANCE_CONTROLLER','PROCUREMENT_OFFICER')` |

---

## 4. Frontend Route Guards (`frontend/src/routes/guards.tsx`)

Frontend guards provide clean UX routing while the backend independently enforces every permission:

- **`PublicRoute`:** Wraps `/login`. Redirects already-authenticated users to their intended destination (if permitted by `canUse(user.roles, from)`) or `defaultDashboard(user.roles, user.dashboardPath)`.
- **`ProtectedRoute`:** Wraps the authenticated application shell. Displays `FullScreenLoader` while `AuthContext` probes `/api/v1/auth/me`, and redirects anonymous visitors to `/login` while preserving `state.from`.
- **`RoleGuard`:** Wraps each role's route group in `App.tsx` (`roles={['REQUESTER']}`, `roles={['SUPPLIER']}`, etc.). If the signed-in user lacks the required role, redirects to `/unauthorized` (`UnauthorizedPage`).

---

## 5. Record Ownership & Tenant Isolation Checks

Role membership alone is never sufficient to access domain records; services enforce strict ownership rules:

1. **Requisition Ownership (`RequisitionServiceImpl`):**
   - `findOwned(actor, id)` verifies `requisition.requester.id.equals(actor.id)` for `update`, `submit`, and `cancel`, throwing `404 Not Found` otherwise.
   - `canView(actor, requisition)` restricts `GET /api/v1/requisitions/{id}` to:
     - The owning requester,
     - The currently assigned `APPROVER` or `FINANCE_CONTROLLER` (or a reviewer who recorded a historical decision on that requisition), or
     - A `PROCUREMENT_OFFICER` **only** when the requisition is `APPROVED` or `ORDERED`.
   - Unauthorized access returns `404 Not Found` (preventing ID enumeration / IDOR).
2. **Assigned Reviewer & Anti-Self-Approval (`ApprovalServiceImpl`):**
   - Verifies the acting reviewer matches `assignedApprover` (for `MANAGER` stage) or `assignedFinance` (for `FINANCE` stage).
   - Blocks self-approval (`requester.id.equals(actor.id)`) whenever `policy.isAllowSelfApproval()` is `false`, logging `APPROVAL_DENIED`.
3. **Admin Self-Modification Guard (`UserServiceImpl`):**
   - Administrators are blocked from altering their own roles, supplier link, or `active` status (`403 Forbidden`) to prevent privilege self-escalation or accidental self-lockout.
4. **Supplier Company Data Isolation (`SupplierPortalServiceImpl`):**
   - `requireLinkedSupplier(actor)` verifies the user is active, holds `ROLE_SUPPLIER`, is linked to a non-null `Supplier`, and that the `Supplier` company itself is `active`.
   - `listOrders` and `listSupplierHistory` always bind `supplier.id == actorSupplier.id` in the database query.
   - `findOwnedOrder` checks `po.getSupplier().getId().equals(supplier.getId())` on every single-order read or mutation; cross-company attempts log `SUPPLIER_ACCESS_DENIED` to `audit_log` and return `404 Not Found`.
