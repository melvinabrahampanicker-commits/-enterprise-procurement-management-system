-- V3: supplier portal module, supplier user-company linking, and extended purchase order fulfilment lifecycle

ALTER TABLE role DROP CONSTRAINT IF EXISTS ck_role_name;
ALTER TABLE role ADD CONSTRAINT ck_role_name CHECK (name IN
    ('REQUESTER', 'APPROVER', 'PROCUREMENT_OFFICER', 'FINANCE_CONTROLLER', 'ADMIN', 'SUPPLIER'));

INSERT INTO role (name) VALUES ('SUPPLIER') ON CONFLICT (name) DO NOTHING;

ALTER TABLE app_user ADD COLUMN IF NOT EXISTS supplier_id BIGINT REFERENCES supplier (id);
CREATE INDEX IF NOT EXISTS idx_app_user_supplier ON app_user (supplier_id);

ALTER TABLE purchase_order DROP CONSTRAINT IF EXISTS ck_po_status;
ALTER TABLE purchase_order ADD CONSTRAINT ck_po_status CHECK (status IN
    ('ISSUED', 'ACKNOWLEDGED', 'DECLINED', 'PREPARING', 'DISPATCHED', 'IN_TRANSIT', 'PARTIALLY_DELIVERED', 'DELIVERED', 'CANCELLED'));

ALTER TABLE purchase_order ADD COLUMN IF NOT EXISTS acknowledged_at TIMESTAMPTZ;
ALTER TABLE purchase_order ADD COLUMN IF NOT EXISTS declined_at TIMESTAMPTZ;
ALTER TABLE purchase_order ADD COLUMN IF NOT EXISTS decline_reason VARCHAR(1000);
ALTER TABLE purchase_order ADD COLUMN IF NOT EXISTS dispatch_date DATE;
ALTER TABLE purchase_order ADD COLUMN IF NOT EXISTS estimated_delivery_date DATE;
ALTER TABLE purchase_order ADD COLUMN IF NOT EXISTS tracking_number VARCHAR(120);
ALTER TABLE purchase_order ADD COLUMN IF NOT EXISTS carrier VARCHAR(120);
ALTER TABLE purchase_order ADD COLUMN IF NOT EXISTS delivery_notes VARCHAR(1000);
ALTER TABLE purchase_order ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMPTZ;
ALTER TABLE purchase_order ADD COLUMN IF NOT EXISTS delivery_address VARCHAR(500);
ALTER TABLE purchase_order ADD COLUMN IF NOT EXISTS delivery_instructions VARCHAR(1000);

CREATE TABLE IF NOT EXISTS purchase_order_history (
    id                BIGSERIAL PRIMARY KEY,
    purchase_order_id BIGINT       NOT NULL REFERENCES purchase_order (id) ON DELETE CASCADE,
    actor_user_id     BIGINT       REFERENCES app_user (id) ON DELETE SET NULL,
    actor_name        VARCHAR(150),
    actor_role        VARCHAR(40),
    action            VARCHAR(60)  NOT NULL,
    previous_status   VARCHAR(30),
    new_status        VARCHAR(30)  NOT NULL,
    tracking_number   VARCHAR(120),
    remarks           VARCHAR(1000),
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_po_history_po ON purchase_order_history (purchase_order_id, created_at DESC);

