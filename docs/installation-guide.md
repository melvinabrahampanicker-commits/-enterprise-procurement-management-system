# Installation & Setup Guide

This guide covers everything needed to install, configure, and run the **Enterprise Procurement Management System (ProcureHub)** locally in either **Zero-Setup Local Mode (H2)** or **PostgreSQL 16 + Flyway Mode**.

---

## 1. Prerequisites

Ensure the following tools are installed on your workstation:

| Tool | Minimum Version | Verification Command |
| :--- | :--- | :--- |
| **Java JDK (LTS)** | Java 21 | `java -version` |
| **Apache Maven** | Maven 3.9+ | `mvn -v` |
| **Node.js & npm** | Node.js 18+ | `node -v` and `npm -v` |
| **Docker & Docker Compose** | Docker Desktop *(optional — required only for PostgreSQL 16 mode)* | `docker compose version` |

---

## 2. Clone & Environment File Setup

1. Clone the repository and navigate to the project root:
   ```bash
   git clone <YOUR_GITHUB_REPOSITORY_URL>
   cd "infosys 2.0"
   ```

2. Create a `.env` file from `.env.example` (`.env` is git-ignored so local secrets are never committed):
   ```bash
   # Linux / macOS
   cp .env.example .env

   # Windows PowerShell
   Copy-Item .env.example .env
   ```

---

## 3. Environment Variables Reference

All runtime environment variables supported by `docker-compose.yml` and `backend/src/main/resources/application.yml`:

| Variable | Default (`application.yml` / `docker-compose.yml`) | Purpose |
| :--- | :--- | :--- |
| `SPRING_PROFILES_ACTIVE` | `local` | `local` runs against in-memory H2 (`application-local.yml`). Set to `postgres` (or any non-`local` value) to run against PostgreSQL + Flyway. |
| `DB_NAME` | `procurement` | PostgreSQL database name created by `docker-compose.yml`. |
| `DB_USER` | `procurement` | PostgreSQL database username. |
| `DB_PASSWORD` | *(Required for Docker)* | PostgreSQL user password (`docker-compose.yml` fails fast if unset). |
| `DB_PORT` | `5432` | Host port mapped to container port `5432`. |
| `DB_URL` | `jdbc:postgresql://localhost:5432/procurement` | JDBC connection URL consumed by Spring Data / HikariCP. |
| `FRONTEND_ORIGIN` | `http://localhost:5173` | Exact allowed CORS origin for `/api/**` requests. |
| `COOKIE_SECURE` | `false` | Set to `true` when serving over HTTPS so `JSESSIONID` and `XSRF-TOKEN` include the `Secure` attribute. |
| `BOOTSTRAP_ADMIN_EMAIL` | *(Empty — falls back to `dev-admin@procurement.local`)* | Email of the initial `ADMIN` created on startup if no `ADMIN` account exists. |
| `BOOTSTRAP_ADMIN_NAME` | `System Administrator` | Full name of the initial bootstrap administrator. |
| `BOOTSTRAP_ADMIN_PASSWORD` | *(Empty)* | Initial administrator password (must be **12–72 characters**). |
| `DEV_SEED_ENABLED` | `false` (`true` in `local` profile) | Seeds demo departments, suppliers, and one demo user for each of the 6 roles on startup. |
| `DEV_SEED_PASSWORD` | *(Empty)* | Password assigned to seeded demo accounts when `DEV_SEED_ENABLED=true`. |
| `VITE_BACKEND_URL` | `http://localhost:8080` | Optional Vite dev-server `/api` proxy target (`frontend/vite.config.ts`). |

---

## 4. Backend Installation

From the project root, compile the backend and download Maven dependencies:

```bash
cd backend
mvn clean compile
```

---

## 5. Frontend Installation

In a separate terminal, install the frontend dependencies:

```bash
cd frontend
npm install
```

---

## 6. Running the Application

### Option A: Zero-Setup Local Mode (Recommended for Quick Evaluation)

By default (`SPRING_PROFILES_ACTIVE=local`), the backend boots with an **in-memory H2 database** in PostgreSQL compatibility mode and automatically seeds departments, enterprise suppliers (`Dell Technologies`, `Office Depot`, `Amazon Business`), the `$10,000` finance policy threshold, and demo accounts for all **6 roles**.

1. **Start the Spring Boot Backend (`http://localhost:8080`):**
   ```bash
   cd backend
   mvn spring-boot:run
   ```

2. **Start the Vite Frontend Dev Server (`http://localhost:5173`):**
   ```bash
   cd frontend
   npm run dev
   ```
   *(On Windows PowerShell where script execution policies restrict `npm.ps1`, run `npm.cmd run dev`.)*

3. **Open the Application:**
   - **Web App:** `http://localhost:5173/login` (includes a **Quick 1-Click Sign-In** role selector for local demo testing)
   - **Swagger UI:** `http://localhost:8080/swagger-ui.html`
   - **Health Endpoint:** `http://localhost:8080/actuator/health`

---

### Option B: Full PostgreSQL 16 + Flyway Mode

1. Edit `.env` in the repository root and set strong values for `DB_PASSWORD` and `BOOTSTRAP_ADMIN_PASSWORD` (at least 12 characters).

2. Start PostgreSQL 16 using Docker Compose:
   ```bash
   docker compose up -d
   ```
   Verify the container is healthy:
   ```bash
   docker ps
   ```

3. Start the Spring Boot backend with PostgreSQL environment variables exported (Flyway automatically executes `V1__identity_and_audit.sql`, `V2__procurement_schema.sql`, and `V3__supplier_portal_module.sql`):

   **Windows PowerShell:**
   ```powershell
   $env:SPRING_PROFILES_ACTIVE="postgres"
   $env:DB_URL="jdbc:postgresql://localhost:5432/procurement"
   $env:DB_USER="procurement"
   $env:DB_PASSWORD="<YOUR_DB_PASSWORD>"
   $env:BOOTSTRAP_ADMIN_EMAIL="admin@example.com"
   $env:BOOTSTRAP_ADMIN_PASSWORD="<YOUR_MIN_12_CHAR_ADMIN_PASSWORD>"

   mvn -f backend/pom.xml spring-boot:run
   ```

   **Linux / macOS (bash / zsh):**
   ```bash
   set -a && source .env && set +a
   SPRING_PROFILES_ACTIVE=postgres mvn -f backend/pom.xml spring-boot:run
   ```

4. Start the frontend in another terminal:
   ```bash
   cd frontend
   npm run dev
   ```

---

## 7. Building for Production

- **Backend Executable JAR:**
  ```bash
  cd backend
  mvn clean package -DskipTests
  java -jar target/procurement-backend-0.1.0.jar
  ```
- **Frontend Production Bundle (`frontend/dist/`):**
  ```bash
  cd frontend
  npm run build
  ```
