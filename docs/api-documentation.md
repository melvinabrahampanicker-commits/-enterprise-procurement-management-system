# REST API Documentation

All REST endpoints are versioned under `/api/v1`, accept and return `application/json`, and use stateful `JSESSIONID` session cookies with `X-XSRF-TOKEN` CSRF protection on mutating methods (`POST`, `PUT`, `PATCH`, `DELETE`).

Interactive OpenAPI 3 documentation is served at `http://localhost:8080/swagger-ui.html` (`/v3/api-docs`).

---

## Common Response Envelopes

### Paginated Response (`PageResponse<T>`)
```json
{
  "content": [],
  "page": 0,
  "size": 20,
  "totalElements": 0,
  "totalPages": 0
}
```

### Error Response (`ApiError`)
```json
{
  "timestamp": "2026-11-28T12:00:00Z",
  "status": 400,
  "error": "Bad Request",
  "message": "Validation failed.",
  "path": "/api/v1/requisitions",
  "correlationId": "4f8c9a12-7d3b-4a2e-9b1c-8e5f1a2b3c4d",
  "fieldErrors": {
    "title": "must not be blank"
  }
}
```

---

## 1. Authentication Module (`AuthController` — `/api/v1/auth`)

| Method | Endpoint | Access | Request Body | Response | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/auth/csrf` | Public | None | `204 No Content` | Initializes the `XSRF-TOKEN` cookie required before `POST /login`. |
| `POST` | `/api/v1/auth/login` | Public | `LoginRequest { email, password }` | `200 OK` (`CurrentUserDto`) | Authenticates credentials, rotates `HttpSession`, sets `JSESSIONID` cookie. Returns `401` on invalid credentials or `429` when locked out. |
| `POST` | `/api/v1/auth/logout` | Public | None | `204 No Content` | Invalidates the server session and clears security context. |
| `GET` | `/api/v1/auth/me` | Authenticated | None | `200 OK` (`CurrentUserDto`) | Restores current user profile, department/supplier ref, roles, `activeRole`, `dashboardPath`, and permissions. |

---

## 2. User Management Module (`UserController` — `/api/v1/users`)

| Method | Endpoint | Access | Request / Params | Response | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/users/me` | Authenticated | None | `200 OK` (`CurrentUserDto`) | Returns the authenticated user's profile. |
| `PATCH` | `/api/v1/users/me/password` | Authenticated | `ChangePasswordRequest { currentPassword, newPassword (12-72 chars) }` | `204 No Content` | Verifies current password and updates BCrypt hash. |
| `GET` | `/api/v1/users/reviewers` | `REQUESTER` | Query: `role` (`APPROVER` or `FINANCE_CONTROLLER`) | `200 OK` (`List<ReviewerDto>`) | Lists active reviewers selectable during requisition submission (excludes current user). |
| `GET` | `/api/v1/users` | `ADMIN` | Query: `q`, `role`, `active`, `departmentId`, `page`, `size`, `sort`, `direction` | `200 OK` (`PageResponse<UserDto>`) | Paginated user directory search. |
| `GET` | `/api/v1/users/{id}` | `ADMIN` | Path: `id` | `200 OK` (`UserDto`) | Fetch single user account details. |
| `POST` | `/api/v1/users` | `ADMIN` | `CreateUserRequest { fullName, email, departmentId?, supplierId?, roles, temporaryPassword }` | `201 Created` (`UserDto`) | Creates a user account (`supplierId` mandatory when `roles` includes `SUPPLIER`). |
| `PATCH` | `/api/v1/users/{id}` | `ADMIN` | `UpdateUserRequest { fullName?, departmentId?, supplierId?, active?, roles? }` | `200 OK` (`UserDto`) | Updates user profile, department, linked supplier company, roles, or active status. |

---

## 3. Organization & Governance Module (`OrganizationController` — `/api/v1`)

| Method | Endpoint | Access | Request / Params | Response | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/roles` | Authenticated | None | `200 OK` (`List<RoleDto>`) | Lists all 6 roles ordered by priority with descriptions, permissions, and dashboard paths. |
| `GET` | `/api/v1/departments` | Authenticated | None | `200 OK` (`List<DepartmentDto>`) | Lists departments (`ADMIN` sees all; other roles see active departments only). |
| `POST` | `/api/v1/departments` | `ADMIN` | `DepartmentRequest { name, description?, active? }` | `201 Created` (`DepartmentDto`) | Creates a new department (`409` on duplicate name). |
| `PATCH` | `/api/v1/departments/{id}` | `ADMIN` | `DepartmentRequest { name, description?, active? }` | `200 OK` (`DepartmentDto`) | Updates department name, description, or active flag. |
| `GET` | `/api/v1/settings/approval-policy` | `ADMIN`, `REQUESTER`, `FINANCE_CONTROLLER` | None | `200 OK` (`PolicyDto`) | Retrieves the active corporate approval policy (`financeReviewRequired`, `financeThreshold`, `allowSelfApproval`). |
| `PUT` | `/api/v1/settings/approval-policy` | `ADMIN` | `PolicyRequest { financeReviewRequired, financeThreshold, allowSelfApproval }` | `200 OK` (`PolicyDto`) | Updates approval policy rules and monetary threshold. |
| `GET` | `/api/v1/audit-logs` | `ADMIN` | Query: `action`, `q`, `page`, `size` | `200 OK` (`PageResponse<AuditLogDto>`) | Searches and paginates system audit logs (`occurredAt DESC`). |

---

## 4. Requisitions Module (`RequisitionController` — `/api/v1/requisitions`)

| Method | Endpoint | Access | Request / Params | Response | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/requisitions/mine` | `REQUESTER` | Query: `status`, `q`, `page`, `size`, `sort`, `direction` | `200 OK` (`PageResponse<RequisitionSummaryDto>`) | Lists the authenticated requester's own requisitions. |
| `GET` | `/api/v1/requisitions/eligible-for-ordering` | `PROCUREMENT_OFFICER` | Query: `page`, `size` | `200 OK` (`PageResponse<RequisitionSummaryDto>`) | Lists `APPROVED` requisitions ready for purchase order generation. |
| `POST` | `/api/v1/requisitions` | `REQUESTER` | `RequisitionRequest { title, justification?, items[{ description, quantity, unitPrice }] }` | `201 Created` (`RequisitionDto`) | Creates a new `DRAFT` requisition (`REQ-<seq>`). |
| `GET` | `/api/v1/requisitions/{id}` | Authenticated (Record-Checked) | Path: `id` | `200 OK` (`RequisitionDto`) | Returns requisition details, line items, approval timeline, linked `purchaseOrder`, and permitted `actions` map (`404` if unauthorized). |
| `PUT` | `/api/v1/requisitions/{id}` | `REQUESTER` (Owner) | `RequisitionRequest { title, justification?, items }` | `200 OK` (`RequisitionDto`) | Updates own `DRAFT` or `REJECTED` requisition (resets `REJECTED` to `DRAFT`). |
| `POST` | `/api/v1/requisitions/{id}/submit` | `REQUESTER` (Owner) | `SubmitRequest { approverId, financeReviewerId? }` | `200 OK` (`RequisitionDto`) | Submits own `DRAFT` requisition for Stage-1 manager approval. |
| `POST` | `/api/v1/requisitions/{id}/cancel` | `REQUESTER` (Owner) | Path: `id` | `200 OK` (`RequisitionDto`) | Cancels own `DRAFT`, `REJECTED`, or `PENDING_APPROVAL` requisition. |

---

## 5. Approvals Module (`ApprovalController` — `/api/v1/approvals`)

| Method | Endpoint | Access | Request / Params | Response | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/approvals/manager/pending` | `APPROVER` | Query: `page`, `size` | `200 OK` (`PageResponse<RequisitionSummaryDto>`) | Requisitions in `PENDING_APPROVAL` assigned to the current approver. |
| `GET` | `/api/v1/approvals/manager/history` | `APPROVER` | Query: `page`, `size` | `200 OK` (`PageResponse<ApprovalHistoryDto>`) | Historical Stage-1 decisions recorded by the current approver. |
| `POST` | `/api/v1/approvals/manager/{requisitionId}/decision` | `APPROVER` (Assigned) | `DecisionRequest { decision: APPROVED\|REJECTED, comment? }` | `200 OK` (`RequisitionDto`) | Records Stage-1 manager approval or rejection (comment required on `REJECTED`). |
| `GET` | `/api/v1/approvals/finance/pending` | `FINANCE_CONTROLLER` | Query: `page`, `size` | `200 OK` (`PageResponse<RequisitionSummaryDto>`) | Requisitions in `PENDING_FINANCE` assigned to the current finance controller. |
| `GET` | `/api/v1/approvals/finance/history` | `FINANCE_CONTROLLER` | Query: `page`, `size` | `200 OK` (`PageResponse<ApprovalHistoryDto>`) | Historical Stage-2 decisions recorded by the current finance controller. |
| `POST` | `/api/v1/approvals/finance/{requisitionId}/decision` | `FINANCE_CONTROLLER` (Assigned) | `DecisionRequest { decision: APPROVED\|REJECTED, comment? }` | `200 OK` (`RequisitionDto`) | Records Stage-2 financial review decision (comment required on `REJECTED`). |

---

## 6. Procurement Module (`ProcurementController` — `/api/v1`)

| Method | Endpoint | Access | Request / Params | Response | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/suppliers` | `PROCUREMENT_OFFICER`, `ADMIN` | Query: `q`, `active`, `page`, `size` | `200 OK` (`PageResponse<SupplierDto>`) | Searches and paginates the supplier directory. |
| `GET` | `/api/v1/suppliers/{id}` | `PROCUREMENT_OFFICER`, `ADMIN` | Path: `id` | `200 OK` (`SupplierDto`) | Retrieves a single supplier record. |
| `POST` | `/api/v1/suppliers` | `PROCUREMENT_OFFICER` | `SupplierRequest { name, contactName?, contactEmail?, contactPhone?, address?, taxId?, active? }` | `201 Created` (`SupplierDto`) | Adds a new vendor to the supplier directory. |
| `PUT` | `/api/v1/suppliers/{id}` | `PROCUREMENT_OFFICER` | `SupplierRequest` | `200 OK` (`SupplierDto`) | Updates an existing vendor record. |
| `GET` | `/api/v1/purchase-orders` | `PROCUREMENT_OFFICER` | Query: `status`, `page`, `size` | `200 OK` (`PageResponse<PurchaseOrderDto>`) | Lists purchase orders with optional status filter. |
| `GET` | `/api/v1/purchase-orders/{id}` | `PROCUREMENT_OFFICER` | Path: `id` | `200 OK` (`PurchaseOrderDto`) | Returns full PO details, line items, shipment metadata, and status `history`. |
| `POST` | `/api/v1/purchase-orders` | `PROCUREMENT_OFFICER` | `CreatePurchaseOrderRequest { requisitionId, supplierId, expectedDelivery?, deliveryAddress?, deliveryInstructions? }` | `201 Created` (`PurchaseOrderDto`) | Creates a PO (`PO-<seq>`) from an `APPROVED` requisition and marks the requisition `ORDERED`. |
| `PATCH` | `/api/v1/purchase-orders/{id}/status` | `PROCUREMENT_OFFICER` | `UpdatePoStatusRequest { status, remarks? }` | `200 OK` (`PurchaseOrderDto`) | Transitions PO status along valid `allowedNext()` edges and records history. |

---

## 7. Supplier Portal Module (`SupplierPortalController` — `/api/v1/supplier`)

All endpoints require `ROLE_SUPPLIER` and strictly scope queries/mutations to the authenticated user's linked `Supplier` company.

| Method | Endpoint | Request / Params | Response | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/supplier/dashboard` | None | `200 OK` (`SupplierDashboardDto`) | Supplier KPI counts, status chart, recent POs, upcoming deadlines, and recent activity. |
| `GET` | `/api/v1/supplier/orders` | Query: `q`, `status`, `deliveryStatus`, `fromDate`, `toDate`, `page`, `size`, `sort`, `direction` | `200 OK` (`PageResponse<PurchaseOrderDto>`) | Paginated list of POs issued to the supplier's company. |
| `GET` | `/api/v1/supplier/orders/{id}` | Path: `id` | `200 OK` (`PurchaseOrderDto`) | Full PO detail, items, delivery instructions, procurement contact, and history (`404` if owned by another supplier). |
| `POST` | `/api/v1/supplier/orders/{id}/acknowledge` | `AcknowledgeOrderRequest { estimatedDeliveryDate?, remarks? }` (optional body) | `200 OK` (`PurchaseOrderDto`) | Transitions an `ISSUED` order to `ACKNOWLEDGED`. |
| `POST` | `/api/v1/supplier/orders/{id}/decline` | `DeclineOrderRequest { reason }` | `200 OK` (`PurchaseOrderDto`) | Transitions an `ISSUED` order to `DECLINED` with a mandatory reason. |
| `POST` | `/api/v1/supplier/orders/{id}/dispatch` | `DispatchOrderRequest { dispatchDate?, estimatedDeliveryDate?, trackingNumber, carrier?, deliveryNotes? }` | `200 OK` (`PurchaseOrderDto`) | Marks an `ACKNOWLEDGED` or `PREPARING` order `DISPATCHED` with mandatory tracking reference. |
| `POST` | `/api/v1/supplier/orders/{id}/delivery-update` | `DeliveryUpdateRequest { status, dispatchDate?, estimatedDeliveryDate?, trackingNumber?, carrier?, deliveryNotes? }` | `200 OK` (`PurchaseOrderDto`) | Updates fulfilment status (`PREPARING`, `DISPATCHED`, `IN_TRANSIT`, `PARTIALLY_DELIVERED`, `DELIVERED`) and shipment metadata. |
| `POST` | `/api/v1/supplier/orders/{id}/confirm-delivery` | `ConfirmDeliveryRequest { deliveryNotes? }` (optional body) | `200 OK` (`PurchaseOrderDto`) | Marks an eligible open order `DELIVERED` and stamps `deliveredAt`. |
| `GET` | `/api/v1/supplier/orders/{id}/history` | Path: `id` | `200 OK` (`List<PurchaseOrderHistoryDto>`) | Chronological status history for a specific owned purchase order. |
| `GET` | `/api/v1/supplier/history` | Query: `page`, `size` | `200 OK` (`PageResponse<PurchaseOrderHistoryDto>`) | Paginated status history across all purchase orders for the supplier company. |
| `GET` | `/api/v1/supplier/profile` | None | `200 OK` (`SupplierProfileDto`) | Returns linked company details and signed-in supplier user info. |
| `PUT` | `/api/v1/supplier/profile` | `UpdateSupplierProfileRequest { contactName?, contactEmail?, contactPhone?, address?, taxId? }` | `200 OK` (`SupplierProfileDto`) | Updates permitted company contact/registration fields (cannot alter company name, active flag, or role). |

---

## 8. Dashboards & Reports Module (`DashboardController` — `/api/v1`)

| Method | Endpoint | Access | Response | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/dashboard/requester` | `REQUESTER` | `200 OK` (`DashboardDto`) | Requester status counts, status pie chart data, and 5 most recent requisitions. |
| `GET` | `/api/v1/dashboard/approver` | `APPROVER` | `200 OK` (`DashboardDto`) | Pending/approved/rejected/overdue(>3d) counts, decision bar chart, and oldest pending queue. |
| `GET` | `/api/v1/dashboard/procurement` | `PROCUREMENT_OFFICER` | `200 OK` (`DashboardDto`) | Awaiting purchasing, active POs, awaiting ack, pending deliveries, in-transit, delivered, declined, overdue & active supplier counts, department spend chart, and PO activity. |
| `GET` | `/api/v1/dashboard/finance` | `FINANCE_CONTROLLER` | `200 OK` (`DashboardDto`) | Finance queue/decision counts, department spend chart, amount threshold bands (`<10k`, `10k-50k`, `50k-100k`, `>=100k`), and recent decisions. |
| `GET` | `/api/v1/dashboard/admin` | `ADMIN` | `200 OK` (`DashboardDto`) | Total/active users, department count, user distribution across all 6 roles, and latest 8 audit log events. |
| `GET` | `/api/v1/reports/spending-by-department` | `FINANCE_CONTROLLER`, `PROCUREMENT_OFFICER` | `200 OK` (`List<ChartPoint>`) | Aggregated spend across `APPROVED` and `ORDERED` requisitions grouped by department. |
