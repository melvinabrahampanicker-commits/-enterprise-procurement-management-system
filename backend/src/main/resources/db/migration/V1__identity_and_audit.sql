-- V1: identity, access control and audit foundation

CREATE TABLE department (
    id          BIGSERIAL PRIMARY KEY,
    name        VARCHAR(120) NOT NULL,
    description VARCHAR(500),
    active      BOOLEAN      NOT NULL DEFAULT TRUE,
    CONSTRAINT uq_department_name UNIQUE (name)
);

CREATE TABLE role (
    id   BIGSERIAL PRIMARY KEY,
    name VARCHAR(40) NOT NULL,
    CONSTRAINT uq_role_name UNIQUE (name),
    CONSTRAINT ck_role_name CHECK (name IN
        ('REQUESTER', 'APPROVER', 'PROCUREMENT_OFFICER', 'FINANCE_CONTROLLER', 'ADMIN'))
);

CREATE TABLE app_user (
    id            BIGSERIAL PRIMARY KEY,
    full_name     VARCHAR(150) NOT NULL,
    email         VARCHAR(254) NOT NULL,
    password_hash VARCHAR(100) NOT NULL,
    department_id BIGINT REFERENCES department (id),
    active        BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT uq_app_user_email UNIQUE (email)
);
CREATE INDEX idx_app_user_department ON app_user (department_id);

CREATE TABLE user_role (
    user_id BIGINT NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
    role_id BIGINT NOT NULL REFERENCES role (id),
    PRIMARY KEY (user_id, role_id)
);
CREATE INDEX idx_user_role_role ON user_role (role_id);

CREATE TABLE audit_log (
    id             BIGSERIAL PRIMARY KEY,
    actor_user_id  BIGINT REFERENCES app_user (id) ON DELETE SET NULL,
    actor_email    VARCHAR(254),
    action         VARCHAR(80)  NOT NULL,
    resource_type  VARCHAR(60)  NOT NULL,
    resource_id    VARCHAR(60),
    "timestamp"    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    correlation_id VARCHAR(64),
    metadata       TEXT
);
CREATE INDEX idx_audit_timestamp ON audit_log ("timestamp" DESC);
CREATE INDEX idx_audit_actor ON audit_log (actor_user_id);
CREATE INDEX idx_audit_action ON audit_log (action);

INSERT INTO role (name) VALUES
    ('REQUESTER'), ('APPROVER'), ('PROCUREMENT_OFFICER'), ('FINANCE_CONTROLLER'), ('ADMIN');
