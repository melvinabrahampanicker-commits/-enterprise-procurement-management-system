-- V2: procurement schema

CREATE TABLE supplier (
    id             BIGSERIAL PRIMARY KEY,
    name           VARCHAR(200) NOT NULL,
    contact_name   VARCHAR(150),
    contact_email  VARCHAR(254),
    contact_phone  VARCHAR(40),
    address        VARCHAR(500),
    tax_id         VARCHAR(60),
    active         BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_supplier_name UNIQUE (name)
);

-- Extension point: categories are not yet exposed through the API.
CREATE TABLE procurement_category (
    id          BIGSERIAL PRIMARY KEY,
    name        VARCHAR(120) NOT NULL,
    description VARCHAR(500),
    active      BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT uq_procurement_category_name UNIQUE (name)
);

-- Approval policy: finance review is required when the total reaches the threshold.
CREATE TABLE approval_policy (
    id                         BIGSERIAL PRIMARY KEY,
    name                       VARCHAR(120) NOT NULL,
    finance_review_required    BOOLEAN      NOT NULL DEFAULT TRUE,
    finance_threshold          NUMERIC(15,2) NOT NULL DEFAULT 10000.00,
    allow_self_approval        BOOLEAN      NOT NULL DEFAULT FALSE,
    active                     BOOLEAN      NOT NULL DEFAULT TRUE,
    updated_at                 TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT ck_policy_threshold CHECK (finance_threshold >= 0)
);

CREATE TABLE requisition (
    id                  BIGSERIAL PRIMARY KEY,
    reference           VARCHAR(30)  NOT NULL,
    title               VARCHAR(200) NOT NULL,
    justification       VARCHAR(2000),
    requester_id        BIGINT       NOT NULL REFERENCES app_user (id),
    department_id       BIGINT       REFERENCES department (id),
    category_id         BIGINT       REFERENCES procurement_category (id),
    status              VARCHAR(30)  NOT NULL,
    total_amount        NUMERIC(15,2) NOT NULL DEFAULT 0,
    currency            VARCHAR(3)   NOT NULL DEFAULT 'USD',
    assigned_approver_id BIGINT      REFERENCES app_user (id),
    assigned_finance_id  BIGINT      REFERENCES app_user (id),
    needs_finance_review BOOLEAN     NOT NULL DEFAULT FALSE,
    submitted_at        TIMESTAMPTZ,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT uq_requisition_reference UNIQUE (reference),
    CONSTRAINT ck_requisition_status CHECK (status IN
        ('DRAFT','PENDING_APPROVAL','PENDING_FINANCE','APPROVED','REJECTED','CANCELLED','ORDERED'))
);
CREATE INDEX idx_requisition_requester ON requisition (requester_id);
CREATE INDEX idx_requisition_approver ON requisition (assigned_approver_id);
CREATE INDEX idx_requisition_finance ON requisition (assigned_finance_id);
CREATE INDEX idx_requisition_status ON requisition (status);

CREATE TABLE requisition_item (
    id             BIGSERIAL PRIMARY KEY,
    requisition_id BIGINT        NOT NULL REFERENCES requisition (id) ON DELETE CASCADE,
    description    VARCHAR(300)  NOT NULL,
    quantity       NUMERIC(12,2) NOT NULL,
    unit_price     NUMERIC(15,2) NOT NULL,
    CONSTRAINT ck_req_item_qty CHECK (quantity > 0),
    CONSTRAINT ck_req_item_price CHECK (unit_price >= 0)
);
CREATE INDEX idx_requisition_item_req ON requisition_item (requisition_id);

CREATE TABLE approval_record (
    id             BIGSERIAL PRIMARY KEY,
    requisition_id BIGINT      NOT NULL REFERENCES requisition (id) ON DELETE CASCADE,
    stage          VARCHAR(20) NOT NULL,
    decision       VARCHAR(20) NOT NULL,
    reviewer_id    BIGINT      NOT NULL REFERENCES app_user (id),
    comment        VARCHAR(1000),
    decided_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT ck_approval_stage CHECK (stage IN ('MANAGER','FINANCE')),
    CONSTRAINT ck_approval_decision CHECK (decision IN ('APPROVED','REJECTED'))
);
CREATE INDEX idx_approval_record_req ON approval_record (requisition_id);
CREATE INDEX idx_approval_record_reviewer ON approval_record (reviewer_id);

CREATE TABLE purchase_order (
    id                 BIGSERIAL PRIMARY KEY,
    po_number          VARCHAR(30)  NOT NULL,
    requisition_id     BIGINT       NOT NULL REFERENCES requisition (id),
    supplier_id        BIGINT       NOT NULL REFERENCES supplier (id),
    status             VARCHAR(30)  NOT NULL,
    total_amount       NUMERIC(15,2) NOT NULL,
    currency           VARCHAR(3)   NOT NULL DEFAULT 'USD',
    expected_delivery  DATE,
    created_by_id      BIGINT       NOT NULL REFERENCES app_user (id),
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT uq_po_number UNIQUE (po_number),
    CONSTRAINT uq_po_requisition UNIQUE (requisition_id),
    CONSTRAINT ck_po_status CHECK (status IN
        ('ISSUED','ACKNOWLEDGED','PARTIALLY_DELIVERED','DELIVERED','CANCELLED'))
);
CREATE INDEX idx_po_supplier ON purchase_order (supplier_id);
CREATE INDEX idx_po_status ON purchase_order (status);
CREATE INDEX idx_po_expected ON purchase_order (expected_delivery);

CREATE TABLE purchase_order_item (
    id                BIGSERIAL PRIMARY KEY,
    purchase_order_id BIGINT        NOT NULL REFERENCES purchase_order (id) ON DELETE CASCADE,
    description       VARCHAR(300)  NOT NULL,
    quantity          NUMERIC(12,2) NOT NULL,
    unit_price        NUMERIC(15,2) NOT NULL,
    CONSTRAINT ck_po_item_qty CHECK (quantity > 0),
    CONSTRAINT ck_po_item_price CHECK (unit_price >= 0)
);
CREATE INDEX idx_po_item_po ON purchase_order_item (purchase_order_id);

CREATE SEQUENCE requisition_ref_seq START 1000;
CREATE SEQUENCE po_number_seq START 5000;

INSERT INTO approval_policy (name, finance_review_required, finance_threshold, allow_self_approval, active)
VALUES ('Default policy', TRUE, 10000.00, FALSE, TRUE);
