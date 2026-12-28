# Approved rules and decision register

Copied from the founder's Miro board (School ERP master board), 28 December 2026. Frames 97 and 99 are approved (19 December 2026). Frames 95 and 102 record open items and defaults.

## Frame 97 | Cross-module coordination contract (proposed, needs approval)

Cross-module coordination contract: the rules every module follows so the system works as one.

Status: APPROVED by the product owner on 19 December 2026, with two amendments: R3 (automatic subscription enforcement) and R16 (30-day offline limit). Each rule still needs an automated test before release.

TENANT AND SECURITY RULES

R1 Every tenant table carries school_id; Postgres row-level security enforces it. Tenant context is set per transaction. Test: a user of school A can never read school B rows, including through jobs, exports and search.

R2 Every request, job and event carries tenant, actor and permission context. Background jobs re-check permissions; they never run as an unrestricted user.

R3 (amended twice) Platform staff have no standing access to school data. Support access is time-limited, school-approved and audited (frames 69 and 74, D18). School access follows subscription status automatically: reminders, grace period, read-only, then suspended; verified payment (R11) reinstates it. Suspension never deletes data. FULL DATA EXPORT: a school cannot export its whole data on its own. The school owner requests it, and only the platform owner can release it. Every request and release is logged, with a response time (default 7 days). Routine reports (class lists, statements, results) stay under normal role permissions. Legal review needed (see frame 99).

R4 AI features read only what the asking user may read, and propose; a person approves any consequential action.

DATA INTEGRITY RULES

R5 One owner per fact. Student identity lives in Student Information; fees in Finance; marks in Examinations; attendance in Attendance. Other modules reference by id and never copy-and-edit.

R6 Changes that other modules care about are published as versioned domain events written to an outbox in the same transaction as the change. Consumers are idempotent and keep a processed-event record.

R7 Every external callback and every offline upload carries an idempotency key; a repeat has no second effect.

R8 Posted records are corrected by reversal or amendment with a reason and approver, never by silent edit. Reports state the date and term they describe.

R9 Academic year, term, class and fee structure are shared reference data, versioned, and read by every module from one source.

MONEY RULES (non-custody, frame 71)

R10 The school owns the funds. Providers settle to the school. The system records, reconciles and audits only.

R11 A provider notification is a claim, not proof. A payment posts only after verification against the provider and a unique provider reference.

R12 Balances are derived from immutable double-entry ledger lines. Every ledger entry traces to one source document (invoice, receipt, payroll run, SMS top-up, stock movement).

R13 Hand-offs into the ledger: invoice and receipt (Finance), payroll run (HR), SMS wallet top-up and use (Communications), canteen, boarding, transport, library fines and stock purchases. Each posts through the single posting service and is reversible.

R14 Unallocated and unmatched money goes to a reconciliation queue owned by a named role.

OFFLINE AND OPERATIONS RULES

R15 Only listed actions work offline (attendance, marks entry, gate, sickbay, library desk). Each queued action stores who, when, device and the data version it saw.

R16 (amended) On sync the server validates permission and version. Conflicts are shown to a person with both versions; nothing is silently overwritten. Revoked users' queued work is held for review. OFFLINE LIMIT: a device may work offline for at most 30 days from its last successful sync. The user is warned 5 days before (from day 25), by a banner on the device and by message when they are online. At day 30 the session closes until the device reconnects. Work already queued stays on the device and is synced after reconnecting, then goes through the normal checks.

R17 Notifications (SMS, email, in-app) go through one queue that checks consent, school credit and spending limits before sending, and records delivery state.

R18 Every module ships acceptance tests, synthetic seed data and an audit trail. No real student records are used in testing.

DOWNSTREAM HAND-OFFS TO VERIFY (event producer to consumers)

Admission accepted -> Student Information (create record), Finance (create invoice), Parent portal (invite).
Enrolment or class change -> Timetable, Attendance, Examinations, Finance (fee structure), Boarding and Transport (if applicable).
Payment verified -> Finance ledger, Parent portal receipt, Communications (receipt message), Management dashboard.
Marks published -> Report cards, Parent and student portals, Communications, Analytics.
Attendance closed -> Parent alerts, Discipline and welfare flags, Reports.
Staff change or payroll approved -> Roles and permissions, Finance ledger, Payslips.
Learner exit -> Access revoked, Finance clearance, Library and Inventory clearance, Documents (transfer letter).
Open for decision: exact event names and payloads (technical), and which consumers are mandatory versus optional (product).

COVERAGE CHECK AGAINST THE REQUIREMENTS DOCUMENT (keyword search of the whole board, 19 December 2026)

Found on the board (about 60 document terms, for example gate pass, sickbay, RFID, biometric, WhatsApp, cashbook, bank reconciliation, purchase order, depreciation, MFA, impersonation, retention). A keyword hit shows a topic is mentioned, not that it is fully designed.

Thin or to verify: (1) Accounts receivable, mentioned nowhere by name; accounts payable mentioned once. (2) Payment plans and waiting lists appear only as decisions D14 and D15 in frame 95, not in the entity frames. (3) Multi-school group management, mentioned once, no design. (4) Platform storage and system-health monitoring. (5) Canteen and school shop were added in conversation and are not in the document; keep out unless approved.

Next: read frames 34, 49 and 82 in full and confirm each document feature in sections 2A to 2AB is specified, then update the status table in frame 96.

## Frame 99 | Approved rules and decisions taken on behalf of the product owner

Approval record, 19 December 2026: rules R1 to R18 approved; decisions D13 to D18 taken on the owner's instruction.

The owner approved the rules (with two amendments) and told Claude to take D13 to D18 and choose what fits. These are working defaults, each configurable per school and open to change. They do not settle legal questions.

DECISIONS TAKEN (default, can be changed)

D13 Platform fee. A separate subscription invoice to the school, never deducted from settled fees (keeps the non-custody position in frame 71). Refund approval thresholds are set by each school and approved by the finance approver role. First release uses the payment provider's hosted checkout.

D14 Admissions. Waiting list ordered by application date unless the school sets another rule. Capacity set per class intake. Offers expire after 7 days by default (school can change). A person, not the system, offers a freed place. Re-enrolment opens each year with a deadline set by the school.

D15 Payment plans and collection. A plan schedules payment of an invoice and never changes the posted invoice. Default reminders: 7 days before the due date, on the due date, and 7 and 14 days after (each school can change them). A collection record holds balance, owner, notes and promises to pay. Write-offs need an approver.

D16 Class rankings. Off by default. A school may turn them on. Visibility to parents and students is a separate switch, off by default. Ties share the same position.

D17 Demographic reporting. Only fields the school lawfully collects. Shown as aggregates, with a minimum group size of 5. Student-level detail never appears in group or platform reports.

D18 Support access. Maximum 4 hours per grant. A school administrator must approve it. The school is told when access starts and ends. Extending needs a new approval. Read-only by default.

AMENDMENTS FROM THE OWNER

R3a. Subscription enforcement is automatic. Proposed defaults (plan settings, not legal advice): reminders 14, 7 and 1 day before the due date; grace period of 14 days after the due date with full access and daily notices; then read-only mode; suspension at 30 days overdue. Payment verified under R11 reinstates access immediately. Nothing is deleted by suspension. Open: confirm the day counts and what read-only allows.

R3b. Full data export is released only by the platform owner. A school cannot export its whole data by itself. The school owner makes a request, the platform owner approves or refuses it, and every request and decision is logged. Routine reports (class lists, statements, results) are not full exports and stay under normal role permissions.

LEGAL RISK TO CHECK BEFORE LAUNCH: the school is normally the controller of its pupils' data and we are its processor. Under the Data Protection and Privacy Act 2019, people have rights of access to their data, and a school may need its own records to meet other legal duties. Holding a school's data back, especially as pressure over an unpaid subscription, could breach the contract or the law. Recommended safeguards: a fixed response time (default 7 days), refusal only for stated reasons such as identity or security checks, always release data when the law requires it, and say so in the customer contract. Counsel must confirm this.

R16. Offline limit of 30 days from the last successful sync. Warning 5 days before, from day 25, as a banner on the device and as a message when the user is online. At day 30 the session closes until the device reconnects. Work already queued stays on the device and syncs after reconnecting. A device that is offline cannot receive messages, so the warning is a local banner driven by an expiry time issued at the last sync. Tests must cover a changed device clock.

STILL OPEN
D11 payment licensing, D12 provider terms, D19 to D23 technology, D24 to D26 integrations, D27 to D31 data protection, D32 payroll rates. See frame 95.

## Frame 95 | Decision register addendum: items 11 to 32 from the requirements alignment

Decision register addendum: items 11 to 32, raised while aligning this board with the product requirements document and public legal sources.

Continues frame 40, which listed items 1 to 10. Each item has a class and a consequence. Nothing here binds engineering until it is recorded as approved in frame 40. Legal points come from public summaries and must be confirmed by qualified Ugandan counsel and the regulator.

PRODUCT DECISIONS (need the product owners)

D13 Platform fee model. Separate subscription invoice (recommended) or deduction at settlement. Consequence: deduction at settlement weakens the non-custody position in frame 71. Also set refund thresholds and approvers per school, and choose provider-hosted checkout or in-app payment.

D14 Admissions waiting list and re-enrolment. The requirements document lists waiting lists, offer generation and yearly re-enrolment. Confirm the rules for capacity, ordering and offer expiry. Consequence: admission and enrolment tables in frames 08, 41 and 46.

D15 Payment plans, arrears follow-up and debt-collection records. Decide instalment rules, reminder cadence and what a collection record holds. Consequence: invoice, schedule and reminder entities in frames 34 and 49.

D16 Class rankings. The document allows rankings only where the school configures them. Decide the default (off recommended), visibility to parents and learners, and tie handling.

D17 Demographic reporting. Gender distribution is shown only where lawfully collected. Decide which fields are collected, who sees aggregates and the minimum group size.

D18 Support access limits. Decide the maximum duration, who at the school authorises and how the school is notified. Consequence: frame 69 and the support role in frame 74.

TECHNICAL DECISIONS (need an architectural recommendation)

D19 Technology baseline. The document proposes Better Auth inside Postgres, Trigger.dev or Inngest for jobs, Cloudflare R2 for files and a Redis cache. Frame 37 keeps these open. Recommendation: record them as the proposed baseline in architecture decision records and confirm after the hosting and data-protection review (D22, D28). Reason: authentication in the same Postgres keeps tenant identity and row-level security together; job runner and object store should be chosen on cost and where data is stored.

D20 Connection pooling. The document makes pooling mandatory; frame 37 lists it for evaluation. Recommendation: mandatory from the first pilot, with tenant context set by SET LOCAL inside each transaction. Reason: a session-level setting could leak between schools on a shared connection.

D21 Partitioning. The document partitions attendance, audit and notification outbox tables by academic year; frame 91 says partition only after measured volume. Conflict. Recommendation: make keys partition-ready now (partition column inside primary and unique keys) and switch partitioning on after load tests. Reason: retrofitting keys is costly, early partitioning complicates foreign keys.

D22 Hosting region. The document suggests AWS Cape Town for latency. Settle D28 first, then benchmark latency and cost.

D23 Scale validation. The 10,000 school and 8 to 10 million learner target is a design target. Define load tests (morning attendance, mark entry before report day, fee deadlines) before claiming capacity.

EXTERNAL DEPENDENCIES

D12 Payment provider terms. For MTN Mobile Money, Airtel Money, SchoolPay and aggregators: merchant model, settlement timing, settlement report format, webhook signing, refund API and fees. Consequence: adapter design and reconciliation in frame 71.

D24 UNEB and EMIS exchange. Use an officially approved API or file process. Access, formats, sandbox and approval are not assumed.

D25 SMS and WhatsApp providers. Choose the SMS provider or aggregator, WhatsApp Business onboarding and template approval, sender IDs and per-message costs. Consequence: SMS wallet pricing in frame 44.

D26 Regional payment providers. M-Pesa and others are needed for Kenya and Tanzania. Not required for the first release.

REGULATORY DECISIONS (need legal or regulator confirmation)

D11 Payment-system licensing. Does integrating collection and settlement need licensing or registration in Uganda? Obtain a written legal opinion before pilot payments go live (frame 71).

D27 Registration with the Personal Data Protection Office. Public guidance says processors and controllers must register, renew yearly and file an annual compliance report. Confirm fee, form, classification and deadlines with the office before onboarding any real school data.

D28 Hosting and AI outside Uganda. Section 19 of the Data Protection and Privacy Act allows storage or processing abroad only with equivalent protection or data subject consent. The registration form includes an undertaking on foreign processing; its exact wording must be confirmed. Consequence: database region, object storage and AI provider choices, consent text in school agreements and a subprocessor list.

D29 Children's data. Section 8 sets rules for children's personal data. Confirm the guardian consent model: school as controller, platform as processor, data processing agreement per school.

D30 Breach notification. Section 23 and Regulation 33 require notice to the office. Define the incident runbook and who decides notice to affected people.

D31 Impact assessment. Regulation 12 requires one before processing. Produce it before launch.

D32 Payroll statutory rates. PAYE and NSSF rules must be effective-dated, configurable and legally reviewed.

FUTURE ENHANCEMENTS (not required for the first release)

Curriculum templates for Kenya (CBC and KCSE) and Tanzania (NECTA), added through the configurable academic structure rather than new code paths.

AI-assisted timetable generation, GPS transport tracking and hardware attendance (QR, RFID, biometric).

School discovery marketplace and anonymised cross-school benchmarking, opt-in and governed.

Online examinations and the full learning management system (frames 23 and 39).

Local school server for enterprise schools with poor connectivity.

INCONSISTENCIES FOUND WHILE ALIGNING THE BOARD

1. Frame 71 points to items 11 to 13 in frame 40, but frame 40 listed only items 1 to 10. Items 11 to 13 are now defined here (D11, D12, D13).
2. Frame numbers are duplicated: two frames are titled 90 and two are titled 91. Renaming needs approval because other frames cite them by number.
3. The requirements document fixes the technology baseline and makes pooling and partitioning mandatory; the board keeps them open (D19 to D21).
4. Frame 72 mapped requirements to frames but carried no status values. Frame 96 adds a status register.

## Frame 102 | AI alignment addendum: changes needed to frames 100 and 101

AI alignment addendum: frames 100 and 101 are sound; eight changes make them consistent with rules R1 to R18.

Review of 21 December 2026. Frames 100 and 101 are unchanged. These defaults were chosen by Claude on the owner's standing instruction to decide what fits, and can be changed. They bind nothing legal.

WHAT FRAMES 100 AND 101 GET RIGHT (keep)

Two ways in, one trusted core: school users pick a model inside the ERP, and outside AI clients connect through an MCP server. Both use the same tool registry and the same tenant-aware services.

MCP is the door for outside agents, not the model gateway. Provider keys stay on the server. Tenant comes from verified identity, never from the model.

Read, draft and high-impact actions are separated, and a named human approves risky ones. Retrieved text is treated as untrusted. Usage is metered per school, with budgets and optional bring-your-own-key. The model list is dynamic. Providers are added through adapters.

This matches your idea: connect any model through MCP like your own tools, and pick models inside the system the way an editor lets you choose a model.

CHANGES NEEDED

A1 Subscription link (R3). When a school reaches read-only or suspended, the embedded AI and all MCP connections switch off automatically and tokens are revoked. Payment verified restores them.

A2 Export gate (R3 full export). AI and MCP tools must not become a way around the owner-approved full export. Tools return summaries and bounded lists only: page size and row caps, rate limits, and no whole-school dump tool. Full export stays a separate approved workflow.

A3 Identity. Every AI chat and MCP connection acts as a named user with that user's permissions, through delegated tokens. No shared service account. A connection is approved by the school owner or headteacher (default), listed in school settings and revocable there. The platform owner can revoke any connection.

A4 Children's data default. Identifiable learner data is not sent to an outside provider until the school opts in and the data-protection review (D27 to D31) is done. Until then send minimal or pseudonymised fields. Health, welfare and safeguarding records are excluded from AI by default.

A5 Offline (R15, R16). AI and MCP are online only and are never part of the offline cache.

A6 Phase. The requirements document places AI in phase 7. In the foundation phase build only the hooks: an AI on/off switch per school, permission keys, audit fields for model and tool, and a usage table. Build the gateway and tools after the core modules have stable services.

A7 Permission keys to add to frame 74: ai.chat.use, ai.model.select, ai.mcp.connect, ai.mcp.revoke, ai.tool.[domain].[action], ai.budget.manage, ai.history.export.

A8 Tests to add: cross-tenant denial through every tool; prompt-injection from a stored file or message; bulk-export attempt through tools; suspension switches AI off; revoked token fails at once; high-impact action fails without approval; cost hard stop works.

STILL OPEN (from frame 101, not decided here)

Which AI features sit in which plan, and credit and overage rules.

Which providers and models are approved for personal data, and whether explicit school opt-in is required.

Default conversation retention, and who may export or delete AI history.

One approver or two for each high-impact action.

Fallback when a provider is down.

Legal and privacy review, and provider contracts, before any use with identifiable learner data. Sending data to providers abroad is a cross-border transfer under the Data Protection and Privacy Act 2019 and needs counsel.
