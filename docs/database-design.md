# Database Design

This document details the relational schema of the **Enterprise Procurement Management System**, managed by Flyway migrations `V1__identity_and_audit.sql`, `V2__procurement_schema.sql`, and `V3__supplier_portal_module.sql`.

---

## 1. Entity-Relationship Diagram

```mermaid
erDiagram
    DEPARTMENT ||--o{ APP_USER : "employs"
    DEPARTMENT ||--o{ REQUISITION : "originates"
    SUPPLIER ||--o{ APP_USER : "links portal accounts"
    SUPPLIER ||--o{ PURCHASE_ORDER : "fulfils"
    APP_USER ||--o{ USER_ROLE : "assigned"
    ROLE ||--o{ USER_ROLE : "granted via"
    APP_USER ||--o{ AUDIT_LOG : "actor"
    APP_USER ||--o{ REQUISITION : "requests / reviews"
    PROCUREMENT_CATEGORY ||--o{ REQUISITION : "categorizes (extension)"
    REQUISITION ||--|{ REQUISITION_ITEM : "contains"
    REQUISITION ||--o{ APPROVAL_RECORD : "decided by"
    APP_USER ||--o{ APPROVAL_RECORD : "reviews"
    REQUISITION ||--o| PURCHASE_ORDER : "converted to (1:1)"
    APP_USER ||--o{ PURCHASE_ORDER : "created_by"
    PURCHASE_ORDER ||--|{ PURCHASE_ORDER_ITEM : "contains"
    PURCHASE_ORDER ||--o{ PURCHASE_ORDER_HISTORY : "tracks"
    APP_USER ||--o{ PURCHASE_ORDER_HISTORY : "updated_by"

    DEPARTMENT {
        bigint id PK
        varchar name UK
        varchar description
        boolean active
    }
    ROLE {
        bigint id PK
        varchar name UK
    }
    SUPPLIER {
        bigint id PK
        varchar name UK
        varchar contact_name
        varchar contact_email
        varchar contact_phone
        varchar address
        varchar tax_id
        boolean active
        timestamptz created_at
        timestamptz updated_at
    }
    APP_USER {
        bigint id PK
        varchar full_name
        varchar email UK
        varchar password_hash
        bigint department_id FK
        bigint supplier_id FK
        boolean active
        timestamptz created_at
        timestamptz updated_at
    }
    USER_ROLE {
        bigint user_id PK, FK
        bigint role_id PK, FK
    }
    APPROVAL_POLICY {
        bigint id PK
        varchar name
        boolean finance_review_required
        numeric finance_threshold
        boolean allow_self_approval
        boolean active
        timestamptz updated_at
    }
    REQUISITION {
        bigint id PK
        varchar reference UK
        varchar title
        varchar justification
        bigint requester_id FK
        bigint department_id FK
        bigint category_id FK
        varchar status
        numeric total_amount
        varchar currency
        bigint assigned_approver_id FK
        bigint assigned_finance_id FK
        boolean needs_finance_review
        timestamptz submitted_at
        timestamptz created_at
        timestamptz updated_at
    }
    REQUISITION_ITEM {
        bigint id PK
        bigint requisition_id FK
        varchar description
        numeric quantity
        numeric unit_price
    }
    APPROVAL_RECORD {
        bigint id PK
        bigint requisition_id FK
        varchar stage
        varchar decision
        bigint reviewer_id FK
        varchar comment
        timestamptz decided_at
    }
    PURCHASE_ORDER {
        bigint id PK
        varchar po_number UK
        bigint requisition_id UK, FK
        bigint supplier_id FK
        varchar status
        numeric total_amount
        varchar currency
        date expected_delivery
        bigint created_by_id FK
        timestamptz acknowledged_at
        timestamptz declined_at
        varchar decline_reason
        date dispatch_date
        date estimated_delivery_date
        varchar tracking_number
        varchar carrier
        varchar delivery_notes
        timestamptz delivered_at
        varchar delivery_address
        varchar delivery_instructions
        timestamptz created_at
        timestamptz updated_at
    }
    PURCHASE_ORDER_ITEM {
        bigint id PK
        bigint purchase_order_id FK
        varchar description
        numeric quantity
        numeric unit_price
    }
    PURCHASE_ORDER_HISTORY {
        bigint id PK
        bigint purchase_order_id FK
        bigint actor_user_id FK
        varchar actor_name
        varchar actor_role
        varchar action
        varchar previous_status
        varchar new_status
        varchar tracking_number
        varchar remarks
        timestamptz created_at
    }
    AUDIT_LOG {
        bigint id PK
        bigint actor_user_id FK
        varchar actor_email
        varchar action
        varchar resource_type
        varchar resource_id
        timestamptz timestamp
        varchar correlation_id
        text metadata
    }
```

---

## 2. JPA Entities, Tables, Keys, and Constraints

### 2.1 Identity & Governance Tables (`V1__identity_and_audit.sql` + `V3`)

| Table | JPA Entity | Primary Key | Foreign Keys & Constraints |
| :--- | :--- | :--- | :--- |
| `department` | `Department.java` | `id` (`BIGSERIAL`) | `uq_department_name UNIQUE (name)` |
| `role` | `Role.java` | `id` (`BIGSERIAL`) | `uq_role_name UNIQUE (name)`, `ck_role_name CHECK (name IN ('REQUESTER','APPROVER','PROCUREMENT_OFFICER','FINANCE_CONTROLLER','ADMIN','SUPPLIER'))` |
| `app_user` | `AppUser.java` | `id` (`BIGSERIAL`) | `uq_app_user_email UNIQUE (email)`, `department_id → department(id)`, `supplier_id → supplier(id)` (added in `V3`); indexed on `department_id` and `supplier_id` |
| `user_role` | `@ManyToMany` on `AppUser.roles` | `(user_id, role_id)` | `user_id → app_user(id) ON DELETE CASCADE`, `role_id → role(id)`; indexed on `role_id` |
| `audit_log` | `AuditLog.java` | `id` (`BIGSERIAL`) | `actor_user_id → app_user(id) ON DELETE SET NULL`; indexed on `"timestamp" DESC`, `actor_user_id`, and `action` |

### 2.2 Procurement & Fulfilment Tables (`V2__procurement_schema.sql` + `V3`)

| Table | JPA Entity | Primary Key | Foreign Keys & Constraints |
| :--- | :--- | :--- | :--- |
| `supplier` | `Supplier.java` | `id` (`BIGSERIAL`) | `uq_supplier_name UNIQUE (name)` |
| `procurement_category` | *(Schema extension point in V2)* | `id` (`BIGSERIAL`) | `uq_procurement_category_name UNIQUE (name)` (reserved for future category taxonomy; not yet exposed via JPA/REST) |
| `approval_policy` | `ApprovalPolicy.java` | `id` (`BIGSERIAL`) | `ck_policy_threshold CHECK (finance_threshold >= 0)` |
| `requisition` | `Requisition.java` | `id` (`BIGSERIAL`) | `uq_requisition_reference UNIQUE (reference)`, `requester_id → app_user(id)`, `department_id → department(id)`, `category_id → procurement_category(id)`, `assigned_approver_id → app_user(id)`, `assigned_finance_id → app_user(id)`, `ck_requisition_status` (`DRAFT`, `PENDING_APPROVAL`, `PENDING_FINANCE`, `APPROVED`, `REJECTED`, `CANCELLED`, `ORDERED`) |
| `requisition_item` | `RequisitionItem.java` | `id` (`BIGSERIAL`) | `requisition_id → requisition(id) ON DELETE CASCADE`, `ck_req_item_qty CHECK (quantity > 0)`, `ck_req_item_price CHECK (unit_price >= 0)` |
| `approval_record` | `ApprovalRecord.java` | `id` (`BIGSERIAL`) | `requisition_id → requisition(id) ON DELETE CASCADE`, `reviewer_id → app_user(id)`, `ck_approval_stage CHECK (stage IN ('MANAGER','FINANCE'))`, `ck_approval_decision CHECK (decision IN ('APPROVED','REJECTED'))` |
| `purchase_order` | `PurchaseOrder.java` | `id` (`BIGSERIAL`) | `uq_po_number UNIQUE (po_number)`, `uq_po_requisition UNIQUE (requisition_id)` (1:1 lock with `requisition(id)`), `supplier_id → supplier(id)`, `created_by_id → app_user(id)`, `ck_po_status` (`ISSUED`, `ACKNOWLEDGED`, `DECLINED`, `PREPARING`, `DISPATCHED`, `IN_TRANSIT`, `PARTIALLY_DELIVERED`, `DELIVERED`, `CANCELLED`) |
| `purchase_order_item` | `PurchaseOrderItem.java` | `id` (`BIGSERIAL`) | `purchase_order_id → purchase_order(id) ON DELETE CASCADE`, `ck_po_item_qty CHECK (quantity > 0)`, `ck_po_item_price CHECK (unit_price >= 0)` |
| `purchase_order_history` | `PurchaseOrderHistory.java` | `id` (`BIGSERIAL`) | `purchase_order_id → purchase_order(id) ON DELETE CASCADE`, `actor_user_id → app_user(id) ON DELETE SET NULL`; indexed on `(purchase_order_id, created_at DESC)` |

---

## 3. Database Sequences & Seed Data

- **Sequences:**
  - `requisition_ref_seq` (starts at `1000`) — backs `REQ-1000`, `REQ-1001`, ...
  - `po_number_seq` (starts at `5000`) — backs `PO-5000`, `PO-5001`, ...
- **Flyway Seed Rows:**
  - `V1` and `V3` seed all six `role` rows (`REQUESTER`, `APPROVER`, `PROCUREMENT_OFFICER`, `FINANCE_CONTROLLER`, `ADMIN`, `SUPPLIER`).
  - `V2` inserts the default `approval_policy` (`finance_review_required = TRUE`, `finance_threshold = 10000.00`, `allow_self_approval = FALSE`).
- **Application Startup Bootstrap (`DataInitializer.java`):**
  - Ensures sequences, roles, default policy, and default enterprise suppliers (`Dell Technologies`, `Office Depot`, `Amazon Business`) exist.
  - Creates the initial bootstrap `ADMIN` account if no `ADMIN` user exists.
  - When `app.dev-seed.enabled=true` (active in the `local` profile), seeds demo users for all 6 roles (linking `supplier@procurement.local` to `Dell Technologies`).
