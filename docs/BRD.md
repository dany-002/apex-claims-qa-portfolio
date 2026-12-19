# Business Requirements Document (BRD)
## Apex Claims Management Platform (MVP)

---

## 1. Document Control

| Field | Details |
| :--- | :--- |
| **Project Name** | Apex Claims Management Platform |
| **Document Type** | Business Requirements Document (BRD) |
| **Version** | 1.0 (MVP Baseline) |
| **Author** | Dany Paul Varghese (QA Automation & Business Analysis) |
| **Status** | Approved for Functional Specification (FRD) & Development |
| **Currency Standard** | USD (US Dollar, $) |

---

## 2. Executive Summary & Business Objectives

### 2.1 Background
Insurance carriers face high operational costs and leakage when First Notice of Loss (FNOL) intake, policy coverage verification, and payout calculations are handled manually or across disconnected systems. Errors in deductible subtraction, coverage cap enforcement, or unauthorized status changes lead directly to financial loss and compliance audit failures.

### 2.2 Business Objectives
1. **Standardize FNOL Intake:** Enable Policyholders to submit structured claims online against verified active policies.
2. **Eliminate Payout Calculation Errors:** Automate claim settlement math using strict policy limit and deductible rules.
3. **Enforce Claims Governance:** Restrict claim progression to valid lifecycle states with role-based permissions.
4. **Guarantee Auditability:** Maintain an immutable, timestamped audit trail for every claim status change to satisfy regulatory compliance.

---

## 3. Project Scope

### 3.1 In-Scope (MVP — Release 1.0)
* Role-based authentication for **Policyholders** and **Claims Adjusters**.
* Policyholder Dashboard displaying assigned policies (status, effective dates, limits, deductibles) and submitted claims.
* FNOL Claim Submission Form with automated policy coverage and date validation.
* Adjuster Workbench displaying the global claims queue with review, approval, rejection, and closure actions.
* Automated payout calculation engine (`max(0, min(Claimed, Limit) - Deductible)`).
* Strict claim lifecycle state machine and immutable status audit logging.
* Persistent relational storage in PostgreSQL with RESTful API layer.

### 3.2 Out-of-Scope (Deferred to Phase 2)
* Payment gateway integration and actual bank disbursements.
* Document/photo upload (e.g., police reports, medical bills) and OCR extraction.
* Multi-currency conversion (MVP operates strictly in USD).
* Policy underwriting, renewals, endorsements, and Admin user management UI.
* Email/SMS push notifications and third-party fraud-scoring engines.

---

## 4. User Roles & Permissions Matrix

| Capability | Policyholder | Claims Adjuster |
| :--- | :---: | :---: |
| Log in / Log out | Yes | Yes |
| View **own** policies and claims | Yes | N/A |
| View **all** policyholders' claims (Workbench) | No | Yes |
| Submit a new FNOL claim | Yes (own policies only) | No |
| Move claim to `UNDER_REVIEW` | No | Yes |
| `APPROVE` or `REJECT` a claim | No | Yes |
| `CLOSE` a finalized claim | No | Yes |
| View claim audit trail | Read-only (own claims) | Read-only (all claims) |

---

## 5. End-to-End Business Process Flow

```text
[Policyholder]                     [System Validation]                      [Claims Adjuster]
      |                                     |                                       |
      |-- 1. Submits FNOL Claim ----------->|                                       |
      |                                     |-- Checks Policy ACTIVE & Dates        |
      |                                     |-- Calculates Potential Payout         |
      |                                     |-- Saves Claim as SUBMITTED ---------->|
      |                                     |                                       |
      |                                     |                  2. Picks up claim -->| (UNDER_REVIEW)
      |                                     |                                       |
      |                                     |<-- 3a. Approves Claim ----------------| (APPROVED)
      |                                     |<-- 3b. Rejects (+ Mandatory Reason) --| (REJECTED)
      |                                     |                                       |
      |                                     |<-- 4. Finalizes & Archives -----------| (CLOSED)
      |                                     |    (Every step writes to Audit Log)   |
```

---

## 6. Core Business Rules (Testable Requirements)

Every requirement below is uniquely numbered for end-to-end QA traceability across API tests, SQL verification, and Playwright UI automation.

### BR-01: Policy Status & Coverage Window Validation
* A claim may **only** be submitted against a policy whose status is `ACTIVE`. Claims against `EXPIRED` or `CANCELLED` policies must be rejected.
* The `incident_date` must fall **on or between** the policy's `start_date` and `end_date` (inclusive):
  `policy.start_date <= incident_date <= policy.end_date`
* The `incident_date` cannot be a future date (must be on or before the current date).

### BR-02: Claimed Amount Integrity
* The `claimed_amount` must be a positive numeric value strictly greater than **$0.00**.
* Zero, negative, or non-numeric claimed amounts must be rejected at both UI and API layers.
* Monetary values must preserve 2-decimal precision (e.g., `$1,250.50`).

### BR-03: Automated Payout Calculation Formula
When a claim is evaluated or approved, the system must compute the `approved_payout` using the exact indemnity formula:

```text
approved_payout = max(0, min(claimed_amount, policy.coverage_limit) - policy.deductible)
```

**Reference Test Scenarios (Policy Limit = $10,000, Deductible = $1,000):**

| Scenario | Claimed Amount ($) | Calculation | Expected Payout ($) |
| :--- | :---: | :--- | :---: |
| Standard claim (within limit) | $8,000.00 | `min(8000, 10000) - 1000` | **$7,000.00** |
| Claim exceeds coverage limit | $15,000.00 | `min(15000, 10000) - 1000` | **$9,000.00** |
| Claim equals deductible | $1,000.00 | `min(1000, 10000) - 1000` | **$0.00** |
| Claim below deductible | $600.00 | `max(0, 600 - 1000)` | **$0.00** |

* Rejected claims must always have an `approved_payout` of **$0.00**.

### BR-04: Strict Claim Lifecycle State Machine
Claims must follow only the permitted status transitions below:

| Current Status | Permitted Next Status(es) | Prohibited Examples |
| :--- | :--- | :--- |
| `SUBMITTED` | `UNDER_REVIEW` | Cannot jump directly to `APPROVED`, `REJECTED`, or `CLOSED` |
| `UNDER_REVIEW` | `APPROVED`, `REJECTED` | Cannot revert to `SUBMITTED` or jump to `CLOSED` |
| `APPROVED` | `CLOSED` | Cannot revert to `UNDER_REVIEW` or change to `REJECTED` |
| `REJECTED` | `CLOSED` | Cannot revert to `UNDER_REVIEW` or change to `APPROVED` |
| `CLOSED` | *(None — Terminal State)* | Cannot be reopened or modified |

### BR-05: Mandatory Rejection Reason
* Transitioning a claim from `UNDER_REVIEW` to `REJECTED` requires a non-empty `rejection_reason` (minimum 10 characters, cannot be whitespace only).
* Attempting to reject a claim without a valid reason must be blocked with a clear validation error.

### BR-06: Role-Based Access Control (RBAC) & Data Isolation
* A Policyholder must **never** be able to view, submit against, or query another Policyholder's policies or claims (even by manipulating API IDs).
* A Policyholder calling Adjuster status-transition endpoints must be denied (`403 Forbidden`).
* Unauthenticated requests to any protected endpoint must be denied (`401 Unauthorized`).

### BR-07: Immutable Audit Trail
* Every claim creation and status transition must automatically generate an immutable record in the audit log containing: `claim_id`, `changed_by` (user ID), `old_status`, `new_status`, `notes/reason`, and `created_at` (UTC timestamp).
* Audit records cannot be edited or deleted via the application or API.

---

## 7. High-Level User Journeys (MVP Screens)

1. **Login Screen (`/login`):** User authenticates with email and password and is routed based on role (Policyholder → Dashboard; Adjuster → Workbench).
2. **Policyholder Dashboard (`/dashboard`):** Displays policy cards (policy number, coverage dates, limit, deductible, status) and a table of the user's claims with live status badges and calculated payout amounts.
3. **FNOL Claim Form (`/claims/new`):** Policyholder selects a policy, enters `incident_date`, `claimed_amount`, and `description`, and submits. System validates `BR-01` and `BR-02` and displays confirmation or inline errors.
4. **Adjuster Workbench (`/workbench`):** Adjuster views all claims across policyholders, filters by status, inspects policy details + calculated payout preview, and executes valid state transitions (`Start Review`, `Approve`, `Reject` with reason, `Close`).

---

## 8. Non-Functional Requirements (NFRs)

* **Security:** Passwords must be hashed at rest; API endpoints must enforce token-based authentication and strict RBAC (`BR-06`).
* **Data Integrity:** All financial amounts must be stored using exact decimal types (`NUMERIC(12,2)`) in PostgreSQL—never floating-point types—to prevent rounding drift.
* **Testability:** Interactive UI elements must expose stable, semantic attributes (accessible roles, labels, and `data-testid` hooks) to support resilient automated testing.
* **Performance:** Standard API read/write operations should respond in under 500ms under local test load.

---

## 9. Assumptions & Constraints

* **Seed Data:** The application will ship with realistic pre-seeded test users (2 Policyholders, 1 Adjuster) and policies (1 Active, 1 Expired, 1 Cancelled) so QA testing can begin immediately.
* **Single Currency:** All monetary figures are denominated in USD ($).
* **Local-First Architecture:** Designed to run locally with PostgreSQL and seamlessly in headless CI/CD pipelines (GitHub Actions).

---

## 10. Insurance Domain Glossary

| Term | Definition |
| :--- | :--- |
| **FNOL (First Notice of Loss)** | The initial report submitted by a policyholder notifying the insurer of a covered incident. |
| **Policy Period** | The date range (`start_date` to `end_date`) during which coverage is legally active. |
| **Coverage Limit** | The maximum monetary amount the insurer will pay for a covered claim. |
| **Deductible (Excess)** | The fixed out-of-pocket amount subtracted from a covered claim before the insurer pays. |
| **Claims Adjuster** | The insurance specialist responsible for investigating, validating, and approving or rejecting claims. |
| **Audit Trail** | A chronological, tamper-proof log of all state changes made to a claim for compliance review. |