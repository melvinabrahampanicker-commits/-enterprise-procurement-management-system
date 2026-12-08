# Enterprise Procurement Management System (ProcureHub)

A full-stack, role-based enterprise web application for managing the end-to-end corporate procurement lifecycle — from purchase requisition drafting and multi-stage threshold-based approvals to purchase order issuance, external supplier portal fulfilment, shipment tracking, role-specific analytics dashboards, and immutable audit logging.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Problem Statement](#2-problem-statement)
3. [Project Objectives](#3-project-objectives)
4. [Key Features](#4-key-features)
5. [Technology Stack](#5-technology-stack)
6. [System Architecture](#6-system-architecture)
7. [Six User Roles and Their Responsibilities](#7-six-user-roles-and-their-responsibilities)
8. [Complete Procurement Workflow](#8-complete-procurement-workflow)
9. [Role-Based Access Control (RBAC)](#9-role-based-access-control-rbac)
10. [Database Overview](#10-database-overview)
11. [Project Folder Structure](#11-project-folder-structure)
12. [Prerequisites](#12-prerequisites)
13. [Installation Instructions](#13-installation-instructions)
14. [Backend Setup](#14-backend-setup)
15. [Frontend Setup](#15-frontend-setup)
16. [Database Configuration](#16-database-configuration)
17. [How to Run the Application](#17-how-to-run-the-application)
18. [API Documentation and Swagger](#18-api-documentation-and-swagger)
19. [Testing Instructions](#19-testing-instructions)
20. [Security Features](#20-security-features)
21. [Screenshots](#21-screenshots)
22. [License](#22-license)

---

## 1. Project Overview

**ProcureHub** is an enterprise procurement platform built with **Java 21 / Spring Boot 3.3.5** on the backend and **React 18 / TypeScript 5 / Vite / Tailwind CSS** on the frontend. It unifies internal employees, department managers, finance controllers, procurement officers, system administrators, and external vendor representatives on a single platform with strict role-based access control and data isolation.

Every action in the purchasing lifecycle — requisition submission, manager review, high-value financial concurrence, purchase order generation, vendor acknowledgement or decline, shipment dispatch, and final delivery confirmation — is enforced by server-side state machines, pessimistic concurrency locks, and sanitized transactional audit records.

---

## 2. Problem Statement

Organizations frequently manage purchasing requests across disconnected spreadsheets, email threads, and ad-hoc messaging channels. This fragmented approach leads to:

- **Lack of Governance & Financial Controls:** High-value purchases bypass secondary budget reviews or suffer from unauthorized self-approvals.
- **Poor Visibility Across Stakeholders:** Requesters cannot track whether an approved request has been ordered or shipped, while procurement officers lack real-time acknowledgement and tracking updates from suppliers.
- **Duplicate or Unauthorized Ordering:** Without database-level locks and strict state validation, duplicate purchase orders can be issued for a single requisition, or orders can be created before approvals finish.
- **Weak Vendor Isolation & Auditability:** Sharing internal tracking tools with external vendors risks exposing confidential internal approvals or competing suppliers' orders, while manual logs fail compliance audits.

---

## 3. Project Objectives

- Centralize the **requisition-to-delivery** lifecycle within a single web application governed by strict domain state machines.
- Enforce **multi-stage approval routing**, automatically escalating requisitions that meet or exceed configurable monetary thresholds to Finance Controllers.
- Provide a dedicated, company-isolated **Supplier Portal** enabling external vendors to acknowledge or decline purchase orders, submit tracking references, and update delivery milestones without accessing internal workflows.
- Implement defense-in-depth **session security** (HttpOnly cookies, Double-Submit CSRF tokens, brute-force lockout, live session re-validation, and IDOR protection).
- Maintain a complete, credential-redacted **audit trail** and **order status history** for compliance and operational transparency.

---

## 4. Key Features

- **Six Role-Dedicated Workspaces:** Tailored dashboards, KPIs, Recharts visualizations, and navigation trees for `REQUESTER`, `APPROVER`, `FINANCE_CONTROLLER`, `PROCUREMENT_OFFICER`, `ADMIN`, and `SUPPLIER`.
- **Multi-Role Account Support:** Users assigned multiple roles automatically land on their highest-priority workspace and can switch workspaces seamlessly from the header bar.
- **Dynamic Threshold-Based Approval Engine:** Configurable corporate approval policy (`financeReviewRequired`, `financeThreshold`, `allowSelfApproval`) managed at runtime by administrators.
- **One-PO-Per-Requisition Guarantee:** Pessimistic row locking (`PESSIMISTIC_WRITE`) and unique database constraints prevent race conditions and duplicate purchase orders.
- **End-to-End Supplier Fulfilment Portal:** Vendors linked to a specific `Supplier` company can acknowledge orders, decline orders with mandatory justification, record carrier/tracking references on dispatch, update transit stages, confirm delivery, and maintain company contact details.
- **Immutable Audit & Fulfilment Timelines:** System-wide `audit_log` viewer for administrators and per-order `purchase_order_history` timelines visible to suppliers and procurement officers.

---

## 5. Technology Stack

### Backend
| Layer | Technology | Version |
| :--- | :--- | :--- |
| **Language** | Java (LTS) | 21 |
| **Framework** | Spring Boot (`web`, `security`, `data-jpa`, `validation`, `actuator`) | 3.3.5 |
| **Persistence** | Spring Data JPA / Hibernate ORM / HikariCP | 6.5.x |
| **Primary Database** | PostgreSQL | 16 (`postgres:16-alpine`) |
| **Local / Test Database** | H2 In-Memory Database (PostgreSQL compatibility mode) | Runtime / Test |
| **Schema Migrations** | Flyway (`flyway-core`, `flyway-database-postgresql`) | Managed by Spring Boot |
| **API Documentation** | Springdoc OpenAPI / Swagger UI | 2.6.0 |
| **Testing** | JUnit 5, Mockito, AssertJ, Spring MockMvc, Spring Security Test, Testcontainers | Managed by Spring Boot |

### Frontend
| Layer | Technology | Version |
| :--- | :--- | :--- |
| **Framework** | React + React Router DOM | 18.3.1 / 6.28.0 |
| **Language** | TypeScript | ~5.6.3 |
| **Build Tool & Dev Proxy** | Vite | ^5.4.11 |
| **Styling** | Tailwind CSS + PostCSS + Autoprefixer | ^3.4.15 |
| **HTTP Client** | Axios (`withCredentials` + automated CSRF header mirroring) | ^1.7.7 |
| **Data Visualization** | Recharts | ^2.13.3 |
| **Icons & Motion** | Lucide React, Hugeicons React, GSAP | ^0.460.0 / ^1.1.10 / ^3.15.0 |

---

## 6. System Architecture

```text
+---------------------------------------------------------------------------------------------------+
|                             React 18 + TypeScript SPA (Vite :5173)                                |
|   - AuthContext (Session restoration via GET /api/v1/auth/me; zero localStorage tokens)           |
|   - Route Guards (PublicRoute, ProtectedRoute, RoleGuard) & Multi-Role Workspace Switcher         |
|   - Axios Client (withCredentials: true, XSRF-TOKEN cookie -> X-XSRF-TOKEN header)                |
+-------------------------------------------------+-------------------------------------------------+
                                                  |  HTTP / JSON (Vite /api proxy or CORS)
                                                  |  Cookies: JSESSIONID (HttpOnly), XSRF-TOKEN
                                                  v
+---------------------------------------------------------------------------------------------------+
|                           Spring Boot 3.3.5 Backend (Java 21 LTS :8080)                           |
|                                                                                                   |
|  1. Security & Observability Filter Chain                                                         |
|     - CorrelationIdFilter (X-Correlation-Id header & SLF4J MDC)                                   |
|     - CorsFilter & CsrfFilter (CookieCsrfTokenRepository + CsrfCookieFilter)                      |
|     - SessionRefreshFilter (Live DB re-validation of user active state & roles on every request)  |
|     - LoginAttemptService (5 failed attempts -> 15-minute account lockout / HTTP 429)             |
|                                                                                                   |
|  2. Controller Layer (@RestController, Bean Validation, @PreAuthorize)                            |
|     - AuthController (/api/v1/auth)             - ApprovalController (/api/v1/approvals)          |
|     - UserController (/api/v1/users)            - ProcurementController (/api/v1)                 |
|     - OrganizationController (/api/v1)          - SupplierPortalController (/api/v1/supplier)     |
|     - RequisitionController (/api/v1/requisitions) - DashboardController (/api/v1)                |
|                                                                                                   |
|  3. Service Layer (@Transactional Business Rules, State Machines, Record/Company Isolation)       |
|     - UserServiceImpl, OrganizationServiceImpl, RequisitionServiceImpl, ApprovalServiceImpl       |
|     - SupplierServiceImpl, PurchaseOrderServiceImpl, SupplierPortalServiceImpl, DashboardService  |
|     - AuditService (PROPAGATION_REQUIRES_NEW transaction with sensitive key redaction)            |
|                                                                                                   |
|  4. Repository & Specification Layer (Spring Data JPA + Dynamic Criteria Specifications)          |
|     - 10 JPA Repositories + Pessimistic Write Locks + User/Requisition/Audit Specifications       |
|                                                                                                   |
|  5. Persistence Layer (JPA / Hibernate ORM + Flyway Versioned SQL Migrations V1, V2, V3)          |
+-------------------------------------------------+-------------------------------------------------+
                                                  |  JDBC / HikariCP
                                                  v
+---------------------------------------------------------------------------------------------------+
|                PostgreSQL 16 Database (or H2 In-Memory DB in 'local' profile)                     |
+---------------------------------------------------------------------------------------------------+
```

### Layered Backend Execution Flow
`Controller → Service → Repository → JPA/Hibernate → PostgreSQL`

1. **Controller Layer (`com.procurement.controller`):** Accepts REST requests, validates DTO payloads via Jakarta Bean Validation (`@Valid`), enforces coarse-grained role permissions (`@PreAuthorize`), normalizes pagination/sorting (`PageUtil`), and delegates to service interfaces.
2. **Service Layer (`com.procurement.service.impl`):** Executes transactional business workflows (`@Transactional`), enforces fine-grained record ownership and supplier-company isolation, validates state transitions, maps entities to immutable Java `record` DTOs (`UserMapper`, `ProcurementMapper`), and triggers audit events (`AuditService`).
3. **Repository & Specification Layer (`com.procurement.repository`, `com.procurement.specification`):** Encapsulates data access via `JpaRepository` and composable `JpaSpecificationExecutor` predicates, including `@Lock(LockModeType.PESSIMISTIC_WRITE)` queries for state-critical operations.
4. **JPA / Hibernate & Database Layer (`com.procurement.entity`, `db/migration`):** Maps domain objects to relational tables managed by Flyway SQL migrations (`V1`–`V3`) in PostgreSQL 16 (or H2 in PostgreSQL compatibility mode for zero-setup local runs and automated tests).

---

## 7. Six User Roles and Their Responsibilities

Defined in `com.procurement.enums.RoleName` (ordered by privilege priority `1` = highest to `6` = lowest):

| Priority | Role | Authority | Default Dashboard | Permissions | Key Responsibilities |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **1** | `ADMIN` | `ROLE_ADMIN` | `/admin/dashboard` | `user:manage`, `department:manage`, `policy:manage`, `audit:read` | Create/activate/deactivate user accounts, assign roles, link `SUPPLIER` users to supplier companies, manage departments, configure finance approval thresholds, and inspect system audit logs. |
| **2** | `FINANCE_CONTROLLER` | `ROLE_FINANCE_CONTROLLER` | `/finance/dashboard` | `finance:review`, `report:spending` | Audit high-value requisitions assigned for Stage-2 budget compliance review; approve or reject with comments; analyze department spending reports. |
| **3** | `PROCUREMENT_OFFICER` | `ROLE_PROCUREMENT_OFFICER` | `/procurement/dashboard` | `supplier:manage`, `purchase-order:manage`, `report:spending` | Maintain the vendor directory, issue Purchase Orders from `APPROVED` requisitions, monitor supplier acknowledgements, track dispatches/deliveries, and handle declined or overdue orders. |
| **4** | `APPROVER` | `ROLE_APPROVER` | `/approver/dashboard` | `approval:decide` | Review Stage-1 requisitions assigned to them; approve requests or reject them with mandatory constructive feedback. |
| **5** | `REQUESTER` | `ROLE_REQUESTER` | `/requester/dashboard` | `requisition:create`, `requisition:read-own` | Draft purchase requisitions with line items, edit `DRAFT`/`REJECTED` requests, submit for approval with designated reviewers, cancel eligible requests, and track approval and PO delivery progress. |
| **6** | `SUPPLIER` | `ROLE_SUPPLIER` | `/supplier/dashboard` | `supplier:portal`, `purchase-order:acknowledge`, `purchase-order:delivery`, `supplier:profile` | Access the external Supplier Portal scoped strictly to their linked `Supplier` company; view assigned POs, acknowledge or decline orders, dispatch shipments with tracking numbers, update transit/delivery status, view order history, and update permitted company contact info. |

---

## 8. Complete Procurement Workflow

### Stage A — Requisition Lifecycle (`RequisitionStatus`)

```text
DRAFT ──(submit)──► PENDING_APPROVAL ──(manager approve, < threshold)──► APPROVED ──(issue PO)──► ORDERED
  ▲                        │                                                 ▲
  │                        ├──(manager approve, >= finance threshold)──► PENDING_FINANCE ──(finance approve)─┘
  │                        │                                                 │
  └───(edit & revise)◄─────┴──────────(manager or finance reject)───────► REJECTED
  
  * Requesters may cancel requisitions in DRAFT, REJECTED, or PENDING_APPROVAL ──► CANCELLED
```

### Stage B — Purchase Order & Supplier Fulfilment Lifecycle (`PurchaseOrderStatus`)

```text
ISSUED ──(supplier / procurement acknowledge)──► ACKNOWLEDGED ──► PREPARING ──► DISPATCHED ──► IN_TRANSIT
  │                                                   │               │              │             │
  ├──(supplier decline + mandatory reason)──► DECLINED │               │              │             ▼
  │       └──(procurement re-issue)──► ISSUED         └───────────────┴──────────────┴──► PARTIALLY_DELIVERED
  │       └──(procurement cancel)────► CANCELLED                                                   │
  │                                                                                                ▼
  └──────(procurement cancel from any non-terminal state)──► CANCELLED                         DELIVERED
```

1. **Requisition Creation & Submission:** A `REQUESTER` creates a draft (`REQ-1000+`) and submits it with an `APPROVER` (and a `FINANCE_CONTROLLER` when the total meets/exceeds the active policy's `financeThreshold`, default `$10,000.00`).
2. **Manager & Finance Approvals:** The assigned `APPROVER` approves or rejects. If `needsFinanceReview` is true, manager approval advances the request to `PENDING_FINANCE`; otherwise it becomes `APPROVED`.
3. **Purchase Order Generation:** A `PROCUREMENT_OFFICER` selects an active supplier and issues a PO (`PO-5000+`) from an `APPROVED` requisition. The requisition transitions to `ORDERED`, line items are snapshotted into `purchase_order_item`, and `ORDER_ISSUED` is logged in `purchase_order_history`.
4. **Supplier Portal Fulfilment:** Users with the `SUPPLIER` role linked to that supplier company see the `ISSUED` order on `/supplier/orders`, acknowledge (or decline with a reason), mark `PREPARING`, dispatch with carrier and tracking details (`DISPATCHED`), update transit milestones (`IN_TRANSIT`, `PARTIALLY_DELIVERED`), and confirm final delivery (`DELIVERED`). Procurement Officers and Requesters see live fulfilment updates on their order/requisition detail pages.

---

## 9. Role-Based Access Control (RBAC)

- **Backend Enforcement:** Spring Security `@EnableMethodSecurity` and `@PreAuthorize` annotations guard every controller endpoint. `RoleName` maps each persisted role to `ROLE_<NAME>` Spring authorities.
- **Multi-Role Priority & Workspace Switching:** Users can hold multiple roles via the `user_role` table. `RoleName.defaultFor(...)` deterministically selects the highest-priority role as the initial landing dashboard, while `AppLayout.tsx` renders a workspace switcher menu for navigating across assigned role sections.
- **Frontend Route Protection:** `ProtectedRoute` requires an authenticated session, and `RoleGuard` restricts `/requester/*`, `/approver/*`, `/procurement/*`, `/finance/*`, `/admin/*`, and `/supplier/*` routes (redirecting unauthorized navigation to `/unauthorized`).
- **Record & Company Isolation:**
  - `REQUESTER` users can only read or mutate their own requisitions (non-owned IDs return `404 Not Found` to prevent ID enumeration).
  - `APPROVER` and `FINANCE_CONTROLLER` users can only decide requisitions explicitly assigned to their user ID at the active stage.
  - `SUPPLIER` users must be linked to an active `Supplier` company (`app_user.supplier_id`) and can only query or update `PurchaseOrder` records belonging to that company (`SupplierPortalServiceImpl` logs `SUPPLIER_ACCESS_DENIED` and returns `404` on cross-supplier access attempts).

---

## 10. Database Overview

Schema migrations live in `backend/src/main/resources/db/migration/`:

- **`V1__identity_and_audit.sql`:** Core identity, RBAC, and audit tables (`department`, `role`, `app_user`, `user_role`, `audit_log`).
- **`V2__procurement_schema.sql`:** Procurement domain tables and sequences (`supplier`, `procurement_category`, `approval_policy`, `requisition`, `requisition_item`, `approval_record`, `purchase_order`, `purchase_order_item`, `requisition_ref_seq`, `po_number_seq`).
- **`V3__supplier_portal_module.sql`:** Adds the `SUPPLIER` role, links `app_user.supplier_id → supplier(id)`, extends `purchase_order` fulfilment statuses and shipment columns, and creates `purchase_order_history`.

### Core Tables & Relationships

| Table | Purpose & Key Relationships |
| :--- | :--- |
| `department` | Organizational units (`id`, unique `name`, `description`, `active`). |
| `role` | Persisted role catalogue (`REQUESTER`, `APPROVER`, `PROCUREMENT_OFFICER`, `FINANCE_CONTROLLER`, `ADMIN`, `SUPPLIER`). |
| `supplier` | Vendor master records (`id`, unique `name`, contact fields, `address`, `tax_id`, `active`). |
| `app_user` | User accounts; optional FKs `department_id → department(id)` and `supplier_id → supplier(id)`. |
| `user_role` | Many-to-many join table (`user_id → app_user`, `role_id → role`). |
| `approval_policy` | Active financial governance settings (`finance_review_required`, `finance_threshold`, `allow_self_approval`). |
| `requisition` | Purchase requests (`reference` unique, FKs to `requester_id`, `department_id`, `assigned_approver_id`, `assigned_finance_id`). |
| `requisition_item` | Line items belonging to a requisition (`requisition_id` `ON DELETE CASCADE`, `quantity`, `unit_price`). |
| `approval_record` | Immutable Stage-1 (`MANAGER`) and Stage-2 (`FINANCE`) review decisions (`requisition_id`, `reviewer_id`, `decision`, `comment`). |
| `purchase_order` | Official orders (`po_number` unique, `requisition_id` unique FK enforcing 1 PO per requisition, `supplier_id` FK, `created_by_id` FK, plus acknowledgement, decline, carrier, tracking, and delivery columns). |
| `purchase_order_item` | Snapshotted PO line items (`purchase_order_id` `ON DELETE CASCADE`). |
| `purchase_order_history` | Chronological log of PO status transitions, tracking numbers, actors, and remarks (`purchase_order_id` `ON DELETE CASCADE`). |
| `audit_log` | System-wide immutable security and business audit events (`actor_user_id`, `action`, `resource_type`, `resource_id`, `correlation_id`, sanitized JSON `metadata`). |

---

## 11. Project Folder Structure

```text
.
├── .env.example                            # Safe environment variable template
├── .gitignore                              # Excludes .env, target/, node_modules/, dist/, logs, IDE files
├── docker-compose.yml                      # PostgreSQL 16 container configuration
├── README.md                               # Project documentation
├── backend/
│   ├── pom.xml                             # Maven build & Spring Boot 3.3.5 dependencies
│   └── src/
│       ├── main/
│       │   ├── java/com/procurement/
│       │   │   ├── ProcurementApplication.java
│       │   │   ├── audit/                  # AuditService (credential-redacted REQUIRES_NEW logging)
│       │   │   ├── config/                 # SecurityConfig, OpenApiConfig, DataInitializer
│       │   │   ├── controller/             # REST controllers & PageUtil
│       │   │   ├── dto/                    # Java record request/response DTOs
│       │   │   ├── entity/                 # JPA entities
│       │   │   ├── enums/                  # RoleName, RequisitionStatus, PurchaseOrderStatus, etc.
│       │   │   ├── exception/              # ApiException & GlobalExceptionHandler
│       │   │   ├── mapper/                 # Static entity-to-DTO mappers
│       │   │   ├── repository/             # Spring Data JPA repositories
│       │   │   ├── security/               # Principal, UserDetailsService, filters & login lockout
│       │   │   ├── service/                # Service interfaces & transactional implementations (impl/)
│       │   │   └── specification/          # Dynamic JPA Criteria specifications
│       │   └── resources/
│       │       ├── application.yml         # Base configuration (PostgreSQL + Flyway)
│       │       ├── application-local.yml   # Local H2 zero-setup profile
│       │       └── db/migration/           # Flyway SQL migrations (V1, V2, V3)
│       └── test/
│           ├── java/com/procurement/       # Unit, MockMvc & end-to-end integration tests
│           └── resources/application-test.yml
└── frontend/
    ├── index.html
    ├── package.json
    ├── tailwind.config.js
    ├── tsconfig.json
    ├── vite.config.ts                      # Dev server (:5173) & /api proxy to backend (:8080)
    └── src/
        ├── App.tsx                         # Application router & RoleGuard layout
        ├── main.tsx                        # React root mount
        ├── index.css                       # Tailwind directives & component classes
        ├── api/                            # Axios client (client.ts) & typed API modules (endpoints.ts)
        ├── auth/                           # Session authentication context (AuthContext.tsx)
        ├── components/                     # Reusable UI primitives, charts & navigation menu
        ├── hooks/                          # useAsync & useDebounced hooks
        ├── layouts/                        # Authenticated shell, breadcrumbs & sidebar (AppLayout.tsx)
        ├── pages/                          # Role-organized pages (auth, requester, approver, finance, procurement, admin, supplier)
        ├── routes/                         # PublicRoute, ProtectedRoute & RoleGuard
        ├── types/                          # TypeScript domain models
        └── utils/                          # Currency/date formatters & role navigation definitions
```

---

## 12. Prerequisites

- **Java 21 LTS** (`java -version`)
- **Apache Maven 3.9+** (`mvn -v`)
- **Node.js 18+** and **npm** (`node -v`, `npm -v`)
- **Docker & Docker Compose** *(optional — required only if running with PostgreSQL 16 instead of the default zero-setup `local` H2 profile)*

---

## 13. Installation Instructions

1. **Clone the repository:**
   ```bash
   git clone <YOUR_GITHUB_REPOSITORY_URL>
   cd "infosys 2.0"
   ```

2. **Create your local `.env` file from the template:**
   ```bash
   # Linux / macOS
   cp .env.example .env

   # Windows PowerShell
   Copy-Item .env.example .env
   ```
   Edit `.env` and replace placeholder values (`CHANGE_ME_...`) with your own local passwords. `.env` is excluded from Git by `.gitignore`.

---

## 14. Backend Setup

Compile the Spring Boot backend and download Maven dependencies:

```bash
cd backend
mvn clean compile
```

---

## 15. Frontend Setup

Install the frontend Node.js packages:

```bash
cd frontend
npm install
```

During development, Vite runs on `http://localhost:5173` and automatically proxies `/api` requests to `http://localhost:8080` (configured in `frontend/vite.config.ts`), ensuring same-origin session and CSRF cookie handling.

---

## 16. Database Configuration

The backend supports **two execution modes**:

### Mode 1: Zero-Setup Local Mode (Default — `local` Profile)
By default, `application.yml` activates `SPRING_PROFILES_ACTIVE=local` (`application-local.yml`), which:
- Uses an **in-memory H2 database** (`jdbc:h2:mem:procurement;MODE=PostgreSQL`).
- Auto-generates the schema via Hibernate (`ddl-auto: update`) with Flyway disabled.
- Automatically seeds default departments, enterprise suppliers (`Dell Technologies`, `Office Depot`, `Amazon Business`), the `$10,000` approval policy, and demo user accounts for all **6 roles** via `DataInitializer`.

### Mode 2: PostgreSQL 16 + Flyway Migrations
To run against PostgreSQL 16 using Flyway migrations (`V1`–`V3`):

1. Configure `DB_PASSWORD` and `BOOTSTRAP_ADMIN_PASSWORD` (minimum 12 characters) in `.env`.
2. Start the PostgreSQL container from the project root:
   ```bash
   docker compose up -d
   ```
   Default connection parameters from `docker-compose.yml` and `.env.example`:
   - **Host / Port:** `localhost:5432`
   - **Database:** `procurement`
   - **Username:** `procurement`
   - **JDBC URL:** `jdbc:postgresql://localhost:5432/procurement`
3. Export environment variables (including `SPRING_PROFILES_ACTIVE=postgres`) when starting the backend so Spring uses the base PostgreSQL + Flyway configuration in `application.yml`.

---

## 17. How to Run the Application

### Option A: Quick Start (Local H2 Profile + Demo Accounts)

1. **Terminal 1 — Start the Spring Boot Backend (`http://localhost:8080`):**
   ```bash
   cd backend
   mvn spring-boot:run
   ```

2. **Terminal 2 — Start the Vite Frontend (`http://localhost:5173`):**
   ```bash
   cd frontend
   npm run dev
   ```

3. Open **http://localhost:5173/login** in your browser.

#### Seeded Demo Accounts (`local` profile)
When `app.dev-seed.enabled=true` (enabled in `local` mode), `DataInitializer` seeds one account per role using the configured `app.dev-seed.password` (and you can use the **Quick 1-Click Sign-In** selector on the Login page):

| Role | Demo Email | Linked Department / Supplier |
| :--- | :--- | :--- |
| **Requester** | `requester@procurement.local` | Engineering |
| **Approver** | `approver@procurement.local` | Engineering |
| **Finance Controller** | `finance@procurement.local` | Finance |
| **Procurement Officer** | `procurement@procurement.local` | Operations |
| **System Administrator** | `dev-admin@procurement.local` | Operations |
| **Supplier** | `supplier@procurement.local` | Linked Company: **Dell Technologies** |

### Option B: Running with PostgreSQL 16 + Flyway

```powershell
# Windows PowerShell example (from project root)
docker compose up -d

$env:SPRING_PROFILES_ACTIVE="postgres"
$env:DB_URL="jdbc:postgresql://localhost:5432/procurement"
$env:DB_USER="procurement"
$env:DB_PASSWORD="<YOUR_DB_PASSWORD>"
$env:BOOTSTRAP_ADMIN_EMAIL="admin@example.com"
$env:BOOTSTRAP_ADMIN_PASSWORD="<YOUR_MIN_12_CHAR_ADMIN_PASSWORD>"

mvn -f backend/pom.xml spring-boot:run
```

---

## 18. API Documentation and Swagger

When the backend is running, interactive OpenAPI 3 documentation is available at:

- **Swagger UI:** `http://localhost:8080/swagger-ui.html`
- **OpenAPI JSON Spec:** `http://localhost:8080/v3/api-docs`
- **Health Check:** `http://localhost:8080/actuator/health`

> **Authenticating in Swagger UI:** First call `GET /api/v1/auth/csrf`, copy the `XSRF-TOKEN` cookie value into the `X-XSRF-TOKEN` header, and sign in via `POST /api/v1/auth/login`. Subsequent requests use the browser's `JSESSIONID` session cookie automatically.

### REST API Summary (`/api/v1`)

| Module | Method & Endpoint | Required Role(s) | Description |
| :--- | :--- | :--- | :--- |
| **Auth** | `GET /auth/csrf` | Public | Issue `XSRF-TOKEN` CSRF cookie |
| **Auth** | `POST /auth/login` | Public | Authenticate & create server session |
| **Auth** | `POST /auth/logout` | Public | Invalidate current session |
| **Auth** | `GET /auth/me` | Authenticated | Restore current user profile, roles & permissions |
| **Users** | `GET /users/me` | Authenticated | Current user profile |
| **Users** | `PATCH /users/me/password` | Authenticated | Change own password |
| **Users** | `GET /users/reviewers?role=...` | `REQUESTER` | List active `APPROVER` / `FINANCE_CONTROLLER` reviewers |
| **Users** | `GET /users`, `GET /users/{id}` | `ADMIN` | Search, paginate & view user accounts |
| **Users** | `POST /users`, `PATCH /users/{id}` | `ADMIN` | Create or update user roles, department, supplier & status |
| **Org** | `GET /roles` | Authenticated | Role catalogue, descriptions & permissions |
| **Org** | `GET /departments` | Authenticated | List departments (inactive visible to `ADMIN` only) |
| **Org** | `POST /departments`, `PATCH /departments/{id}` | `ADMIN` | Create or update departments |
| **Org** | `GET /settings/approval-policy` | `ADMIN`, `REQUESTER`, `FINANCE_CONTROLLER` | View active approval policy |
| **Org** | `PUT /settings/approval-policy` | `ADMIN` | Update finance review threshold & self-approval policy |
| **Org** | `GET /audit-logs` | `ADMIN` | Search & paginate immutable audit trail |
| **Requisitions** | `GET /requisitions/mine` | `REQUESTER` | List own requisitions with status/text filters |
| **Requisitions** | `POST /requisitions`, `PUT /requisitions/{id}` | `REQUESTER` | Create or edit draft/rejected requisitions |
| **Requisitions** | `POST /requisitions/{id}/submit` | `REQUESTER` | Submit draft requisition for approval |
| **Requisitions** | `POST /requisitions/{id}/cancel` | `REQUESTER` | Cancel eligible own requisition |
| **Requisitions** | `GET /requisitions/eligible-for-ordering` | `PROCUREMENT_OFFICER` | List `APPROVED` requisitions awaiting a PO |
| **Requisitions** | `GET /requisitions/{id}` | Authenticated (Record-Checked) | View requisition detail, approvals & linked PO progress |
| **Approvals** | `GET /approvals/manager/pending`, `.../history` | `APPROVER` | Manager pending queue & decision history |
| **Approvals** | `POST /approvals/manager/{id}/decision` | `APPROVER` | Record Stage-1 `APPROVED` / `REJECTED` decision |
| **Approvals** | `GET /approvals/finance/pending`, `.../history` | `FINANCE_CONTROLLER` | Finance pending queue & decision history |
| **Approvals** | `POST /approvals/finance/{id}/decision` | `FINANCE_CONTROLLER` | Record Stage-2 financial review decision |
| **Procurement** | `GET /suppliers`, `GET /suppliers/{id}` | `PROCUREMENT_OFFICER`, `ADMIN` | Search & view supplier directory |
| **Procurement** | `POST /suppliers`, `PUT /suppliers/{id}` | `PROCUREMENT_OFFICER` | Create or update supplier records |
| **Procurement** | `GET /purchase-orders`, `GET /purchase-orders/{id}` | `PROCUREMENT_OFFICER` | List & inspect purchase orders and history |
| **Procurement** | `POST /purchase-orders` | `PROCUREMENT_OFFICER` | Generate a PO from an `APPROVED` requisition |
| **Procurement** | `PATCH /purchase-orders/{id}/status` | `PROCUREMENT_OFFICER` | Update PO lifecycle status |
| **Supplier Portal** | `GET /supplier/dashboard` | `SUPPLIER` | Supplier KPIs, status chart, deadlines & activity |
| **Supplier Portal** | `GET /supplier/orders`, `GET /supplier/orders/{id}` | `SUPPLIER` | List & view POs assigned to the supplier's company |
| **Supplier Portal** | `POST /supplier/orders/{id}/acknowledge` | `SUPPLIER` | Acknowledge an `ISSUED` purchase order |
| **Supplier Portal** | `POST /supplier/orders/{id}/decline` | `SUPPLIER` | Decline an `ISSUED` order with mandatory reason |
| **Supplier Portal** | `POST /supplier/orders/{id}/dispatch` | `SUPPLIER` | Mark order `DISPATCHED` with tracking & carrier details |
| **Supplier Portal** | `POST /supplier/orders/{id}/delivery-update` | `SUPPLIER` | Update delivery stage (`PREPARING`, `IN_TRANSIT`, etc.) |
| **Supplier Portal** | `POST /supplier/orders/{id}/confirm-delivery` | `SUPPLIER` | Confirm final delivery (`DELIVERED`) |
| **Supplier Portal** | `GET /supplier/orders/{id}/history`, `GET /supplier/history` | `SUPPLIER` | Order-specific or company-wide delivery status history |
| **Supplier Portal** | `GET /supplier/profile`, `PUT /supplier/profile` | `SUPPLIER` | View & update permitted supplier contact details |
| **Dashboards** | `GET /dashboard/{requester\|approver\|procurement\|finance\|admin}` | Matching Role | Role-specific dashboard metrics, charts & activity |
| **Reports** | `GET /reports/spending-by-department` | `FINANCE_CONTROLLER`, `PROCUREMENT_OFFICER` | Aggregated approved & ordered spend per department |

---

## 19. Testing Instructions

### Backend Automated Test Suite (25 Tests)
Runs unit tests, MockMvc authentication tests, approval & anti-self-approval rule tests, PO lifecycle tests, and full end-to-end Supplier Portal & cross-supplier security isolation integration tests:

```bash
cd backend
mvn test
```

*Test suites included:*
- `AuthControllerTest` — CSRF cookie initialization, login session establishment, bad credentials (`401`), and rate-limit lockout (`429`).
- `LoginAttemptServiceTest` — Failed login threshold and lockout expiry verification.
- `RequisitionServiceTest` — Draft creation, editing rules, submission routing, and threshold escalation.
- `ApprovalServiceTest` — Assigned reviewer enforcement, anti-self-approval, mandatory rejection comments, and multi-stage transitions.
- `PurchaseOrderServiceTest` — Approval prerequisite enforcement, PO generation, and duplicate PO prevention.
- `SupplierPortalServiceTest` — Full fulfilment lifecycle (`ISSUED → ACKNOWLEDGED → PREPARING → DISPATCHED → IN_TRANSIT → DELIVERED`), decline validation, deactivated account blocking, and cross-supplier isolation.
- `SupplierPortalIntegrationTest` — End-to-end MockMvc workflow across all roles and RBAC boundary assertions (`403` / `404`).

### Frontend TypeScript Check & Production Build
Verifies strict TypeScript compilation (`tsc --noEmit`) and produces the minified Vite production bundle:

```bash
cd frontend
npm run typecheck
npm run build
```

---

## 20. Security Features

1. **Stateful Server-Side Sessions:** Authentication uses an `HttpOnly`, `SameSite=Lax` `JSESSIONID` cookie with a 30-minute inactivity timeout and session-fixation protection (`invalidate()` + `migrateSession()`). No JWTs or credentials are stored in browser `localStorage`.
2. **Double-Submit Cookie CSRF Protection:** Spring Security's `CookieCsrfTokenRepository` issues `XSRF-TOKEN`, and the Axios client automatically attaches `X-XSRF-TOKEN` on all state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`).
3. **Immediate Session Revocation & Role Sync:** `SessionRefreshFilter` re-validates the authenticated principal against the database on every request; deactivating a user immediately invalidates their active session.
4. **Brute-Force Sign-In Throttling:** `LoginAttemptService` tracks consecutive failed login attempts per email and enforces a 15-minute lockout (`HTTP 429 Too Many Requests`) after 5 failures, while returning uniform `401` messages to prevent account enumeration.
5. **BCrypt Cost-12 Password Hashing:** Passwords require 12–72 characters and are hashed with BCrypt strength 12.
6. **IDOR & Cross-Tenant Supplier Isolation:** Record-level ownership checks return `404 Not Found` for unauthorized requisition or purchase order IDs and record `SUPPLIER_ACCESS_DENIED` / `APPROVAL_DENIED` audit events.
7. **Sanitized Independent Audit Transactions:** `AuditService` writes audit records using `PROPAGATION_REQUIRES_NEW` (preserving failure/denial logs even when business transactions roll back) while automatically stripping metadata keys containing `password`, `secret`, `token`, `hash`, or `credential`.
8. **Request Correlation Tracing:** `CorrelationIdFilter` assigns or validates an `X-Correlation-Id` header on every request and propagates it into SLF4J MDC, error responses, and audit log entries.

---

## 21. Screenshots

> Place application screenshots inside `docs/screenshots/` before publishing to render visual previews on GitHub:

| Screen | Recommended File Path |
| :--- | :--- |
| Sign-In Page | `docs/screenshots/01-login.png` |
| Requester Dashboard & Requisition Detail | `docs/screenshots/02-requester-dashboard.png` |
| Approver Queue & Review Modal | `docs/screenshots/03-approver-dashboard.png` |
| Finance Controller Threshold Analytics | `docs/screenshots/04-finance-dashboard.png` |
| Procurement Officer PO Management | `docs/screenshots/05-procurement-dashboard.png` |
| Administrator User & Supplier Linking | `docs/screenshots/06-admin-users.png` |
| Supplier Portal Dashboard & Fulfilment | `docs/screenshots/07-supplier-portal.png` |

---

## 22. License

This project is licensed under the **MIT License** — Copyright (c) 2026 Melvin Abraham Panicker. See the [LICENSE](./LICENSE) file for the full license text.
