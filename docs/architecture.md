# System Architecture

This document describes the architecture of the **Enterprise Procurement Management System (ProcureHub)** based on the actual Spring Boot 3.3.5 and React 18 / TypeScript source code.

---

## 1. High-Level Architecture Overview

The system follows a decoupled, two-tier client–server architecture backed by a relational database:

- **Presentation Tier (`frontend/`):** A single-page application (SPA) built with React 18, TypeScript 5, Vite 5, Tailwind CSS 3, and Recharts.
- **Application & Domain Tier (`backend/`):** A stateless-API / stateful-session REST backend built with Java 21 LTS, Spring Boot 3.3.5, Spring Security 6, Bean Validation, and Spring Data JPA.
- **Persistence Tier (`db/migration/`, `docker-compose.yml`):** PostgreSQL 16 managed via Flyway versioned SQL migrations (`V1`–`V3`), with an in-memory H2 database (`MODE=PostgreSQL`) configured for zero-setup local evaluation and automated testing.

```mermaid
flowchart TD
    subgraph Client["Frontend SPA (React 18 + TypeScript + Vite :5173)"]
        Router["React Router v6 + Route Guards\n(PublicRoute / ProtectedRoute / RoleGuard)"]
        AuthCtx["AuthContext\n(Session State & Multi-Role Workspace)"]
        Pages["Role Pages & Recharts Dashboards\n(Requester, Approver, Finance, Procurement, Admin, Supplier)"]
        AxiosClient["Axios HTTP Client (client.ts & endpoints.ts)\nwithCredentials: true + X-XSRF-TOKEN"]
        Router --> Pages
        AuthCtx --> Router
        Pages --> AxiosClient
    end

    subgraph Server["Spring Boot 3.3.5 Backend (Java 21 :8080)"]
        Filters["Filter Chain\nCorrelationIdFilter -> CorsFilter -> CsrfFilter -> SessionRefreshFilter"]
        Controllers["REST Controllers (@RestController + @Valid + @PreAuthorize)"]
        Services["Domain Services (@Transactional + State Machines + Ownership Isolation)"]
        Audit["AuditService (PROPAGATION_REQUIRES_NEW + Secret Redaction)"]
        Mappers["Static Mappers & Java Record DTOs"]
        Repos["Spring Data JPA Repositories + Criteria Specifications + Pessimistic Locks"]
        Entities["JPA / Hibernate ORM Entities"]

        Filters --> Controllers
        Controllers --> Services
        Services --> Mappers
        Services --> Audit
        Services --> Repos
        Audit --> Repos
        Repos --> Entities
    end

    subgraph Database["Relational Database"]
        PG[("PostgreSQL 16\nFlyway Migrations V1, V2, V3\n(or H2 In-Memory in 'local' profile)")]
    end

    AxiosClient -- "REST JSON (/api/v1/*)\nCookie: JSESSIONID, XSRF-TOKEN" --> Filters
    Entities -- "JDBC / HikariCP" --> PG
```

---

## 2. Frontend and Backend Communication

### Same-Origin Development Proxy & Strict CORS
- **Development Proxy (`frontend/vite.config.ts`):** Vite proxies all `/api` requests from `http://localhost:5173` to `http://localhost:8080` (`changeOrigin: false`). Because the browser communicates with a single origin (`localhost:5173`), `SameSite=Lax` cookies (`JSESSIONID` and `XSRF-TOKEN`) work seamlessly without insecure cross-site cookie flags.
- **Explicit CORS Policy (`SecurityConfig.java`):** For deployments where the SPA and API run on separate origins, `CorsConfigurationSource` restricts `/api/**` strictly to the configured `FRONTEND_ORIGIN` (`http://localhost:5173` by default), permitting credentials (`allowCredentials = true`), standard HTTP verbs (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS`), and headers (`Content-Type`, `Accept`, `X-XSRF-TOKEN`, `X-Correlation-Id`).

### Axios Request/Response Pipeline (`frontend/src/api/client.ts`)
1. **Base Configuration:** Requests target `baseURL: '/api/v1'` with `withCredentials: true`.
2. **CSRF Handshake:** Before `POST /api/v1/auth/login`, `authApi.login` calls `GET /api/v1/auth/csrf`. Spring Security's `CsrfCookieFilter` forces generation of the `XSRF-TOKEN` cookie (`HttpOnly=false`), which Axios automatically mirrors into the `X-XSRF-TOKEN` request header on all mutating calls.
3. **Session Expiration Interceptor:** An Axios response interceptor watches for `HTTP 401` responses (excluding `/auth/login` and `/auth/me`) and invokes `AuthContext`'s unauthorized handler to clear client state and redirect to `/login`.
4. **Structured Error Normalization:** `toApiError(err)` parses backend `ApiError` JSON payloads (`status`, `message`, `fieldErrors`, `correlationId`) so forms and banners render field-level and correlation-traced errors consistently.

---

## 3. Backend Layered Architecture

The backend strictly separates HTTP transport, domain rules, data querying, and persistence across five packages:

### 3.1 Controller Layer (`com.procurement.controller`)
- **Classes:** `AuthController`, `UserController`, `OrganizationController`, `RequisitionController`, `ApprovalController`, `ProcurementController`, `SupplierPortalController`, `DashboardController`, and `PageUtil`.
- **Responsibilities:**
  - Define versioned REST routes under `/api/v1`.
  - Validate request bodies and query parameters via Jakarta Bean Validation (`@Valid`, `@NotBlank`, `@DecimalMin`, `@Size`, `@Email`).
  - Enforce role-level access via `@PreAuthorize("hasRole(...)")` or `@PreAuthorize("hasAnyRole(...)")`.
  - Sanitize pagination (`page`, `size` capped at `100`) and whitelist sortable fields through `PageUtil.of(...)` to prevent sort-column injection.
  - Extract the authenticated `AppUserPrincipal` via `SecurityUtils.currentPrincipal()` and delegate all logic to services.

### 3.2 DTO & Mapper Layer (`com.procurement.dto`, `com.procurement.mapper`)
- **DTOs:** Immutable Java `record` classes grouped by domain in `CommonDtos`, `UserDtos`, `OrgDtos`, `ProcurementDtos`, and `SupplierPortalDtos`.
- **Mappers:** `UserMapper` and `ProcurementMapper` perform deterministic entity-to-DTO projections inside active read/write transactions.
- **Benefits:** JPA entities are **never** serialized directly to JSON, eliminating lazy-loading `LazyInitializationException` errors (`spring.jpa.open-in-view` is explicitly set to `false`), mass-assignment vulnerabilities, and accidental exposure of `passwordHash` fields.

### 3.3 Service & Audit Layer (`com.procurement.service`, `com.procurement.service.impl`, `com.procurement.audit`)
- **Interfaces & Implementations:**
  - `UserService` / `UserServiceImpl` — User provisioning, role assignment, supplier-company linking, activation/deactivation, and password updates.
  - `OrganizationService` / `OrganizationServiceImpl` — Departments, role catalogue metadata, active approval policy configuration, and audit log querying.
  - `RequisitionService` / `RequisitionServiceImpl` — Draft creation, editing, dynamic threshold evaluation on submit, cancellation, and record-level read authorization.
  - `ApprovalService` / `ApprovalServiceImpl` — Stage-1 (`MANAGER`) and Stage-2 (`FINANCE`) review queues, anti-self-approval checks, and decision recording.
  - `SupplierService` / `SupplierServiceImpl` — Internal vendor directory CRUD.
  - `PurchaseOrderService` / `PurchaseOrderServiceImpl` — PO creation from `APPROVED` requisitions, 1-PO-per-requisition enforcement, status transitions, and history recording.
  - `SupplierPortalService` / `SupplierPortalServiceImpl` — Company-scoped vendor dashboard, PO filtering, acknowledgement, decline, dispatch, delivery updates, history, and company contact updates.
  - `DashboardService` / `DashboardServiceImpl` — Aggregated KPI counts, status distributions, finance amount bands, and department spend charts.
- **Independent Audit Transactions (`AuditService`):** Uses a `TransactionTemplate` configured with `PROPAGATION_REQUIRES_NEW` so security denials (`LOGIN_FAILURE`, `APPROVAL_DENIED`, `SUPPLIER_ACCESS_DENIED`, `PURCHASE_ORDER_DENIED`) persist even when the outer business transaction throws an exception and rolls back.

### 3.4 Repository & Specification Layer (`com.procurement.repository`, `com.procurement.specification`)
- **Repositories:** 10 interfaces extending `JpaRepository` (and `JpaSpecificationExecutor` where dynamic filtering is needed): `UserRepository`, `RoleRepository`, `DepartmentRepository`, `ApprovalPolicyRepository`, `RequisitionRepository`, `ApprovalRecordRepository`, `SupplierRepository`, `PurchaseOrderRepository`, `PurchaseOrderHistoryRepository`, and `AuditLogRepository`.
- **Dynamic Specifications:** `UserSpecifications`, `RequisitionSpecifications`, and `AuditSpecifications` build type-safe JPA Criteria predicates with escaped SQL `LIKE` wildcards (`\`, `%`, `_`).
- **Concurrency & Sequences:** `RequisitionRepository.findByIdForUpdate` acquires a `PESSIMISTIC_WRITE` row lock during requisition submission, approval decisions, and PO creation. Database sequences (`requisition_ref_seq` and `po_number_seq`) generate collision-free human-readable identifiers (`REQ-1000+`, `PO-5000+`).

### 3.5 Entity, JPA / Hibernate & PostgreSQL Layer (`com.procurement.entity`)
- **Entities:** `AppUser`, `Role`, `Department`, `ApprovalPolicy`, `Requisition`, `RequisitionItem`, `ApprovalRecord`, `Supplier`, `PurchaseOrder`, `PurchaseOrderItem`, `PurchaseOrderHistory`, and `AuditLog`.
- **Hibernate & PostgreSQL Configuration (`application.yml`):**
  - `spring.jpa.open-in-view: false` forces all associations to be resolved cleanly within the `@Transactional` service boundary.
  - `spring.jpa.hibernate.ddl-auto: validate` ensures Hibernate strictly validates entity mappings against the Flyway-managed PostgreSQL schema rather than mutating production tables automatically.
  - `spring.jpa.properties.hibernate.jdbc.time_zone: UTC` normalizes all `Instant` (`TIMESTAMPTZ`) columns to UTC.
  - Monetary fields use `BigDecimal` mapped to `NUMERIC(15,2)` (and quantities to `NUMERIC(12,2)`) to avoid floating-point rounding errors.

---

## 4. Frontend Architecture

- **Routing & Guards (`src/App.tsx`, `src/routes/guards.tsx`):** Declarative React Router tree partitioned by role (`/requester/*`, `/approver/*`, `/procurement/*`, `/finance/*`, `/admin/*`, `/supplier/*`), wrapped in `ProtectedRoute` and `RoleGuard`.
- **Layout & Multi-Role Navigation (`src/layouts/AppLayout.tsx`, `src/utils/roles.ts`, `src/components/BranchedMenu.tsx`):** Persistent sidebar with animated SVG branch navigation, automatic breadcrumbs, profile menu, and a workspace switcher when an account holds multiple roles.
- **Reusable Component System (`src/components/ui.tsx`, `src/components/widgets.tsx`):** Shared `PageHeader`, `Card`, `StatCard`, `DataTable`, `Pagination`, accessible focus-trapped `Modal`, `FormField`, `StatusBadge`, `Alert`, `EmptyState`, `BarCard`, `PieCard`, and `RequisitionTable`.
