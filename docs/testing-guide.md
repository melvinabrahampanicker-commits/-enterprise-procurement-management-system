# Testing Guide

This document describes the automated test suites, static verification commands, and end-to-end validation scenarios for **ProcureHub**.

---

## 1. Backend Testing (`backend/src/test/`)

The backend uses **JUnit 5**, **Mockito**, **AssertJ**, **Spring Boot Test**, **Spring Security Test (`SecurityMockMvcRequestPostProcessors`)**, and **H2 (`MODE=PostgreSQL`)** configured via `backend/src/test/resources/application-test.yml`.

### Running the Backend Test Suite

From the `backend/` directory:

```bash
cd backend
mvn test
```

Or from the project root:

```bash
mvn -f backend/pom.xml test
```

### Verified Backend Test Classes (25 Automated Tests)

| Test Class | Type | Tests | Scenarios Verified |
| :--- | :--- | :---: | :--- |
| `AuthControllerTest` | `@WebMvcTest` (MockMvc) | 4 | `GET /api/v1/auth/csrf` (`204`), successful login session persistence (`200`), bad credentials (`401` + failure counter), and locked-out account rejection (`429`). |
| `LoginAttemptServiceTest` | Unit Test | 1 | Consecutive failed login tracking, threshold lockout activation, and reset on successful sign-in. |
| `RequisitionServiceTest` | Unit Test (Mockito) | 5 | Draft creation & reference generation, line-item total calculation, threshold evaluation (`< $10,000` vs `>= $10,000`), reviewer validation, and edit/cancel rules. |
| `ApprovalServiceTest` | Unit Test (Mockito) | 5 | Assigned manager approval, high-value routing to `PENDING_FINANCE`, rejection requiring mandatory comment, anti-self-approval enforcement, and unauthorized reviewer denial (`403`). |
| `PurchaseOrderServiceTest` | Unit Test (Mockito) | 3 | Rejecting PO creation for non-`APPROVED` requisitions (`409`), successful PO creation (`ISSUED` + requisition `ORDERED`), and duplicate PO prevention (`409`). |
| `SupplierPortalServiceTest` | Unit Test (Mockito) | 6 | Full supplier fulfilment lifecycle (`ISSUED → ACKNOWLEDGED → PREPARING → DISPATCHED → IN_TRANSIT → DELIVERED`), cross-supplier data isolation (`404` + `SUPPLIER_ACCESS_DENIED`), duplicate acknowledgement prevention, mandatory decline reason, deactivated supplier blocking (`403`), and restricted profile updates. |
| `SupplierPortalIntegrationTest` | `@SpringBootTest` + MockMvc | 1 | Full multi-role integration workflow: Admin creates two supplier users linked to separate companies → Requester creates/submits requisition → Approver approves → Procurement issues PO → Supplier A views/acknowledges/dispatches/delivers while Supplier B is blocked (`404`) → Procurement & Requester verify live status & 5-entry history → RBAC `403` boundary assertions across all internal & supplier endpoints. |

---

## 2. Frontend Verification (`frontend/`)

The frontend enforces strict TypeScript checking (`strict: true` in `tsconfig.json`) and Vite production bundling.

### Available Frontend Commands

From the `frontend/` directory:

```bash
# 1. Strict TypeScript type checking (zero-emit)
npm run typecheck

# 2. Full typecheck + minified production bundle verification (outputs to frontend/dist/)
npm run build
```
*(On Windows PowerShell if `npm.ps1` is restricted, use `npm.cmd run typecheck` and `npm.cmd run build`.)*

> **Note on Frontend Unit Tests:** `vitest` is installed in `frontend/package.json` (`"test": "vitest run"`), ready for component or utility unit tests to be added under `frontend/src/**/*.test.ts(x)`; currently, automated UI/API workflow verification is covered by TypeScript strict compilation, Vite production builds, and backend MockMvc integration tests.

---

## 3. Manual End-to-End Verification Checklist

When evaluating the running application (`http://localhost:5173`), test the following 15-step cross-role scenario:

1. **Admin (`dev-admin@procurement.local`):** Open **Users** (`/admin/users`), create or edit a user, assign the **Supplier** role, and link them to **Dell Technologies** (or use the seeded `supplier@procurement.local` account).
2. **Admin:** Open **Approval policy** (`/admin/settings`) and confirm Finance Review is enabled at `$10,000.00` with Self-Approval disabled.
3. **Requester (`requester@procurement.local`):** Create a requisition (`/requester/requisitions/new`) with items totaling `>= $10,000` (to test 2-stage approval) or `< $10,000` (1-stage manager approval) and save the draft.
4. **Requester:** Open the draft requisition and click **Submit for Approval**, selecting `Arjun Approver` (and `Farhan Finance` if `>= $10,000`).
5. **Approver (`approver@procurement.local`):** Open **Approval queue** (`/approver/queue`) and approve the requisition (or test rejecting without a comment to verify validation).
6. **Finance Controller (`finance@procurement.local`):** If the total reached `$10,000`, open **Budget reviews** (`/finance/reviews`) and record financial approval (`APPROVED`).
7. **Procurement Officer (`procurement@procurement.local`):** Open **Approved requisitions** (`/procurement/requisitions`), select the requisition, click **Create Purchase Order**, choose **Dell Technologies**, set an expected delivery date, and issue the PO.
8. **Supplier (`supplier@procurement.local`):** Sign in — verify automatic redirection to `/supplier/dashboard` and confirm KPI cards reflect the newly received `ISSUED` order.
9. **Supplier:** Open the PO (`/supplier/orders/:id`) and click **Acknowledge Order** with an estimated delivery date and note.
10. **Procurement Officer:** Refresh `/procurement/orders/:id` and verify the `ACKNOWLEDGED` badge, timestamp, and history entry appear.
11. **Supplier:** Click **Mark as Preparing**, then **Dispatch Shipment** with a carrier name and tracking reference (e.g., `TRK-98451200`).
12. **Supplier:** Update delivery progress to **In Transit** and then click **Confirm Delivered**.
13. **Requester:** Open `/requester/requisitions/:id` and verify the **Purchase Order & Delivery Progress** card displays the PO number, supplier name, `Delivered` status, and tracking reference.
14. **Supplier Security Isolation:** While signed in as `supplier@procurement.local`, navigate to `/admin/users` or `/procurement/orders` (verify redirect to `/unauthorized`) or attempt to load a PO belonging to `Office Depot` (verify `404` / not found).
15. **Admin:** Open **Audit log** (`/admin/audit`) and verify every action (`REQUISITION_CREATED`, `REQUISITION_SUBMITTED`, `APPROVAL_APPROVED`, `PURCHASE_ORDER_CREATED`, `PURCHASE_ORDER_ACKNOWLEDGED`, `PURCHASE_ORDER_DISPATCHED`, `PURCHASE_ORDER_DELIVERED`) is recorded with actor emails and correlation IDs.
