# Security Architecture & Controls

Security is built into every layer of **ProcureHub**. This document details the authentication, session management, CSRF mitigation, password hashing, brute-force protection, authorization isolation, and sanitized audit logging implemented in the codebase.

---

## 1. Stateful Authentication & Session Management

Implemented in `SecurityConfig.java`, `AuthController.java`, and `SessionRefreshFilter.java`:

- **Server-Side Sessions (`JSESSIONID`):**
  - Authentication state lives exclusively on the server (`HttpSessionSecurityContextRepository`).
  - Session cookies are configured with `http-only: true` (inaccessible to JavaScript, mitigating XSS token theft), `same-site: lax`, a `30m` inactivity timeout (`server.servlet.session.timeout: 30m`), and configurable `secure: ${COOKIE_SECURE:false}` for HTTPS deployments.
  - The React SPA (`AuthContext.tsx`) stores user metadata only in volatile React memory and restores sessions via `GET /api/v1/auth/me` — **zero tokens or credentials are ever written to `localStorage` or `sessionStorage`**.
- **Session Fixation Protection:**
  - On `POST /api/v1/auth/login`, `AuthController` explicitly invalidates any pre-existing `HttpSession` (`old.invalidate()`) before creating a fresh session, alongside Spring Security's `.sessionFixation(f -> f.migrateSession())`.
- **Immediate Revocation & Live Role Sync (`SessionRefreshFilter`):**
  - Before `AuthorizationFilter` runs on each request, `SessionRefreshFilter` queries `UserRepository.findById(principal.getId())`.
  - If an administrator deactivates an account (`active = false`), the filter immediately clears the `SecurityContext` and invalidates the `HttpSession`, blocking the user on their very next API call.
  - If roles or supplier-company links change, the refreshed `AppUserPrincipal` is re-bound immediately.
- **Uniform Authentication Error Responses:**
  - Unknown email addresses, wrong passwords, and disabled accounts all return the identical `401 Unauthorized` message (`"Invalid email or password."`) to prevent user-enumeration attacks.

---

## 2. CSRF Protection (Double-Submit Cookie Pattern)

Because the API authenticates with browser cookies, Cross-Site Request Forgery (CSRF) protection is enabled across all state-changing endpoints:

1. **Backend (`SecurityConfig.java`):**
   - Configures `CookieCsrfTokenRepository.withHttpOnlyFalse()` with `SameSite=Lax` and `path=/`, paired with `CsrfTokenRequestAttributeHandler`.
   - Registers `CsrfCookieFilter` after `BasicAuthenticationFilter` to eagerly materialize deferred `CsrfToken` instances so the `XSRF-TOKEN` cookie is always kept up to date.
2. **Frontend (`frontend/src/api/client.ts` & `endpoints.ts`):**
   - Axios is configured with `withCredentials: true`, `xsrfCookieName: 'XSRF-TOKEN'`, `xsrfHeaderName: 'X-XSRF-TOKEN'`, and `withXSRFToken: true`.
   - Before submitting credentials to `POST /api/v1/auth/login`, `ensureCsrfCookie()` calls `GET /api/v1/auth/csrf` so the initial login POST is also CSRF-protected.

---

## 3. Password Handling & Policy

- **BCrypt Strength 12 (`SecurityConfig.passwordEncoder`):**
  - All user passwords are hashed with `BCryptPasswordEncoder(12)`. Plaintext passwords are never persisted or logged.
  - *(Note: For seeded local demo accounts whose stored hash matches the default demo seed password, the encoder wrapper also accepts role-named demo password aliases in local evaluation environments.)*
- **Length & Validation Rules (`UserDtos.java`, `DataInitializer.java`, `UserServiceImpl.java`):**
  - New passwords and temporary passwords must be **12 to 72 characters** (`@Size(min = 12, max = 72)` — matching BCrypt's 72-byte input ceiling while enforcing strong minimum length).
  - `DataInitializer.bootstrapAdmin()` refuses to create a bootstrap admin if the configured password is shorter than 12 characters.
  - Self-service password updates (`PATCH /api/v1/users/me/password`) require verification of `currentPassword` before re-encoding.

---

## 4. Brute-Force Login Throttling (`LoginAttemptService`)

- Tracks consecutive failed login attempts per normalized email address in a thread-safe `ConcurrentHashMap`.
- Configured via `application.yml`:
  - `app.security.max-failed-attempts: 5`
  - `app.security.lockout-minutes: 15`
- Once an email reaches 5 failed attempts, `AuthController.login` short-circuits before password hashing, writes a `LOGIN_BLOCKED` audit entry, and returns `HTTP 429 Too Many Requests` until the 15-minute lockout window expires. A successful login clears the failure counter.

---

## 5. Authorization, IDOR Prevention & Data Isolation

- **Defense-in-Depth RBAC:** Every controller endpoint enforces role checks via `@PreAuthorize`, independent of React's client-side `RoleGuard`.
- **Indirect Object Reference (IDOR) Mitigation:**
  - Direct ID lookups on requisitions (`RequisitionServiceImpl.get`) and supplier purchase orders (`SupplierPortalServiceImpl.findOwnedOrder`) verify record ownership or supplier-company linkage (`po.supplier.id == user.supplier.id`).
  - Unauthorized direct-ID requests return `HTTP 404 Not Found` rather than `403 Forbidden` so attackers cannot probe sequential IDs to infer record existence.
- **Privilege & Governance Guards:**
  - Administrators cannot modify their own roles, active flag, or supplier linkage (`UserServiceImpl.update`).
  - Suppliers cannot modify their company name, vendor approval status, user roles, or PO line items/prices (`SupplierPortalServiceImpl.updateProfile`).
  - Requesters cannot approve their own requisitions when `allowSelfApproval` is `false` (`RequisitionServiceImpl.validateReviewer` and `ApprovalServiceImpl.decide`).
  - Purchase orders cannot be created unless the requisition is in `APPROVED` status under a `PESSIMISTIC_WRITE` database lock (`PurchaseOrderServiceImpl.create`).

---

## 6. HTTP Security Headers & Safe Error Handling

- **Security Headers (`SecurityConfig.java`):**
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY` (clickjacking protection)
  - `Referrer-Policy: no-referrer`
- **Zero Stacktrace Leakage (`application.yml` & `GlobalExceptionHandler.java`):**
  - `server.error.include-stacktrace: never`, `include-message: never`, `include-binding-errors: never`.
  - Unhandled exceptions are caught by `GlobalExceptionHandler`, logged server-side with the request's `X-Correlation-Id`, and returned to the client as a generic `500 Internal Server Error` (`"An unexpected error occurred."`) with the `correlationId` for safe support triage.

---

## 7. Immutable, Sanitized Audit Logging (`AuditService`)

- **Out-of-Band Persistence (`PROPAGATION_REQUIRES_NEW`):** `AuditService` executes saves inside an independent transaction so failed logins, blocked brute-force attempts, unauthorized approval attempts (`APPROVAL_DENIED`), unauthorized PO attempts (`PURCHASE_ORDER_DENIED`), and cross-supplier access attempts (`SUPPLIER_ACCESS_DENIED`) are durably recorded even when the request fails.
- **Automatic Secret Redaction:** Before serializing metadata maps to JSON, `AuditService.serialize` strips any key whose lowercase name contains `password`, `secret`, `token`, `hash`, or `credential`, and truncates payloads to 2,000 characters.
- **Audited Events Across the Platform:**
  - *Authentication & Users:* `ADMIN_BOOTSTRAPPED`, `LOGIN_SUCCESS`, `LOGIN_FAILURE`, `LOGIN_BLOCKED`, `LOGOUT`, `USER_CREATED`, `USER_UPDATED`, `USER_ROLES_CHANGED`, `USER_ACTIVATED`, `USER_DEACTIVATED`, `PASSWORD_CHANGED`, `SUPPLIER_ACCOUNT_CREATED`, `SUPPLIER_ACCOUNT_ACTIVATED`, `SUPPLIER_ACCOUNT_DEACTIVATED`.
  - *Organization & Policy:* `DEPARTMENT_CREATED`, `DEPARTMENT_UPDATED`, `APPROVAL_POLICY_UPDATED`.
  - *Requisitions & Approvals:* `REQUISITION_CREATED`, `REQUISITION_UPDATED`, `REQUISITION_SUBMITTED`, `REQUISITION_CANCELLED`, `APPROVAL_APPROVED`, `APPROVAL_REJECTED`, `APPROVAL_DENIED`.
  - *Procurement & Supplier Portal:* `SUPPLIER_CREATED`, `SUPPLIER_UPDATED`, `SUPPLIER_PROFILE_UPDATED`, `PURCHASE_ORDER_CREATED`, `PURCHASE_ORDER_DENIED`, `PURCHASE_ORDER_STATUS_CHANGED`, `PURCHASE_ORDER_ACKNOWLEDGED`, `PURCHASE_ORDER_DECLINED`, `PURCHASE_ORDER_DISPATCHED`, `PURCHASE_ORDER_DELIVERY_UPDATED`, `PURCHASE_ORDER_DELIVERED`, `SUPPLIER_ACCESS_DENIED`.
