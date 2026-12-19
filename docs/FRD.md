# Functional Requirements Document (FRD)
## Apex Claims Management Platform (MVP)

---

## 1. Document Control

| Field | Details |
| :--- | :--- |
| **Project Name** | Apex Claims Management Platform |
| **Document Type** | Functional Requirements Document (FRD) |
| **Version** | 1.0 (MVP Baseline) |
| **Author** | Dany Paul Varghese (QA Automation & Business Analysis) |
| **Parent Document** | `docs/BRD.md` (v1.0) |
| **Currency Standard** | USD (US Dollar, $) |

---

## 2. Technical Architecture (MVP)

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React + TypeScript (Vite) | 4-screen web UI with semantic `data-testid` hooks |
| **Backend API** | Node.js + Express + TypeScript | RESTful API enforcing `BR-01` through `BR-07` |
| **Database** | PostgreSQL 19 | Relational storage using `NUMERIC(12,2)` for currency |
| **Authentication** | JWT (Bearer Token) + bcrypt | Stateless role-based authentication & password hashing |

---

## 3. PostgreSQL Database Schema (4 Tables)

All timestamps are stored in UTC (`TIMESTAMP WITH TIME ZONE`). All currency columns use `NUMERIC(12,2)` to guarantee exact decimal precision.

### 3.1 `users`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | `PRIMARY KEY` | Auto-incrementing user ID |
| `full_name` | `VARCHAR(100)` | `NOT NULL` | Display name |
| `email` | `VARCHAR(150)` | `UNIQUE NOT NULL` | Login identifier |
| `password_hash` | `TEXT` | `NOT NULL` | bcrypt hashed password |
| `role` | `VARCHAR(20)` | `NOT NULL CHECK (role IN ('POLICYHOLDER', 'ADJUSTER'))` | Role for RBAC (`BR-06`) |
| `created_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` | Record creation time |

### 3.2 `policies`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | `PRIMARY KEY` | Auto-incrementing policy ID |
| `policy_number` | `VARCHAR(30)` | `UNIQUE NOT NULL` | e.g., `POL-2026-001` |
| `user_id` | `INTEGER` | `REFERENCES users(id) NOT NULL` | Policyholder owner |
| `policy_type` | `VARCHAR(50)` | `NOT NULL` | e.g., `AUTO`, `HEALTH`, `PROPERTY` |
| `status` | `VARCHAR(20)` | `NOT NULL CHECK (status IN ('ACTIVE', 'EXPIRED', 'CANCELLED'))` | Checked by `BR-01` |
| `start_date` | `DATE` | `NOT NULL` | Coverage start (inclusive) |
| `end_date` | `DATE` | `NOT NULL` | Coverage end (inclusive) |
| `coverage_limit` | `NUMERIC(12,2)` | `NOT NULL CHECK (coverage_limit > 0)` | Max payout cap in USD |
| `deductible` | `NUMERIC(12,2)` | `NOT NULL CHECK (deductible >= 0)` | Out-of-pocket excess in USD |

### 3.3 `claims`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | `PRIMARY KEY` | Auto-incrementing claim ID |
| `claim_number` | `VARCHAR(30)` | `UNIQUE NOT NULL` | e.g., `CLM-2026-0001` |
| `policy_id` | `INTEGER` | `REFERENCES policies(id) NOT NULL` | Linked policy |
| `policyholder_id` | `INTEGER` | `REFERENCES users(id) NOT NULL` | Owner user ID |
| `incident_date` | `DATE` | `NOT NULL` | Validated by `BR-01` |
| `claimed_amount` | `NUMERIC(12,2)` | `NOT NULL CHECK (claimed_amount > 0)` | Validated by `BR-02` |
| `approved_payout` | `NUMERIC(12,2)` | `NOT NULL DEFAULT 0.00` | Computed via `BR-03` on approval |
| `status` | `VARCHAR(20)` | `NOT NULL DEFAULT 'SUBMITTED'` | `SUBMITTED`, `UNDER_REVIEW`, `APPROVED`, `REJECTED`, `CLOSED` |
| `description` | `TEXT` | `NOT NULL` | Incident summary |
| `rejection_reason` | `TEXT` | `NULL` | Mandatory if `REJECTED` (`BR-05`) |
| `created_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` | Submission timestamp |
| `updated_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` | Last modification timestamp |

### 3.4 `claim_audit_logs`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | `PRIMARY KEY` | Auto-incrementing log ID |
| `claim_id` | `INTEGER` | `REFERENCES claims(id) NOT NULL` | Linked claim |
| `changed_by` | `INTEGER` | `REFERENCES users(id) NOT NULL` | User who triggered the event |
| `old_status` | `VARCHAR(20)` | `NULL` | `NULL` on initial submission |
| `new_status` | `VARCHAR(20)` | `NOT NULL` | Resulting claim status |
| `notes` | `TEXT` | `NULL` | Stores rejection reason or transition note |
| `created_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` | Immutable UTC timestamp (`BR-07`) |

---

## 4. REST API Contract (7 Endpoints)

All protected endpoints require the HTTP header: `Authorization: Bearer <jwt_token>`.
All validation errors return a consistent JSON structure: `{ "error": "<clear_human_readable_message>", "code": "<ERROR_CODE>" }`.

| # | Method & Endpoint | Allowed Roles | Purpose | Success Code | Key Error Codes |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **1** | `POST /api/auth/login` | Public | Authenticate user & return JWT + user profile | `200 OK` | `400` missing fields, `401` invalid credentials |
| **2** | `GET /api/policies` | Policyholder | Return all policies belonging to logged-in Policyholder | `200 OK` | `401` unauthenticated, `403` wrong role |
| **3** | `POST /api/claims` | Policyholder | Submit new FNOL claim (`BR-01`, `BR-02`, `BR-07`) | `201 Created` | `400` invalid amount/date/inactive policy, `403` policy belongs to another user |
| **4** | `GET /api/claims` | Policyholder, Adjuster | Policyholder: own claims only. Adjuster: all claims (optional `?status=` filter) | `200 OK` | `401` unauthenticated |
| **5** | `GET /api/claims/:id` | Policyholder, Adjuster | Get single claim details + linked policy & calculated payout preview | `200 OK` | `401` unauthenticated, `403` not owner, `404` claim not found |
| **6** | `PATCH /api/claims/:id/status` | Adjuster | Transition claim state (`BR-03`, `BR-04`, `BR-05`, `BR-07`) | `200 OK` | `400` missing/short rejection reason, `403` Policyholder blocked, `404` not found, `409` invalid state transition |
| **7** | `GET /api/claims/:id/audit-logs` | Policyholder, Adjuster | Return chronological audit trail for a claim (`BR-07`) | `200 OK` | `401` unauthenticated, `403` not owner, `404` claim not found |

### 4.1 Key Request / Response Payloads

**`POST /api/claims` (Request Body):**
```json
{
  "policy_id": 1,
  "incident_date": "2026-06-15",
  "claimed_amount": 8000.00,
  "description": "Rear bumper collision at intersection."
}
```

**`PATCH /api/claims/:id/status` (Request Body — Approve):**
```json
{
  "status": "APPROVED"
}
```
*Backend behavior:* Validates `current_status === 'UNDER_REVIEW'`, computes `approved_payout = max(0, min(claimed_amount, coverage_limit) - deductible)`, updates `claims`, and inserts a row into `claim_audit_logs`.

**`PATCH /api/claims/:id/status` (Request Body — Reject):**
```json
{
  "status": "REJECTED",
  "rejection_reason": "Incident damage falls under excluded racing clause."
}
```
*Backend behavior:* Validates `rejection_reason.trim().length >= 10`, sets `approved_payout = 0.00`, updates `claims`, and inserts a row into `claim_audit_logs`.

---

## 5. UI Screens & Automation Hooks (`data-testid`)

To support clean, resilient Playwright automation, every interactive control must implement the following `data-testid` attributes:

### 5.1 Login Screen (`/login`)
* Inputs: `login-email`, `login-password`
* Action: `login-submit`
* Feedback: `login-error`

### 5.2 Policyholder Dashboard (`/dashboard`)
* Navigation: `nav-new-claim`, `nav-logout`
* Policy List: `policy-card-<policy_number>` (displays status badge, dates, limit, deductible in USD)
* Claims Table: `claims-table`, `claim-row-<claim_number>`, `claim-status-<claim_number>`, `claim-payout-<claim_number>`

### 5.3 FNOL Claim Submission Form (`/claims/new`)
* Inputs: `claim-policy-select`, `claim-incident-date`, `claim-amount`, `claim-description`
* Action: `claim-submit-btn`
* Feedback: `claim-form-error`, `claim-form-success`

### 5.4 Adjuster Workbench (`/workbench`)
* Filter: `workbench-status-filter`
* Claims Queue: `workbench-table`, `workbench-row-<claim_number>`
* Action Buttons (rendered conditionally per `BR-04` state machine):
  * `action-start-review` (`SUBMITTED` → `UNDER_REVIEW`)
  * `action-approve` (`UNDER_REVIEW` → `APPROVED`)
  * `action-reject` (`UNDER_REVIEW` → `REJECTED`)
  * `reject-reason-input` & `confirm-reject-btn` (modal/inline input for `BR-05`)
  * `action-close` (`APPROVED` or `REJECTED` → `CLOSED`)
* Audit Drawer/Section: `audit-log-list`, `audit-log-entry`

---

## 6. Pre-Seeded Test Data (For Immediate QA Execution)

The database seed script must populate the following deterministic records (all passwords: `Password123!`):

### 6.1 Users
| Email | Role | Purpose |
| :--- | :--- | :--- |
| `alice@example.com` | `POLICYHOLDER` | Primary test policyholder (owns Active, Expired, and Cancelled policies) |
| `bob@example.com` | `POLICYHOLDER` | Secondary policyholder for `BR-06` cross-user isolation testing |
| `adjuster@apexclaims.com` | `ADJUSTER` | Claims adjuster for Workbench & state-transition testing |

### 6.2 Policies
| Policy Number | Owner | Status | Effective Dates | Coverage Limit | Deductible |
| :--- | :--- | :--- | :--- | :---: | :---: |
| `POL-2026-001` | Alice | `ACTIVE` | `2026-01-01` to `2026-12-31` | **$10,000.00** | **$1,000.00** |
| `POL-2024-002` | Alice | `EXPIRED` | `2024-01-01` to `2024-12-31` | **$10,000.00** | **$1,000.00** |
| `POL-2026-003` | Alice | `CANCELLED` | `2026-01-01` to `2026-12-31` | **$10,000.00** | **$1,000.00** |
| `POL-2026-004` | Bob | `ACTIVE` | `2026-01-01` to `2026-12-31` | **$5,000.00** | **$500.00** |

---

## 7. Requirements Traceability Matrix (BRD → FRD)

| BRD ID | Rule Summary | Enforced In API | Verified In DB | Automated In |
| :--- | :--- | :--- | :--- | :--- |
| **BR-01** | Active policy & date window | `POST /api/claims` (`400`) | `policies`, `claims` | Postman + Playwright |
| **BR-02** | Claimed amount > $0.00 | `POST /api/claims` (`400`) | `claims.claimed_amount` | Postman + Playwright |
| **BR-03** | Payout formula | `PATCH /api/claims/:id/status` | `claims.approved_payout` | Postman + SQL + Playwright |
| **BR-04** | State machine transitions | `PATCH /api/claims/:id/status` (`409`) | `claims.status` | Postman + Playwright |
| **BR-05** | Mandatory rejection reason | `PATCH /api/claims/:id/status` (`400`) | `claims.rejection_reason` | Postman + Playwright |
| **BR-06** | RBAC & user isolation | All protected endpoints (`401`/`403`) | `policyholder_id` checks | Postman (Security Suite) |
| **BR-07** | Immutable audit trail | `POST /api/claims`, `PATCH .../status`, `GET .../audit-logs` | `claim_audit_logs` | SQL + Playwright |