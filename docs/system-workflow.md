# System Workflow

This document traces the complete operational lifecycle implemented in the **Enterprise Procurement Management System**, from requisition drafting through multi-stage approvals, purchase order issuance, and external supplier fulfilment.

---

## 1. End-to-End Workflow Diagram

```mermaid
flowchart TD
    A["1. Requester creates Requisition\n(Status: DRAFT)"] --> B["2. Requester submits Requisition\nSelects Approver (+ Finance Reviewer if >= threshold)\n(Status: PENDING_APPROVAL)"]
    B --> C{"3. Manager Review\n(APPROVER)"}
    C -- "Rejected\n(Comment Required)" --> R["Status: REJECTED\nRequester may edit (-> DRAFT) or cancel"]
    C -- "Approved &\nneedsFinanceReview = false" --> E["Status: APPROVED\nEligible for Purchase Order"]
    C -- "Approved &\nneedsFinanceReview = true" --> D{"4. Finance Review\n(FINANCE_CONTROLLER)\nStatus: PENDING_FINANCE"}
    D -- "Rejected\n(Comment Required)" --> R
    D -- "Approved" --> E
    E --> F["5. Procurement Officer creates PO\nRequisition -> ORDERED\nPurchaseOrder -> ISSUED"]
    F --> G{"6. Supplier Response\n(SUPPLIER Portal)"}
    G -- "Decline\n(Reason Required)" --> H["PO Status: DECLINED\nProcurement Officer may Re-issue (-> ISSUED) or Cancel"]
    G -- "Acknowledge" --> I["PO Status: ACKNOWLEDGED"]
    I --> J["7. Order Preparation\nPO Status: PREPARING"]
    I --> K["8. Dispatch Shipment\n(Tracking Ref + Carrier + Dates)\nPO Status: DISPATCHED"]
    J --> K
    K --> L["9. Transit / Partial Delivery\nPO Status: IN_TRANSIT / PARTIALLY_DELIVERED"]
    K --> M["10. Delivery Confirmation\nPO Status: DELIVERED"]
    L --> M
```

---

## 2. Step-by-Step Operational Stages

### Stage 1: Requisition Creation & Submission (`RequisitionServiceImpl`)
1. **Drafting (`POST /api/v1/requisitions`):**
   - A `REQUESTER` enters a title, business justification, and one or more line items (`description`, `quantity > 0`, `unitPrice >= 0`).
   - The system assigns a unique sequence-backed reference (`REQ-1000`, `REQ-1001`, ...), attaches the requester's department, computes `totalAmount` using `BigDecimal` arithmetic, sets status to `DRAFT`, and records `REQUISITION_CREATED` in `audit_log`.
2. **Editing & Cancellation:**
   - Requisitions in `DRAFT` or `REJECTED` can be edited (`PUT /api/v1/requisitions/{id}`). Editing a `REJECTED` requisition resets its status to `DRAFT` and clears prior reviewer assignments so it can be cleanly resubmitted.
   - Requisitions in `DRAFT`, `REJECTED`, or `PENDING_APPROVAL` can be cancelled (`POST /api/v1/requisitions/{id}/cancel`), moving them to terminal `CANCELLED` status.
3. **Submission (`POST /api/v1/requisitions/{id}/submit`):**
   - Acquires a `PESSIMISTIC_WRITE` lock on the requisition row.
   - Validates that `status == DRAFT` and `totalAmount > 0`.
   - Loads the active `ApprovalPolicy` (`financeReviewRequired`, `financeThreshold`, `allowSelfApproval`).
   - Validates that the chosen `approverId` is an active user holding `ROLE_APPROVER` and is not the requester themselves (unless `allowSelfApproval` is `true`).
   - Evaluates `needsFinanceReview = policy.isFinanceReviewRequired() && totalAmount >= policy.getFinanceThreshold()` (default threshold: `$10,000.00`). If `true`, requires and validates an active `FINANCE_CONTROLLER` (`financeReviewerId`).
   - Transitions the requisition to `PENDING_APPROVAL`, stamps `submittedAt`, and audits `REQUISITION_SUBMITTED`.

---

### Stage 2: Manager Approval (`ApprovalServiceImpl` — `ApprovalStage.MANAGER`)
1. **Queue Inspection (`GET /api/v1/approvals/manager/pending`):**
   - The assigned `APPROVER` views requisitions in `PENDING_APPROVAL` assigned specifically to their user ID, ordered oldest-first (`submittedAt ASC`).
2. **Decision (`POST /api/v1/approvals/manager/{requisitionId}/decision`):**
   - Locks the requisition row (`findByIdForUpdate`).
   - Verifies that `assignedApprover.id == actor.id`, enforces anti-self-approval, and verifies `status == PENDING_APPROVAL`.
   - **If `REJECTED`:** Enforces a non-blank comment (`400 Bad Request` if omitted), persists an `ApprovalRecord` (`stage = MANAGER`, `decision = REJECTED`), and sets requisition status to `REJECTED`.
   - **If `APPROVED`:** Persists an `ApprovalRecord` (`stage = MANAGER`, `decision = APPROVED`). If `needsFinanceReview` is `true`, advances status to `PENDING_FINANCE`; otherwise transitions directly to `APPROVED`.
   - Records `APPROVAL_APPROVED` or `APPROVAL_REJECTED` (or `APPROVAL_DENIED` on unauthorized attempts) in `audit_log`.

---

### Stage 3: Finance Approval (`ApprovalServiceImpl` — `ApprovalStage.FINANCE`)
1. **Queue Inspection (`GET /api/v1/approvals/finance/pending`):**
   - Only requisitions that passed manager review and reached/exceeded the monetary threshold enter `PENDING_FINANCE` in the assigned `FINANCE_CONTROLLER`'s queue.
2. **Decision (`POST /api/v1/approvals/finance/{requisitionId}/decision`):**
   - Verifies `assignedFinance.id == actor.id`, anti-self-approval, and `status == PENDING_FINANCE`.
   - **If `REJECTED`:** Requires a non-blank comment, saves the `FINANCE` `ApprovalRecord`, and sets requisition status to `REJECTED`.
   - **If `APPROVED`:** Saves the `FINANCE` `ApprovalRecord` and transitions the requisition to `APPROVED`.

---

### Stage 4: Purchase Order Creation (`PurchaseOrderServiceImpl`)
1. **Eligible Demand (`GET /api/v1/requisitions/eligible-for-ordering`):**
   - `PROCUREMENT_OFFICER` users view requisitions in terminal `APPROVED` status.
2. **Issuing the Purchase Order (`POST /api/v1/purchase-orders`):**
   - Locks the requisition row (`findByIdForUpdate`).
   - **Strict Gate:** Rejects any requisition whose status is not `APPROVED` (`409 Conflict` + `PURCHASE_ORDER_DENIED` audit log) and rejects duplicate PO creation if a PO already exists for `requisitionId`.
   - Validates that the selected `Supplier` exists and is `active`.
   - Generates `PO-<po_number_seq>` (`PO-5000+`) in `ISSUED` status, copies every `RequisitionItem` into `PurchaseOrderItem` (preserving agreed descriptions, quantities, and unit prices), and stores optional `expectedDelivery`, `deliveryAddress`, and `deliveryInstructions`.
   - Transitions the `Requisition` to `ORDERED`.
   - Writes an `ORDER_ISSUED` entry to `purchase_order_history` and `PURCHASE_ORDER_CREATED` to `audit_log`.

---

### Stage 5: Supplier Acknowledgement or Decline (`SupplierPortalServiceImpl`)
1. **Order Receipt (`GET /api/v1/supplier/orders`, `GET /api/v1/supplier/orders/{id}`):**
   - A `SUPPLIER` user signs in and sees only purchase orders where `po.supplier.id == user.supplier.id`.
2. **Acknowledge (`POST /api/v1/supplier/orders/{id}/acknowledge`):**
   - Allowed only when `po.status == ISSUED` (prevents duplicate acknowledgements).
   - Transitions status to `ACKNOWLEDGED`, records `acknowledgedAt`, optionally records `estimatedDeliveryDate` and supplier notes, appends `ORDER_ACKNOWLEDGED` to `purchase_order_history`, and logs `PURCHASE_ORDER_ACKNOWLEDGED` in `audit_log`.
3. **Decline (`POST /api/v1/supplier/orders/{id}/decline`):**
   - Allowed only when `po.status == ISSUED` and requires a non-blank `reason`.
   - Transitions status to `DECLINED`, stores `declinedAt` and `declineReason`, appends `ORDER_DECLINED` to `purchase_order_history`, and logs `PURCHASE_ORDER_DECLINED` in `audit_log`.
   - A `PROCUREMENT_OFFICER` sees the decline reason on `/procurement/orders/:id` and can either transition `DECLINED → ISSUED` (clearing the prior decline flags after resolving terms) or `DECLINED → CANCELLED`.

---

### Stage 6: Dispatch and Delivery Updates (`SupplierPortalServiceImpl` & `PurchaseOrderServiceImpl`)
1. **Preparation (`POST /api/v1/supplier/orders/{id}/delivery-update` with `status = PREPARING`):**
   - Moves an `ACKNOWLEDGED` order to `PREPARING` while items are picked/packed.
2. **Shipment Dispatch (`POST /api/v1/supplier/orders/{id}/dispatch`):**
   - Allowed from `ACKNOWLEDGED` or `PREPARING`.
   - Requires a non-blank `trackingNumber`, and records `dispatchDate` (defaults to current date), `estimatedDeliveryDate`, `carrier`, and `deliveryNotes`.
   - Transitions status to `DISPATCHED` and writes `ORDER_DISPATCHED` to `purchase_order_history` and `PURCHASE_ORDER_DISPATCHED` to `audit_log`.
3. **Transit & Partial Delivery (`POST /api/v1/supplier/orders/{id}/delivery-update`):**
   - Supports valid forward transitions defined by `PurchaseOrderStatus.allowedNext()` (`IN_TRANSIT`, `PARTIALLY_DELIVERED`, `DELIVERED`) as well as same-stage checkpoint note updates, logging `DELIVERY_UPDATED` in `purchase_order_history`.
4. **Final Delivery Confirmation (`POST /api/v1/supplier/orders/{id}/confirm-delivery`):**
   - Transitions an eligible open order (`ACKNOWLEDGED`, `PREPARING`, `DISPATCHED`, `IN_TRANSIT`, or `PARTIALLY_DELIVERED`) to terminal `DELIVERED` status, stamps `deliveredAt`, records `DELIVERY_CONFIRMED` in `purchase_order_history`, and audits `PURCHASE_ORDER_DELIVERED`.
   - Procurement Officers can also record status transitions via `PATCH /api/v1/purchase-orders/{id}/status`, and Requesters see the live PO fulfilment status, supplier ETA, and tracking reference on `/requester/requisitions/:id`.
