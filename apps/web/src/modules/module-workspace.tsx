import { useRef, useState, type FormEvent } from 'react'
import { canTransitionStudentStatus, type StudentLifecycleStatus } from '~/modules/students/record'
import {
  canSubmitAssessment,
  summarizeMarkEntries,
  validateMarkEntries,
  type AssessmentDefinition,
  type MarkEntry,
  type MarkStatus,
} from '~/modules/assessments/marks-entry'
import '~/styles/module-workspace.css'
import type { RoleId } from '~/components/shared/app-shell'

type Domain =
  | 'platform'
  | 'approvals'
  | 'school'
  | 'students'
  | 'admissions'
  | 'staff'
  | 'academics'
  | 'attendance'
  | 'exams'
  | 'finance'
  | 'communications'
  | 'reports'
  | 'inventory'
  | 'library'
  | 'transport'
  | 'boarding'
  | 'settings'
  | 'family'
  | 'learning'
  | 'assignments'
  | 'activities'
  | 'classrooms'
  | 'guardians'

type RecordRow = {
  id: string
  title: string
  subtitle: string
  meta: string
  status: 'Active' | 'Pending' | 'Needs review' | 'Completed' | 'Overdue' | 'Draft' | 'Suspended'
  detail: string
  amount?: string
}

type DomainConfig = {
  title: string
  description: string
  singular: string
  tabs: [string, ...string[]]
  stats: [string, string, string][]
  columns: [string, keyof RecordRow][]
  rows: RecordRow[]
  formFields: string[]
}

const row = (
  id: string,
  title: string,
  subtitle: string,
  meta: string,
  status: RecordRow['status'],
  detail: string,
  amount?: string,
): RecordRow => ({ id, title, subtitle, meta, status, detail, ...(amount ? { amount } : {}) })

const commonStudents = [
  row(
    'REN-2401',
    'Amina Nambasa',
    'S.4 North · Female',
    'Student · Joined Feb 2024',
    'Active',
    'Amina is enrolled in Senior 4 North. Guardian: Sarah Nambasa. Attendance this term: 96%.',
  ),
  row(
    'REN-2388',
    'Brian Ochieng',
    'S.3 East · Male',
    'Student · Joined Jan 2025',
    'Active',
    'Brian is enrolled in Senior 3 East. Guardian: Peter Ochieng. Attendance this term: 91%.',
  ),
  row(
    'REN-2374',
    'Cynthia Ayaa',
    'S.2 West · Female',
    'Student · Joined Feb 2025',
    'Needs review',
    'Cynthia has one document pending verification. Guardian: Grace Ayaa.',
  ),
  row(
    'REN-2369',
    'Daniel Mugisha',
    'S.5 North · Male',
    'Student · Joined Feb 2023',
    'Active',
    'Daniel is enrolled in Senior 5 North. Subject combination: BCM/ICT.',
  ),
  row(
    'REN-2352',
    'Esther Nakato',
    'S.1 East · Female',
    'Student · Joined Feb 2026',
    'Pending',
    'Admission is approved. Final enrolment documents are being checked.',
  ),
  row(
    'REN-2341',
    'Frank Ssemanda',
    'S.6 Arts · Male',
    'Student · Joined Feb 2022',
    'Active',
    'Frank is enrolled in Senior 6 Arts. Candidate number is assigned.',
  ),
]

const domains: Record<Domain, DomainConfig> = {
  platform: {
    title: 'Platform operations',
    description:
      'Manage the Rendo school network, subscriptions, platform access and service health.',
    singular: 'school account',
    tabs: ['All schools', 'Subscriptions', 'Support access', 'System health'],
    stats: [
      ['248', 'Active schools', '+12 this month'],
      ['186,420', 'Learners', 'Across the network'],
      ['UGX 42.8M', 'Monthly recurring', '+6.4% this month'],
      ['99.98%', 'Availability', 'Last 30 days'],
    ],
    columns: [
      ['School / account', 'title'],
      ['Plan & location', 'subtitle'],
      ['Account reference', 'id'],
      ['Status', 'status'],
      ['Subscription', 'amount'],
    ],
    rows: [
      row(
        'SCH-001',
        'Greenhill College',
        'Premium · Kampala',
        'SCH-001',
        'Active',
        'Premium plan. 1,284 learners, 86 staff. Renewal date: 31 January 2027.',
        'UGX 1.8M / yr',
      ),
      row(
        'SCH-002',
        'Lakeview Secondary School',
        'Standard · Mbarara',
        'SCH-002',
        'Active',
        'Standard plan. 842 learners, 54 staff. Renewal date: 14 February 2027.',
        'UGX 1.2M / yr',
      ),
      row(
        'SCH-003',
        'Bright Future Primary',
        'Starter · Wakiso',
        'SCH-003',
        'Pending',
        'Onboarding is 72% complete. School owner invitation is pending.',
        'UGX 650K / yr',
      ),
      row(
        'SCH-004',
        'Starlight Academy',
        'Premium · Mukono',
        'SCH-004',
        'Suspended',
        'Subscription is overdue. Data is retained and the school is in read-only state.',
        'UGX 1.8M / yr',
      ),
    ],
    formFields: ['School name', 'District', 'Primary contact', 'Subscription plan'],
  },
  approvals: {
    title: 'Approval centre',
    description:
      'Review submissions that require a second person, with reasons and an auditable decision trail.',
    singular: 'approval request',
    tabs: ['All requests', 'Academic', 'Attendance', 'Finance', 'Access changes'],
    stats: [
      ['8', 'Open requests', 'Across 4 workflows'],
      ['3', 'Urgent', 'Due today'],
      ['14', 'Approved this week', 'By authorised reviewers'],
      ['2', 'Returned', 'Need more information'],
    ],
    columns: [
      ['Request', 'title'],
      ['Submitted by / area', 'subtitle'],
      ['Request ID', 'id'],
      ['Decision state', 'status'],
    ],
    rows: [
      row(
        'APR-081',
        'S.4 Mathematics marks',
        'Agnes Nanyonga · Examinations',
        'APR-081',
        'Pending',
        'Marks are submitted and awaiting moderation before publication.',
      ),
      row(
        'APR-079',
        'Attendance correction',
        'Mary Achieng · Attendance',
        'APR-079',
        'Needs review',
        'A late attendance correction was requested with a guardian explanation.',
      ),
      row(
        'APR-075',
        'Fee discount request',
        'Peter Nsubuga · Finance',
        'APR-075',
        'Pending',
        'A student-specific fee waiver request requires owner approval.',
      ),
      row(
        'APR-072',
        'Staff role change',
        'Sarah Namuli · Access',
        'APR-072',
        'Completed',
        'Role update approved by the school owner and recorded in the audit history.',
      ),
    ],
    formFields: ['Request title', 'Workflow category', 'Submitted by', 'Reason for request'],
  },
  school: {
    title: 'School administration',
    description: 'Configure the institution, academic calendar, school structure and access.',
    singular: 'configuration',
    tabs: ['School profile', 'Academic calendar', 'Classes & streams', 'Users & roles', 'Modules'],
    stats: [
      ['Greenhill College', 'School profile', 'Secondary · Day & boarding'],
      ['2026', 'Academic year', 'Current year'],
      ['34', 'Classes & streams', 'Across 6 levels'],
      ['86', 'Staff accounts', '8 role groups'],
    ],
    columns: [
      ['Configuration', 'title'],
      ['Description', 'subtitle'],
      ['Reference', 'id'],
      ['Status', 'status'],
    ],
    rows: [
      row(
        'CFG-01',
        'School identity',
        'Name, logo, contacts and address',
        'Updated 20 Dec 2026',
        'Active',
        'Greenhill College · Plot 18, Kira Road, Kampala. School code: GHC-001.',
      ),
      row(
        'CFG-02',
        'Academic calendar',
        '2026 academic year · Term III',
        'Current term',
        'Active',
        'Term III runs from 14 September to 4 December 2026. Next year setup is in draft.',
      ),
      row(
        'CFG-03',
        'Class structure',
        'Nursery, primary and secondary',
        '34 class groups',
        'Active',
        'Six levels, 34 streams, and 48 active subjects.',
      ),
      row(
        'CFG-04',
        'User access',
        'Roles, invitations and permissions',
        '86 staff accounts',
        'Needs review',
        'Three invitations are awaiting acceptance; two accounts need role review.',
      ),
    ],
    formFields: ['Setting name', 'Value', 'Effective date', 'Notes'],
  },
  students: {
    title: 'Student information',
    description:
      'A central learner record shared by admissions, academics, attendance and finance.',
    singular: 'student',
    tabs: [
      'All students',
      'Profiles',
      'Enrolment',
      'Guardians',
      'Class allocation',
      'Documents',
      'Progression',
    ],
    stats: [
      ['1,284', 'Total learners', '+4.8% this year'],
      ['1,203', 'Allocated', '93.7% placed'],
      ['46', 'New this year', 'Across 6 levels'],
      ['12', 'Records to review', 'Documents or details'],
    ],
    columns: [
      ['Student', 'title'],
      ['Class / details', 'subtitle'],
      ['Student ID', 'id'],
      ['Record status', 'status'],
    ],
    rows: commonStudents,
    formFields: [
      'First name',
      'Last name',
      'Other names (optional)',
      'Date of birth (optional)',
      'Sex',
      'Admission date',
      'Admission number (optional)',
      'Initial class and stream',
      'Primary guardian name',
      'Guardian relationship',
      'Guardian phone',
    ],
  },
  admissions: {
    title: 'Admissions & enrolment',
    description: 'Manage applications from first enquiry through review, offer and enrolment.',
    singular: 'application',
    tabs: ['Applications', 'Review queue', 'Waiting list', 'Offers', 'Re-enrolment'],
    stats: [
      ['46', 'Applications', '2027 intake'],
      ['18', 'Awaiting review', '6 need documents'],
      ['12', 'Offers issued', '7 accepted'],
      ['84%', 'Conversion rate', 'Last intake'],
    ],
    columns: [
      ['Applicant', 'title'],
      ['Applying for', 'subtitle'],
      ['Application no.', 'id'],
      ['Stage', 'status'],
    ],
    rows: [
      row(
        'APP-27041',
        'Miriam Atim',
        'Senior 1 · Day',
        'APP-27041',
        'Pending',
        'Application received 18 December. Birth certificate and previous school report uploaded.',
      ),
      row(
        'APP-27039',
        'Joel Kato',
        'Primary 5 · Day',
        'APP-27039',
        'Needs review',
        'Previous school report is missing. Reviewer: Sarah Namuli.',
      ),
      row(
        'APP-27031',
        'Lydia Nansubuga',
        'Senior 3 · Boarding',
        'APP-27031',
        'Completed',
        'Offer accepted. Awaiting final enrolment confirmation.',
      ),
      row(
        'APP-27028',
        'Samuel Okello',
        'Senior 1 · Boarding',
        'APP-27028',
        'Overdue',
        'Offer expires in 2 days. Follow-up call scheduled.',
      ),
    ],
    formFields: [
      'Applicant full name',
      'Applying class',
      'Parent / guardian',
      'Contact phone',
      'Previous school',
    ],
  },
  staff: {
    title: 'Staff & human resources',
    description: 'Maintain staff records, assignments, attendance, leave and payroll preparation.',
    singular: 'staff member',
    tabs: ['Directory', 'Assignments', 'Attendance', 'Leave', 'Payroll'],
    stats: [
      ['86', 'Staff members', '78 active · 8 support'],
      ['42', 'Teaching staff', 'Across 6 departments'],
      ['7', 'Leave requests', '2 awaiting approval'],
      ['UGX 68.4M', 'Payroll estimate', 'Monthly gross'],
    ],
    columns: [
      ['Staff member', 'title'],
      ['Role / department', 'subtitle'],
      ['Staff ID', 'id'],
      ['Employment', 'status'],
    ],
    rows: [
      row(
        'STF-014',
        'Agnes Nanyonga',
        'Mathematics · Science',
        'STF-014',
        'Active',
        'Teacher. Assigned to S.4 North and S.2 West. Joined January 2021.',
      ),
      row(
        'STF-009',
        'Peter Nsubuga',
        'Bursar · Finance',
        'STF-009',
        'Active',
        'Bursar. Finance approver. Joined March 2019.',
      ),
      row(
        'STF-022',
        'Sarah Namuli',
        'Registrar · Administration',
        'STF-022',
        'Active',
        'Registrar. Admissions and student records. Joined August 2020.',
      ),
      row(
        'STF-031',
        'Robert Kizito',
        'Science · Teaching',
        'STF-031',
        'Pending',
        'Contract renewal awaiting headteacher approval.',
      ),
    ],
    formFields: ['Staff full name', 'Job title', 'Department', 'Phone number', 'Employment type'],
  },
  academics: {
    title: 'Academic management',
    description: 'Set up the academic structure, teaching assignments, curriculum and timetable.',
    singular: 'academic item',
    tabs: ['Academic years', 'Terms', 'Classes & streams', 'Subjects', 'Timetable', 'Curriculum'],
    stats: [
      ['2026', 'Current academic year', 'Term III'],
      ['34', 'Class groups', '6 levels'],
      ['48', 'Subjects', 'Across departments'],
      ['92%', 'Timetable coverage', '32 of 34 classes'],
    ],
    columns: [
      ['Class / subject', 'title'],
      ['Academic structure', 'subtitle'],
      ['Reference', 'id'],
      ['Status', 'status'],
    ],
    rows: [
      row(
        'CLS-S4N',
        'Senior 4 North',
        'S.4 · 38 learners · Class teacher: Agnes N.',
        'CLS-S4N',
        'Active',
        'Subjects: Mathematics, English, Physics, Chemistry, Biology, Geography, History and ICT.',
      ),
      row(
        'SUB-MAT',
        'Mathematics',
        'Core subject · 8 class groups',
        'SUB-MAT',
        'Active',
        'Department: Mathematics. Weekly periods: 6. Head of department: Agnes Nanyonga.',
      ),
      row(
        'TMT-032',
        'Senior 3 East timetable',
        '32 periods · 8 subjects',
        'TMT-032',
        'Needs review',
        'Two timetable clashes are flagged for review before publishing.',
      ),
      row(
        'ACD-2027',
        '2027 academic year',
        'Draft · 3 terms planned',
        'ACD-2027',
        'Draft',
        'Calendar setup is 60% complete. Start date and holidays need confirmation.',
      ),
    ],
    formFields: ['Name', 'Academic year', 'Class / stream', 'Teacher in charge', 'Notes'],
  },
  attendance: {
    title: 'Attendance management',
    description: 'Record daily and lesson attendance, review exceptions and follow up absences.',
    singular: 'attendance register',
    tabs: ['Daily register', 'Lesson attendance', 'Staff attendance', 'Corrections', 'Reports'],
    stats: [
      ['94.2%', 'Present today', '1,209 of 1,284'],
      ['31', 'Absent', '11 authorised'],
      ['44', 'Late arrivals', 'Across 9 classes'],
      ['6', 'Registers open', 'Need submission'],
    ],
    columns: [
      ['Class / register', 'title'],
      ['Teacher / period', 'subtitle'],
      ['Register ID', 'id'],
      ['Submission', 'status'],
    ],
    rows: [
      row(
        'ATT-901',
        'S.4 North',
        'Agnes Nanyonga · Morning',
        'ATT-901',
        'Completed',
        '38 learners: 35 present, 2 absent, 1 late. Submitted at 08:16.',
      ),
      row(
        'ATT-898',
        'S.3 East',
        'James Okello · Morning',
        'ATT-898',
        'Pending',
        '42 learners. Register started but not submitted.',
      ),
      row(
        'ATT-894',
        'S.2 West',
        'Mary Achieng · Mathematics',
        'ATT-894',
        'Needs review',
        'One attendance correction requested with a parent note.',
      ),
      row(
        'ATT-889',
        'S.5 North',
        'Agnes Nanyonga · Morning',
        'ATT-889',
        'Completed',
        '34 learners: 32 present, 1 absent, 1 late.',
      ),
    ],
    formFields: [
      'Class / staff group',
      'Register date',
      'Register type',
      'Responsible teacher',
      'Notes',
    ],
  },
  exams: {
    title: 'Examinations & assessment',
    description: 'Configure assessments, capture marks, moderate results and prepare report cards.',
    singular: 'assessment',
    tabs: [
      'Assessments',
      'Assessment plans',
      'Marks entry',
      'Moderation',
      'Rubrics',
      'Grading scales',
      'Report cards',
      'Analysis',
    ],
    stats: [
      ['12', 'Assessments', 'Current academic year'],
      ['86%', 'Marks submitted', '1,104 of 1,284'],
      ['8', 'Awaiting moderation', 'Across 4 subjects'],
      ['3', 'Publication tasks', 'Headteacher review'],
    ],
    columns: [
      ['Assessment', 'title'],
      ['Class / subject', 'subtitle'],
      ['Assessment ID', 'id'],
      ['Workflow', 'status'],
    ],
    rows: [
      row(
        'EXM-T3-01',
        'Term III examination',
        'All classes · 8–28 Nov',
        'EXM-T3-01',
        'Completed',
        'Marks entry closed. 98% of marks captured; two approved missing-mark exceptions.',
      ),
      row(
        'EXM-T3-02',
        'Senior 4 Mathematics test',
        'S.4 North · Mathematics',
        'EXM-T3-02',
        'Needs review',
        'Marks submitted by Agnes Nanyonga. Awaiting moderation by HOD.',
      ),
      row(
        'EXM-T3-03',
        'Senior 3 Physics project',
        'S.3 East · Physics',
        'EXM-T3-03',
        'Pending',
        'Marks entry is open until 5 January 2027.',
      ),
      row(
        'RPT-2026-T3',
        'Term III report cards',
        'All learners · Term III',
        'RPT-2026-T3',
        'Draft',
        'Preview available. Publication requires headteacher approval.',
      ),
    ],
    formFields: [
      'Assessment name',
      'Assessment category',
      'Academic term',
      'Class / subject',
      'Closing date',
    ],
  },
  finance: {
    title: 'Finance & bursary',
    description: 'Manage fee structures, invoices, verified payments, expenses and reconciliation.',
    singular: 'finance record',
    tabs: [
      'Overview',
      'Fee structures',
      'Invoices',
      'Payments',
      'Expenses',
      'Reconciliation',
      'Reports',
    ],
    stats: [
      ['UGX 286.4M', 'Collected this term', '+12.6% vs last term'],
      ['UGX 74.8M', 'Outstanding', 'Across 312 accounts'],
      ['UGX 8.65M', 'Received today', '34 verified payments'],
      ['6', 'To reconcile', '2 unmatched references'],
    ],
    columns: [
      ['Transaction / account', 'title'],
      ['Description', 'subtitle'],
      ['Reference', 'id'],
      ['Status', 'status'],
      ['Amount', 'amount'],
    ],
    rows: [
      row(
        'PAY-84301',
        'Amina Nambasa',
        'Term III fees · Mobile Money',
        'PAY-84301',
        'Completed',
        'Provider reference MM-982744 verified and allocated to invoice INV-2401.',
        'UGX 850,000',
      ),
      row(
        'PAY-84298',
        'Brian Ochieng',
        'Term III fees · Bank transfer',
        'PAY-84298',
        'Pending',
        'Awaiting bank statement match. Funds are not marked paid until verified.',
        'UGX 620,000',
      ),
      row(
        'INV-24102',
        'Cynthia Ayaa',
        'Term III fees · Due 15 Jan',
        'INV-24102',
        'Overdue',
        'Invoice balance is UGX 420,000. Payment plan not yet requested.',
        'UGX 1,020,000',
      ),
      row(
        'EXP-1108',
        'Laboratory supplies',
        'Science department · Supplier invoice',
        'EXP-1108',
        'Needs review',
        'Expense claim submitted by department head. Awaiting bursar approval.',
        'UGX 1,460,000',
      ),
    ],
    formFields: [
      'Payer / supplier',
      'Transaction type',
      'Amount (UGX)',
      'Payment method',
      'Reference / description',
    ],
  },
  communications: {
    title: 'Communication centre',
    description: 'Coordinate announcements, messages and notifications with delivery visibility.',
    singular: 'announcement',
    tabs: ['Announcements', 'Messages', 'Notification queue', 'Templates', 'Delivery reports'],
    stats: [
      ['8', 'Active announcements', '3 school-wide'],
      ['1,842', 'Recipients reached', 'This month'],
      ['96.8%', 'Delivery success', 'SMS & email'],
      ['UGX 184K', 'SMS usage', 'This month'],
    ],
    columns: [
      ['Message / campaign', 'title'],
      ['Audience / channel', 'subtitle'],
      ['Reference', 'id'],
      ['Delivery', 'status'],
    ],
    rows: [
      row(
        'MSG-2026-88',
        'Term III closing arrangements',
        'All parents · SMS + in-app',
        'MSG-2026-88',
        'Completed',
        'Sent to 1,284 guardian contacts. Delivery success: 98.1%.',
      ),
      row(
        'MSG-2026-86',
        'S.4 parent meeting',
        'S.4 guardians · SMS',
        'MSG-2026-86',
        'Pending',
        'Scheduled for 30 December at 10:00. Awaiting final approval.',
      ),
      row(
        'MSG-2026-83',
        'Staff briefing reminder',
        'All staff · Email',
        'MSG-2026-83',
        'Completed',
        'Sent to 86 staff accounts. 82 delivered, 4 bounced.',
      ),
      row(
        'MSG-2026-81',
        'Fee balance reminder',
        'Guardians with balances · SMS',
        'MSG-2026-81',
        'Needs review',
        'Draft audience contains 12 duplicate contact numbers.',
      ),
    ],
    formFields: ['Announcement title', 'Audience', 'Channel', 'Message', 'Schedule date'],
  },
  reports: {
    title: 'Reports & insights',
    description: 'Explore school performance, operational summaries and export-ready reports.',
    singular: 'report',
    tabs: ['Overview', 'Academic', 'Attendance', 'Finance', 'Staff', 'Custom reports'],
    stats: [
      ['24', 'Saved reports', 'Across 5 categories'],
      ['8', 'Scheduled', 'Weekly and monthly'],
      ['12', 'Ready to export', 'Latest reporting period'],
      ['29 Dec', 'Last refresh', 'Demo dataset'],
    ],
    columns: [
      ['Report', 'title'],
      ['Category / period', 'subtitle'],
      ['Report ID', 'id'],
      ['Availability', 'status'],
    ],
    rows: [
      row(
        'RPT-001',
        'Term III academic performance',
        'Academics · 2026 Term III',
        'RPT-001',
        'Completed',
        'Class and subject performance, grade distribution and learner progress summary.',
      ),
      row(
        'RPT-002',
        'Fee collection and arrears',
        'Finance · 2026 Term III',
        'RPT-002',
        'Completed',
        'Collections by payment method, outstanding balances and ageing summary.',
      ),
      row(
        'RPT-003',
        'Attendance by class',
        'Attendance · December 2026',
        'RPT-003',
        'Completed',
        'Daily attendance trends and absentee follow-up by class.',
      ),
      row(
        'RPT-004',
        'Staff attendance summary',
        'HR · December 2026',
        'RPT-004',
        'Draft',
        'Monthly staff attendance report awaiting review.',
      ),
    ],
    formFields: ['Report name', 'Report category', 'Date range', 'Format', 'Recipients'],
  },
  settings: {
    title: 'Settings & access',
    description: 'Manage workspace preferences, roles, permissions and operational defaults.',
    singular: 'setting',
    tabs: [
      'General',
      'Users & roles',
      'Permissions',
      'Notifications',
      'Data & imports',
      'Security',
    ],
    stats: [
      ['86', 'User accounts', '3 invitations pending'],
      ['8', 'Role groups', 'School-configured'],
      ['42', 'Permissions', 'Across active modules'],
      ['2', 'Review items', 'Access needs attention'],
    ],
    columns: [
      ['Setting / user', 'title'],
      ['Scope / role', 'subtitle'],
      ['Reference', 'id'],
      ['State', 'status'],
    ],
    rows: [
      row(
        'USR-001',
        'Jane Mukasa',
        'School owner · Full school administration',
        'USR-001',
        'Active',
        'Owner account. MFA enabled. Last sign-in: 29 December 2026.',
      ),
      row(
        'USR-009',
        'Peter Nsubuga',
        'Bursar · Finance workspace',
        'USR-009',
        'Active',
        'Can record and reconcile payments. Refunds require a second approver.',
      ),
      row(
        'USR-014',
        'Agnes Nanyonga',
        'Teacher · Academic workspace',
        'USR-014',
        'Active',
        'Can manage assigned classes, lesson attendance and marks drafts.',
      ),
      row(
        'INV-003',
        'New staff invitation',
        'Teaching · Invitation sent 27 Dec',
        'INV-003',
        'Pending',
        'Invitation expires 3 January 2027.',
      ),
    ],
    formFields: ['User / setting name', 'Role or category', 'Permission scope', 'Effective date'],
  },
  inventory: {
    title: 'Inventory & procurement',
    description: 'Track school assets, stock, suppliers, purchase requests and issue history.',
    singular: 'inventory item',
    tabs: ['Stock overview', 'Items & assets', 'Purchase requests', 'Suppliers', 'Stock movements'],
    stats: [
      ['1,482', 'Tracked items', 'Across 18 categories'],
      ['UGX 184.6M', 'Asset value', 'Illustrative book value'],
      ['14', 'Low-stock alerts', 'Need replenishment'],
      ['8', 'Purchase requests', '3 awaiting approval'],
    ],
    columns: [
      ['Item / asset', 'title'],
      ['Category / location', 'subtitle'],
      ['Stock code', 'id'],
      ['Status', 'status'],
      ['Value', 'amount'],
    ],
    rows: [
      row(
        'INV-001',
        'Laptop computers',
        'ICT · Computer laboratory',
        'INV-001',
        'Active',
        '24 devices in service. 3 are awaiting repair. Asset custodian: ICT department.',
        'UGX 48.0M',
      ),
      row(
        'INV-014',
        'Science laboratory reagents',
        'Laboratory · Science block',
        'INV-014',
        'Needs review',
        'Current stock is below the minimum threshold. Reorder request is recommended.',
        'UGX 2.4M',
      ),
      row(
        'INV-026',
        'Student desks',
        'Furniture · Main store',
        'INV-026',
        'Active',
        '186 desks in stock. 12 issued to Senior 1 classrooms.',
        'UGX 18.6M',
      ),
      row(
        'PR-2026-08',
        'Library textbook replenishment',
        'Procurement · Supplier quote received',
        'PR-2026-08',
        'Pending',
        'Purchase request awaits budget-holder approval.',
        'UGX 4.8M',
      ),
    ],
    formFields: ['Item / asset name', 'Category', 'Quantity', 'Location', 'Supplier / source'],
  },
  library: {
    title: 'Library management',
    description: 'Manage the catalogue, circulation, reservations, returns and overdue items.',
    singular: 'library record',
    tabs: ['Catalogue', 'Issue & return', 'Reservations', 'Overdue items', 'Library reports'],
    stats: [
      ['8,420', 'Catalogue items', 'Books and resources'],
      ['1,284', 'Active borrowers', 'Student and staff'],
      ['126', 'Currently issued', 'Across 9 classes'],
      ['18', 'Overdue items', 'Follow-up required'],
    ],
    columns: [
      ['Book / resource', 'title'],
      ['Author / category', 'subtitle'],
      ['Accession no.', 'id'],
      ['Circulation', 'status'],
    ],
    rows: [
      row(
        'LIB-00821',
        'New Oxford Secondary Mathematics',
        'Textbook · Mathematics',
        'LIB-00821',
        'Active',
        '12 copies available. 4 copies currently issued. Shelf: MATH-02.',
      ),
      row(
        'LIB-00614',
        'Biology for Advanced Level',
        'Textbook · Biology',
        'LIB-00614',
        'Pending',
        'One copy reserved by Tendo Mutesi. Expected return: 5 January 2027.',
      ),
      row(
        'LIB-00409',
        'East African History Reader',
        'Reference · History',
        'LIB-00409',
        'Overdue',
        'Copy issued to Senior 5 learner. Return was due 22 December 2026.',
      ),
      row(
        'LIB-00902',
        'The River Between',
        'Literature · Fiction',
        'LIB-00902',
        'Active',
        '8 copies available. 3 copies currently issued. Shelf: LIT-01.',
      ),
    ],
    formFields: [
      'Book / resource title',
      'Author',
      'Category',
      'Accession number',
      'Number of copies',
    ],
  },
  transport: {
    title: 'Transport management',
    description:
      'Manage school routes, vehicles, drivers, learner allocations and transport charges.',
    singular: 'transport record',
    tabs: ['Routes', 'Vehicles', 'Drivers', 'Learner allocation', 'Transport fees'],
    stats: [
      ['12', 'Active routes', 'Across Kampala and Wakiso'],
      ['18', 'School vehicles', '16 operational'],
      ['624', 'Learners assigned', '48.6% of enrolment'],
      ['2', 'Route exceptions', 'Need attention'],
    ],
    columns: [
      ['Route / vehicle', 'title'],
      ['Driver / coverage', 'subtitle'],
      ['Route ID', 'id'],
      ['Operational status', 'status'],
    ],
    rows: [
      row(
        'RTE-001',
        'Ntinda – School',
        'Bus UBA 214K · 42 learners',
        'RTE-001',
        'Active',
        'Driver: Michael Ssebuufu. Morning departure 06:20. Afternoon departure 16:10.',
      ),
      row(
        'RTE-004',
        'Kira – School',
        'Bus UBB 081P · 38 learners',
        'RTE-004',
        'Active',
        'Driver: James Kato. Morning departure 06:35.',
      ),
      row(
        'RTE-008',
        'Entebbe Road – School',
        'Van UBE 441R · 14 learners',
        'RTE-008',
        'Needs review',
        'Route allocation exceeds the configured seat capacity by two learners.',
      ),
      row(
        'VEH-016',
        'Bus UBA 330C',
        'Maintenance · Inspection due',
        'VEH-016',
        'Pending',
        'Vehicle inspection is due before the next school term.',
      ),
    ],
    formFields: ['Route name', 'Vehicle registration', 'Driver', 'Pickup area', 'Capacity'],
  },
  boarding: {
    title: 'Boarding management',
    description:
      'Manage boarding houses, beds, allocations, check-ins, welfare and boarding charges.',
    singular: 'boarding record',
    tabs: ['Boarding overview', 'Houses & rooms', 'Bed allocation', 'Check-in / out', 'Welfare'],
    stats: [
      ['486', 'Boarding learners', '37.9% of enrolment'],
      ['512', 'Available beds', '26 vacancies'],
      ['8', 'House groups', 'Boys and girls'],
      ['5', 'Welfare follow-ups', 'Restricted access'],
    ],
    columns: [
      ['Learner / room', 'title'],
      ['House / class', 'subtitle'],
      ['Boarding ID', 'id'],
      ['Allocation', 'status'],
    ],
    rows: [
      row(
        'BRD-0214',
        'Daniel Mugisha',
        'Kintu House · Room K-12 · S.5',
        'BRD-0214',
        'Active',
        'Bed K-12-B. Parent contact verified. Boarding fee account linked.',
      ),
      row(
        'BRD-0198',
        'Miriam Atim',
        'Nambi House · Room N-04 · S.1',
        'BRD-0198',
        'Active',
        'Bed N-04-A. New boarder orientation completed.',
      ),
      row(
        'BRD-0181',
        'Frank Ssemanda',
        'Kintu House · Room K-09 · S.6',
        'BRD-0181',
        'Needs review',
        'Weekend leave request requires house-parent approval.',
      ),
      row(
        'BRD-0230',
        'Joel Kato',
        'Nambi House · Allocation pending',
        'BRD-0230',
        'Pending',
        'Admission accepted. Room and bed allocation not yet completed.',
      ),
    ],
    formFields: ['Learner name / ID', 'Boarding house', 'Room', 'Bed', 'Allocation date'],
  },
  family: {
    title: 'Family portal',
    description:
      'A connected view of children’s learning, attendance, fees and school communication.',
    singular: 'family item',
    tabs: ['My children', 'Attendance', 'Results', 'Fees & payments', 'Announcements', 'Documents'],
    stats: [
      ['2', 'Children enrolled', 'Both active'],
      ['96.4%', 'Attendance', 'Combined this term'],
      ['UGX 420K', 'Fee balance', 'Next due 15 Jan'],
      ['2', 'New updates', 'Since last visit'],
    ],
    columns: [
      ['Child / item', 'title'],
      ['Class / update', 'subtitle'],
      ['Reference', 'id'],
      ['Status', 'status'],
    ],
    rows: [
      row(
        'REN-2374',
        'Tendo Mutesi',
        'S.2 West · Attendance 97.1%',
        'REN-2374',
        'Active',
        'Latest result average: 82.4%. No outstanding library items.',
      ),
      row(
        'REN-2369',
        'Mirembe Mutesi',
        'S.5 North · Attendance 95.7%',
        'REN-2369',
        'Active',
        'Latest result average: 78.6%. Parent meeting scheduled Friday.',
      ),
      row(
        'INV-2411',
        'Term III fee statement',
        'Both children · Updated 28 Dec',
        'INV-2411',
        'Pending',
        'Combined balance: UGX 420,000.',
      ),
    ],
    formFields: ['Message subject', 'Child', 'Message'],
  },
  learning: {
    title: 'Student learning space',
    description: 'A personal learning workspace for timetable, assignments, results and resources.',
    singular: 'learning item',
    tabs: ['My timetable', 'Assignments', 'My results', 'Attendance', 'Resources', 'Announcements'],
    stats: [
      ['97.1%', 'Attendance', 'This term'],
      ['3', 'Assignments due', '1 due today'],
      ['82.4%', 'Latest average', '+4.2% this term'],
      ['4', 'Lessons today', 'Next: Mathematics'],
    ],
    columns: [
      ['Learning activity', 'title'],
      ['Subject / due date', 'subtitle'],
      ['Reference', 'id'],
      ['Progress', 'status'],
    ],
    rows: [
      row(
        'ASN-104',
        'Ecology worksheet',
        'Biology · Due today, 4:00 PM',
        'ASN-104',
        'Pending',
        'Complete questions 1–8 and upload the worksheet before 4:00 PM.',
      ),
      row(
        'ASN-099',
        'Source analysis',
        'History · Due tomorrow',
        'ASN-099',
        'Needs review',
        'Draft saved. Add citations and submit final response.',
      ),
      row(
        'ASN-095',
        'Algebra practice',
        'Mathematics · Submitted 27 Dec',
        'ASN-095',
        'Completed',
        'Marked 18/20. Teacher feedback: show working for question 6.',
      ),
      row(
        'RES-021',
        'Chapter 6 reading',
        'Biology · Learning resource',
        'RES-021',
        'Active',
        'Read pages 84–102 before the next Biology lesson.',
      ),
    ],
    formFields: ['Activity title', 'Subject', 'Due date', 'Instructions'],
  },

  assignments: {
    title: 'Assignments & submissions',
    description:
      'Create classwork, distribute assignments, track learner submissions and review teacher feedback.',
    singular: 'assignment',
    tabs: ['Assignments', 'Submission tracking', 'Review queue', 'Assignment types'],
    stats: [
      ['38', 'Active assignments', 'Across 12 subjects'],
      ['1,046', 'Expected submissions', 'Current term'],
      ['912', 'Submitted', '87.2% completion'],
      ['24', 'Awaiting review', 'Across 6 teachers'],
    ],
    columns: [
      ['Assignment', 'title'],
      ['Class / subject', 'subtitle'],
      ['Reference', 'id'],
      ['Workflow', 'status'],
    ],
    rows: [
      row(
        'ASN-104',
        'Ecology field report',
        'S.4 North · Biology · Due 5 Jan',
        'Agnes Nanyonga · 29 Dec',
        'Pending',
        'Learners submit a field report with observations, labelled diagrams and a short conclusion. 31 of 38 learners have submitted.',
      ),
      row(
        'ASN-101',
        'Linear equations practice',
        'S.2 West · Mathematics · Due 3 Jan',
        'James Okello · 28 Dec',
        'Needs review',
        'Twenty-nine submissions received. Six are awaiting teacher feedback and four are not yet submitted.',
      ),
      row(
        'ASN-098',
        'Source analysis exercise',
        'S.3 East · History · Due 2 Jan',
        'Mary Achieng · 27 Dec',
        'Completed',
        'All 42 learners submitted. Teacher review is complete and feedback has been released.',
      ),
      row(
        'ATY-006',
        'Practical worksheet',
        'Reusable assignment type · Science',
        'Academic office · 20 Dec',
        'Active',
        'Template for practical work, evidence upload, teacher comments and rubric-based review.',
      ),
    ],
    formFields: [
      'Assignment title',
      'Class / stream',
      'Subject',
      'Issue date',
      'Due date',
      'Instructions',
    ],
  },
  activities: {
    title: 'Student activities',
    description:
      'Coordinate co-curricular activities, clubs, events and learner participation records.',
    singular: 'activity',
    tabs: ['Activities', 'Activity types', 'Participation', 'Calendar'],
    stats: [
      ['16', 'Active activities', 'Across 8 categories'],
      ['428', 'Learner memberships', 'Current academic year'],
      ['32', 'Upcoming events', 'Next 30 days'],
      ['11', 'Participation reviews', 'Awaiting staff confirmation'],
    ],
    columns: [
      ['Activity / event', 'title'],
      ['Category / coordinator', 'subtitle'],
      ['Reference', 'id'],
      ['Status', 'status'],
    ],
    rows: [
      row(
        'ACT-021',
        'Debate and public speaking',
        'Clubs · Robert Kizito',
        'Every Wednesday · Main hall',
        'Active',
        'Weekly debate club for registered learners. Participation is recorded by session and coordinator.',
      ),
      row(
        'ACT-018',
        'Inter-house athletics',
        'Sports · Peter Ssemanda',
        '24 Jan 2027 · School grounds',
        'Pending',
        'Event plan is awaiting approval. House lists and medical notes are being checked.',
      ),
      row(
        'ACT-015',
        'Science innovation fair',
        'Academic enrichment · Agnes Nanyonga',
        '12 Feb 2027 · Science block',
        'Draft',
        'Learners will register projects, supervisors and equipment requirements.',
      ),
      row(
        'ATY-003',
        'Club membership',
        'Activity type · Co-curricular',
        'Configured by school',
        'Active',
        'Reusable activity type for clubs, societies and recurring learner participation.',
      ),
    ],
    formFields: [
      'Activity name',
      'Activity type',
      'Coordinator',
      'Start date',
      'Venue',
      'Description',
    ],
  },
  classrooms: {
    title: 'Classrooms & facilities',
    description: 'Manage teaching rooms, facilities, capacity, room allocation and school assets.',
    singular: 'facility record',
    tabs: ['Rooms', 'Facilities', 'Assets', 'Utilisation'],
    stats: [
      ['42', 'Teaching rooms', 'Across 4 blocks'],
      ['3,180', 'Total room capacity', 'Configured seating'],
      ['8', 'Facilities', 'Labs, hall and library'],
      ['2', 'Allocation conflicts', 'Require review'],
    ],
    columns: [
      ['Room / facility', 'title'],
      ['Block / capacity', 'subtitle'],
      ['Reference', 'id'],
      ['Availability', 'status'],
    ],
    rows: [
      row(
        'ROOM-014',
        'Science laboratory 1',
        'Science block · Capacity 40',
        'Updated 22 Dec',
        'Active',
        'Equipped for chemistry and biology practicals. Safety inspection recorded for Term III.',
      ),
      row(
        'ROOM-009',
        'Main hall',
        'Administration block · Capacity 420',
        'Updated 18 Dec',
        'Active',
        'Shared facility used for assemblies, examinations and approved school events.',
      ),
      row(
        'FAC-004',
        'Computer laboratory',
        'ICT block · 32 workstations',
        'Facility register',
        'Needs review',
        'Four workstations are awaiting maintenance before the next practical session.',
      ),
      row(
        'AST-112',
        'Projector · Main hall',
        'Audio visual asset · Asset register',
        'Asset tag GHC-AV-112',
        'Pending',
        'Asset is awaiting a condition check after the end-of-term event.',
      ),
    ],
    formFields: [
      'Room / facility name',
      'Facility type',
      'Block / location',
      'Capacity',
      'Availability',
      'Notes',
    ],
  },
  guardians: {
    title: 'Parents & guardians',
    description:
      'Maintain guardian identities, verified contacts and explicit relationships to enrolled learners.',
    singular: 'guardian record',
    tabs: ['Guardian directory', 'Relationships', 'Contact preferences'],
    stats: [
      ['1,102', 'Guardian profiles', 'Linked to active learners'],
      ['1,284', 'Learner relationships', 'Primary and secondary contacts'],
      ['18', 'Contacts to verify', 'Phone or email updates'],
      ['6', 'Relationship reviews', 'Require registrar attention'],
    ],
    columns: [
      ['Parent / guardian', 'title'],
      ['Learner relationship', 'subtitle'],
      ['Reference', 'id'],
      ['Contact status', 'status'],
    ],
    rows: [
      row(
        'GUA-0182',
        'Sarah Nambasa',
        'Mother · Amina Nambasa (REN-2401)',
        'Primary contact · +256 772 410 820',
        'Active',
        'Primary guardian contact for Amina. Receives approved academic, attendance and fee notifications.',
      ),
      row(
        'GUA-0174',
        'Peter Ochieng',
        'Father · Brian Ochieng (REN-2388)',
        'Primary contact · +256 701 228 440',
        'Active',
        'Identity and contact details verified by the registrar on 12 December.',
      ),
      row(
        'GUA-0168',
        'Grace Ayaa',
        'Mother · Cynthia Ayaa (REN-2374)',
        'Contact verification pending',
        'Needs review',
        'Relationship is recorded. Updated phone number requires verification before notifications resume.',
      ),
      row(
        'REL-0091',
        'Mutesi family relationship',
        'Two learners · Shared household',
        'Relationship review · Registrar',
        'Pending',
        'One guardian is linked to two learners. Access is scoped to the authorised relationship.',
      ),
    ],
    formFields: [
      'Guardian full name',
      'Relationship to learner',
      'Learner ID',
      'Phone number',
      'Email address',
      'Preferred contact channel',
    ],
  },
}

function resolveDomain(role: RoleId, view: string): Domain {
  const label = view.toLowerCase()
  if (role === 'platform') return 'platform'
  if (label.includes('approval')) return 'approvals'
  if (role === 'parent') return 'family'
  if (role === 'student') return 'learning'
  if (role === 'registrar' && label.includes('class allocation')) return 'students'
  if (label.includes('guardian') || label.includes('parent record')) return 'guardians'
  if (label.includes('assignment') || label.includes('submission')) return 'assignments'
  if (label.includes('activity') || label.includes('club') || label.includes('participation'))
    return 'activities'
  if (
    label.includes('classroom') ||
    label.includes('facility') ||
    label.includes('room allocation')
  )
    return 'classrooms'
  if (label.includes('admission') || label.includes('application') || label.includes('enrol'))
    return 'admissions'
  if (role === 'bursar' && label.includes('student balance')) return 'finance'
  if (
    label.includes('student') ||
    label.includes('child') ||
    label.includes('document') ||
    label.includes('record') ||
    label.includes('import')
  )
    return 'students'
  if (label.includes('inventory') || label.includes('procurement') || label.includes('stock'))
    return 'inventory'
  if (label.includes('library') || label.includes('book')) return 'library'
  if (label.includes('transport') || label.includes('route') || label.includes('vehicle'))
    return 'transport'
  if (label.includes('boarding') || label.includes('house') || label.includes('bed allocation'))
    return 'boarding'
  if (label.includes('staff') || label.includes('leave') || label.includes('payroll'))
    return 'staff'
  if (label.includes('attendance') || label.includes('register')) return 'attendance'
  if (
    label.includes('exam') ||
    label.includes('mark') ||
    label.includes('result') ||
    label.includes('grade') ||
    label.includes('report card')
  )
    return 'exams'
  if (
    label.includes('finance') ||
    label.includes('fee') ||
    label.includes('payment') ||
    label.includes('invoice') ||
    label.includes('expense') ||
    label.includes('reconcil')
  )
    return 'finance'
  if (
    label.includes('announcement') ||
    label.includes('message') ||
    label.includes('notification') ||
    label.includes('communication')
  )
    return 'communications'
  if (label.includes('report') || label.includes('analytics')) return 'reports'
  if (label.includes('learning')) return 'learning'
  if (
    label.includes('academic') ||
    label.includes('class') ||
    label.includes('subject') ||
    label.includes('timetable') ||
    label.includes('assignment') ||
    label.includes('resource')
  )
    return role === 'teacher' ? 'learning' : 'academics'
  if (
    label.includes('setting') ||
    label.includes('profile') ||
    label.includes('user') ||
    label.includes('role') ||
    label.includes('module')
  )
    return 'settings'
  return 'school'
}

function statusClass(status: RecordRow['status']) {
  if (status === 'Active' || status === 'Completed') return 'module-status good'
  if (status === 'Pending' || status === 'Draft') return 'module-status pending'
  if (status === 'Overdue' || status === 'Suspended') return 'module-status danger'
  return 'module-status review'
}

type DemoGuardian = {
  id: string
  name: string
  relationship: string
  phone: string
  academic: boolean
  finance: boolean
  primary: boolean
}

type DemoEnrolment = {
  id: string
  year: string
  className: string
  startDate: string
  endDate: string
  state: 'Current' | 'Completed' | 'Proposed'
}

function StudentRecordWorkflow({
  tab,
  onNotice,
}: {
  tab: string
  onNotice: (message: string) => void
}) {
  const learners = [
    {
      name: 'Amina Nambasa',
      id: 'REN-2401',
      admission: 'ADM-2024-018',
      current: 'Senior 3 North',
      attendance: '96%',
      average: '78.4%',
      dob: '2010-04-12',
      sex: 'Female',
      admissionDate: '2024-02-05',
      status: 'Enrolled',
    },
    {
      name: 'Brian Ochieng',
      id: 'REN-2388',
      admission: 'ADM-2025-044',
      current: 'Senior 3 East',
      attendance: '91%',
      average: '64.2%',
      dob: '2011-08-23',
      sex: 'Male',
      admissionDate: '2025-02-03',
      status: 'Enrolled',
    },
    {
      name: 'Cynthia Ayaa',
      id: 'REN-2374',
      admission: 'ADM-2025-061',
      current: 'Senior 2 West',
      attendance: '88%',
      average: '81.0%',
      dob: '2012-01-17',
      sex: 'Female',
      admissionDate: '2025-02-03',
      status: 'Enrolled',
    },
  ] as const
  const [selectedLearner, setSelectedLearner] = useState<string>(learners[0].name)
  const learner = learners.find((item) => item.name === selectedLearner) ?? learners[0]
  const [lifecycleStatuses, setLifecycleStatuses] = useState<
    Record<string, StudentLifecycleStatus>
  >({
    'Amina Nambasa': 'enrolled',
    'Brian Ochieng': 'enrolled',
    'Cynthia Ayaa': 'enrolled',
  })
  const [nextLifecycleStatus, setNextLifecycleStatus] =
    useState<StudentLifecycleStatus>('withdrawn')
  const [lifecycleReason, setLifecycleReason] = useState('')
  const [leavingDate, setLeavingDate] = useState('')
  const [guardians, setGuardians] = useState<Record<string, DemoGuardian[]>>({
    'Amina Nambasa': [
      {
        id: 'GDN-1001',
        name: 'Sarah Nambasa',
        relationship: 'Mother',
        phone: '+256 772 100 201',
        academic: true,
        finance: true,
        primary: true,
      },
      {
        id: 'GDN-1002',
        name: 'John Nambasa',
        relationship: 'Father',
        phone: '+256 704 100 202',
        academic: false,
        finance: true,
        primary: false,
      },
    ],
    'Brian Ochieng': [
      {
        id: 'GDN-1003',
        name: 'Peter Ochieng',
        relationship: 'Father',
        phone: '+256 772 200 301',
        academic: true,
        finance: true,
        primary: true,
      },
    ],
    'Cynthia Ayaa': [
      {
        id: 'GDN-1004',
        name: 'Grace Ayaa',
        relationship: 'Mother',
        phone: '+256 704 300 401',
        academic: true,
        finance: false,
        primary: true,
      },
    ],
  })
  const [history, setHistory] = useState<Record<string, DemoEnrolment[]>>({
    'Amina Nambasa': [
      {
        id: 'ENR-2401-24',
        year: '2024',
        className: 'Senior 1 North',
        startDate: '2024-02-05',
        endDate: '2024-11-29',
        state: 'Completed',
      },
      {
        id: 'ENR-2401-25',
        year: '2025',
        className: 'Senior 2 North',
        startDate: '2025-02-03',
        endDate: '2025-11-28',
        state: 'Completed',
      },
      {
        id: 'ENR-2401-26',
        year: '2026',
        className: 'Senior 3 North',
        startDate: '2026-02-02',
        endDate: '',
        state: 'Current',
      },
    ],
    'Brian Ochieng': [
      {
        id: 'ENR-2388-25',
        year: '2025',
        className: 'Senior 2 East',
        startDate: '2025-02-03',
        endDate: '2025-11-28',
        state: 'Completed',
      },
      {
        id: 'ENR-2388-26',
        year: '2026',
        className: 'Senior 3 East',
        startDate: '2026-02-02',
        endDate: '',
        state: 'Current',
      },
    ],
    'Cynthia Ayaa': [
      {
        id: 'ENR-2374-25',
        year: '2025',
        className: 'Senior 1 West',
        startDate: '2025-02-03',
        endDate: '2025-11-28',
        state: 'Completed',
      },
      {
        id: 'ENR-2374-26',
        year: '2026',
        className: 'Senior 2 West',
        startDate: '2026-02-02',
        endDate: '',
        state: 'Current',
      },
    ],
  })
  const [documentState, setDocumentState] = useState<Record<string, Record<string, string>>>({
    'Amina Nambasa': {
      'Birth certificate': 'Verified',
      'Previous school report': 'Verified',
      'Medical information': 'Missing',
      'Guardian consent': 'Pending',
    },
    'Brian Ochieng': {
      'Birth certificate': 'Verified',
      'Previous school report': 'Pending',
      'Medical information': 'Verified',
      'Guardian consent': 'Verified',
    },
    'Cynthia Ayaa': {
      'Birth certificate': 'Verified',
      'Previous school report': 'Verified',
      'Medical information': 'Verified',
      'Guardian consent': 'Pending',
    },
  })
  const [allocation, setAllocation] = useState('Senior 4 North')
  const [effectiveDate, setEffectiveDate] = useState('2027-02-01')
  const [allocationReason, setAllocationReason] = useState('Annual promotion')
  const [progressionDecision, setProgressionDecision] = useState('Promote')
  const [reviewReason, setReviewReason] = useState('')
  const [newGuardian, setNewGuardian] = useState({ name: '', relationship: 'Mother', phone: '' })
  const [newGuardianAcademic, setNewGuardianAcademic] = useState(true)
  const [newGuardianFinance, setNewGuardianFinance] = useState(true)
  const [newGuardianPrimary, setNewGuardianPrimary] = useState(false)
  const currentGuardians = guardians[selectedLearner] ?? []
  const currentHistory = history[selectedLearner] ?? []
  const currentDocuments = documentState[selectedLearner] ?? {}

  function saveGuardian(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = newGuardian.name.trim()
    const phone = newGuardian.phone.trim()
    if (!name || !phone) {
      onNotice('Enter the guardian name and contact number.')
      return
    }
    if (currentGuardians.some((item) => item.phone === phone)) {
      onNotice('This guardian contact is already linked to the selected learner.')
      return
    }
    const existingLinks = newGuardianPrimary
      ? currentGuardians.map((item) => ({ ...item, primary: false }))
      : currentGuardians
    const next = [
      ...existingLinks,
      {
        id: 'GDN-' + String(Date.now()).slice(-6),
        name,
        relationship: newGuardian.relationship,
        phone,
        academic: newGuardianAcademic,
        finance: newGuardianFinance,
        primary: newGuardianPrimary || currentGuardians.length === 0,
      },
    ]
    if (next.filter((item) => item.primary).length > 1) {
      onNotice(
        'Only one guardian can be the primary contact. Change the existing primary contact first.',
      )
      return
    }
    setGuardians((current) => ({ ...current, [selectedLearner]: next }))
    setNewGuardian({ name: '', relationship: 'Mother', phone: '' })
    onNotice('Guardian linked in this preview only. Communication preferences were kept separate.')
  }

  function saveAllocation() {
    const parsedEffectiveDate = new Date(effectiveDate + 'T00:00:00')
    const currentPlacement = currentHistory.find((item) => item.state === 'Current')
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(effectiveDate) ||
      Number.isNaN(parsedEffectiveDate.getTime()) ||
      parsedEffectiveDate.toISOString().slice(0, 10) !== effectiveDate ||
      !allocationReason.trim()
    ) {
      onNotice('Enter a valid effective date and reason before submitting the proposed placement.')
      return
    }
    if (currentPlacement && effectiveDate <= currentPlacement.startDate) {
      onNotice('The proposed placement must start after the current placement began.')
      return
    }
    const placementYear = effectiveDate.slice(0, 4)
    if (currentHistory.some((item) => item.state === 'Proposed' && item.year === placementYear)) {
      onNotice(
        'This learner already has a proposed placement for ' +
          placementYear +
          '. Review or resolve it before creating another.',
      )
      return
    }
    const next: DemoEnrolment = {
      id: 'ENR-' + learner.id + '-' + placementYear.slice(-2),
      year: placementYear,
      className: allocation,
      startDate: effectiveDate,
      endDate: '',
      state: 'Proposed',
    }
    setHistory((current) => ({ ...current, [selectedLearner]: [...currentHistory, next] }))
    onNotice(
      learner.name +
        ' proposed for ' +
        allocation +
        '. The previous placement was retained; registrar approval is still required.',
    )
  }

  const title = tab === 'Profiles' ? 'Student profile' : tab
  return (
    <section className="workflow-panel student-lifecycle-workflow">
      <div className="workflow-heading">
        <div>
          <span className="module-eyebrow">STUDENT RECORD WORKFLOW / PREVIEW</span>
          <h2>
            {title}: {learner.name}
          </h2>
          <p>
            {learner.id} · Admission reference {learner.admission} ·{' '}
            {lifecycleStatuses[selectedLearner]}
          </p>
        </div>
        <span className="workflow-count">
          {tab === 'Progression' ? '2027 cycle' : 'School-scoped demo record'}
        </span>
      </div>

      <div className="workflow-form-grid">
        <label>
          Select learner
          <select
            value={selectedLearner}
            onChange={(event) => setSelectedLearner(event.target.value)}
          >
            {learners.map((item) => (
              <option key={item.id} value={item.name}>
                {item.name} · {item.id}
              </option>
            ))}
          </select>
        </label>
        {tab === 'Profiles' && (
          <label>
            Generated student number
            <input value={learner.id} readOnly />
          </label>
        )}
      </div>

      {tab === 'Profiles' && (
        <>
          <div className="student-profile-grid">
            <article>
              <span>Current class</span>
              <strong>{learner.current}</strong>
            </article>
            <article>
              <span>Attendance this year</span>
              <strong>{learner.attendance}</strong>
            </article>
            <article>
              <span>Academic average</span>
              <strong>{learner.average}</strong>
            </article>
            <article>
              <span>Linked guardians</span>
              <strong>{currentGuardians.length}</strong>
            </article>
          </div>
          <div className="workflow-form-grid">
            <label>
              Full name
              <input value={learner.name} readOnly />
            </label>
            <label>
              Date of birth
              <input type="date" value={learner.dob} readOnly />
            </label>
            <label>
              Sex
              <input value={learner.sex} readOnly />
            </label>
            <label>
              Admission date
              <input type="date" value={learner.admissionDate} readOnly />
            </label>
            <label>
              Admission number
              <input value={learner.admission} readOnly />
            </label>
            <label>
              Lifecycle status
              <input value={lifecycleStatuses[selectedLearner]} readOnly />
            </label>
          </div>
          <div className="student-status-transition">
            <h3>Lifecycle status transition</h3>
            <div className="workflow-form-grid">
              <label>
                New status
                <select
                  value={nextLifecycleStatus}
                  onChange={(event) =>
                    setNextLifecycleStatus(event.target.value as StudentLifecycleStatus)
                  }
                >
                  <option value="applicant">Applicant</option>
                  <option value="admitted">Admitted</option>
                  <option value="enrolled">Enrolled</option>
                  <option value="withdrawn">Withdrawn</option>
                  <option value="graduated">Graduated</option>
                  <option value="archived">Archived</option>
                </select>
              </label>
              {['withdrawn', 'graduated'].includes(nextLifecycleStatus) && (
                <label>
                  Leaving date
                  <input
                    type="date"
                    value={leavingDate}
                    onChange={(event) => setLeavingDate(event.target.value)}
                  />
                </label>
              )}
              <label>
                Reason for change
                <input
                  value={lifecycleReason}
                  onChange={(event) => setLifecycleReason(event.target.value)}
                  placeholder="Required audit reason"
                />
              </label>
            </div>
            <button
              className="module-button primary"
              onClick={() => {
                const current = lifecycleStatuses[selectedLearner]
                if (!current) onNotice('Select a learner with a valid lifecycle status.')
                else if (!lifecycleReason.trim())
                  onNotice('A reason is required for a lifecycle status change.')
                else if (!canTransitionStudentStatus(current, nextLifecycleStatus))
                  onNotice(
                    'This lifecycle transition is not permitted: ' +
                      current +
                      ' → ' +
                      nextLifecycleStatus +
                      '.',
                  )
                else if (['withdrawn', 'graduated'].includes(nextLifecycleStatus) && !leavingDate)
                  onNotice('A leaving date is required when withdrawing or graduating a learner.')
                else if (leavingDate && leavingDate < learner.admissionDate)
                  onNotice('Leaving date cannot be before the learner admission date.')
                else {
                  setLifecycleStatuses((state) => ({
                    ...state,
                    [selectedLearner]: nextLifecycleStatus,
                  }))
                  onNotice(
                    'Preview status changed to ' +
                      nextLifecycleStatus +
                      '. A live workflow must record actor, reason, timestamp and approval where required.',
                  )
                  setLifecycleReason('')
                  setLeavingDate('')
                }
              }}
            >
              Validate and apply preview transition
            </button>
          </div>
          <div className="workflow-checklist">
            <span>✓ Immutable generated student number: {learner.id}</span>
            <span>✓ Student identity is separate from guardian and payer identities</span>
            <span>✓ Enrolment and class placement history is retained separately</span>
          </div>
        </>
      )}

      {tab === 'Guardians' && (
        <>
          <div className="student-guardian-list">
            {currentGuardians.map((guardian) => (
              <article key={guardian.id}>
                <div className="student-guardian-heading">
                  <div>
                    <strong>{guardian.name}</strong>
                    <small>
                      {guardian.relationship} · {guardian.id} · {guardian.phone}
                    </small>
                  </div>
                  {guardian.primary && <span className="student-primary-tag">Primary contact</span>}
                </div>
                <div className="student-consent-grid">
                  <label>
                    <input
                      type="checkbox"
                      checked={guardian.academic}
                      onChange={(event) =>
                        setGuardians((current) => ({
                          ...current,
                          [selectedLearner]: currentGuardians.map((item) =>
                            item.id === guardian.id
                              ? { ...item, academic: event.target.checked }
                              : item,
                          ),
                        }))
                      }
                    />{' '}
                    Academic updates
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={guardian.finance}
                      onChange={(event) =>
                        setGuardians((current) => ({
                          ...current,
                          [selectedLearner]: currentGuardians.map((item) =>
                            item.id === guardian.id
                              ? { ...item, finance: event.target.checked }
                              : item,
                          ),
                        }))
                      }
                    />{' '}
                    Finance updates
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={guardian.primary}
                      onChange={(event) =>
                        setGuardians((current) => ({
                          ...current,
                          [selectedLearner]: currentGuardians.map((item) => ({
                            ...item,
                            primary: item.id === guardian.id ? event.target.checked : false,
                          })),
                        }))
                      }
                    />{' '}
                    Primary contact
                  </label>
                </div>
              </article>
            ))}
          </div>
          <form className="student-guardian-form" onSubmit={saveGuardian}>
            <h3>Link another guardian</h3>
            <div className="workflow-form-grid">
              <label>
                Guardian full name
                <input
                  required
                  value={newGuardian.name}
                  onChange={(event) =>
                    setNewGuardian((current) => ({ ...current, name: event.target.value }))
                  }
                />
              </label>
              <label>
                Relationship
                <select
                  value={newGuardian.relationship}
                  onChange={(event) =>
                    setNewGuardian((current) => ({ ...current, relationship: event.target.value }))
                  }
                >
                  <option>Mother</option>
                  <option>Father</option>
                  <option>Guardian</option>
                  <option>Grandparent</option>
                  <option>Other</option>
                </select>
              </label>
              <label>
                Contact number
                <input
                  required
                  type="tel"
                  value={newGuardian.phone}
                  onChange={(event) =>
                    setNewGuardian((current) => ({ ...current, phone: event.target.value }))
                  }
                  placeholder="+256..."
                />
              </label>
            </div>
            <div className="student-consent-grid">
              <label>
                <input
                  type="checkbox"
                  checked={newGuardianAcademic}
                  onChange={(event) => setNewGuardianAcademic(event.target.checked)}
                />{' '}
                Academic updates
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={newGuardianFinance}
                  onChange={(event) => setNewGuardianFinance(event.target.checked)}
                />{' '}
                Finance updates
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={newGuardianPrimary}
                  onChange={(event) => setNewGuardianPrimary(event.target.checked)}
                />{' '}
                Make primary contact
              </label>
            </div>
            <button className="module-button primary" type="submit">
              Link guardian
            </button>
          </form>
          <p className="student-workflow-hint">
            Academic and finance communication preferences are independent. Guardian links do not
            grant unrestricted access to learner records.
          </p>
        </>
      )}

      {tab === 'Enrolment' && (
        <>
          <div className="workflow-checklist">
            <span>✓ Admission date recorded: {learner.admissionDate}</span>
            <span>✓ Student number generated by the school counter: {learner.id}</span>
            <span>✓ Guardian links: {currentGuardians.length}</span>
            <span>
              {Object.values(currentDocuments).includes('Missing') ||
              Object.values(currentDocuments).includes('Pending')
                ? '! Some admission documents still require review'
                : '✓ Required documents verified'}
            </span>
          </div>
          <div className="student-history-list">
            <h3>Enrolment history</h3>
            {currentHistory.map((item) => (
              <article key={item.id}>
                <div>
                  <strong>
                    {item.year} · {item.className}
                  </strong>
                  <small>
                    {item.startDate} {item.endDate ? 'to ' + item.endDate : 'to present'} ·{' '}
                    {item.id}
                  </small>
                </div>
                <span className={'student-enrolment-state ' + item.state.toLowerCase()}>
                  {item.state}
                </span>
              </article>
            ))}
          </div>
        </>
      )}

      {tab === 'Class allocation' && (
        <>
          <div className="student-history-list">
            <h3>Previous placements (preserved)</h3>
            {currentHistory.map((item) => (
              <article key={item.id}>
                <div>
                  <strong>
                    {item.year} · {item.className}
                  </strong>
                  <small>
                    {item.startDate} {item.endDate ? 'to ' + item.endDate : 'to present'} ·{' '}
                    {item.id}
                  </small>
                </div>
                <span className={'student-enrolment-state ' + item.state.toLowerCase()}>
                  {item.state}
                </span>
              </article>
            ))}
          </div>
          <div className="workflow-form-grid">
            <label>
              Proposed class / stream
              <select value={allocation} onChange={(event) => setAllocation(event.target.value)}>
                <option>Senior 4 North</option>
                <option>Senior 4 East</option>
                <option>Senior 4 West</option>
                <option>Senior 3 North</option>
                <option>Senior 3 East</option>
                <option>Senior 2 West</option>
              </select>
            </label>
            <label>
              Effective date
              <input
                type="date"
                value={effectiveDate}
                onChange={(event) => setEffectiveDate(event.target.value)}
              />
            </label>
            <label>
              Reason
              <input
                value={allocationReason}
                onChange={(event) => setAllocationReason(event.target.value)}
                placeholder="Promotion, transfer or correction"
              />
            </label>
          </div>
          <div className="workflow-footer">
            <span>
              A placement is dated and appended; previous academic-year records are not overwritten.
            </span>
            <button className="module-button primary" onClick={saveAllocation}>
              Propose class allocation
            </button>
          </div>
        </>
      )}

      {tab === 'Documents' && (
        <>
          <div className="workflow-checklist">
            {Object.entries(currentDocuments).map(([name, state]) => (
              <label className="workflow-document-row" key={name}>
                <span>{name}</span>
                <select
                  aria-label={name + ' verification status'}
                  value={state}
                  onChange={(event) =>
                    setDocumentState((current) => ({
                      ...current,
                      [selectedLearner]: { ...currentDocuments, [name]: event.target.value },
                    }))
                  }
                >
                  <option>Verified</option>
                  <option>Pending</option>
                  <option>Missing</option>
                  <option>Rejected</option>
                </select>
              </label>
            ))}
          </div>
          <div className="workflow-footer">
            <span>
              Document status is a preview only; private file storage and reviewer audit history are
              not connected.
            </span>
            <button
              className="module-button primary"
              onClick={() =>
                onNotice(
                  'Document checklist saved in this preview session only. No files were uploaded or verified.',
                )
              }
            >
              Save document checklist
            </button>
          </div>
        </>
      )}

      {tab === 'Progression' && (
        <>
          <div className="workflow-checklist">
            <span>Current placement: {learner.current}</span>
            <span>Attendance summary: {learner.attendance}</span>
            <span>Academic summary: {learner.average}</span>
            <span>! Final progression requires authorised academic review.</span>
          </div>
          <div className="workflow-form-grid">
            <label>
              Progression decision
              <select
                value={progressionDecision}
                onChange={(event) => setProgressionDecision(event.target.value)}
              >
                <option>Promote</option>
                <option>Repeat year</option>
                <option>Hold for review</option>
                <option>Transfer out</option>
                <option>Graduate</option>
              </select>
            </label>
            <label>
              Proposed next class
              <input value={allocation} onChange={(event) => setAllocation(event.target.value)} />
            </label>
            <label>
              Review reason
              <input
                value={reviewReason}
                onChange={(event) => setReviewReason(event.target.value)}
                placeholder="Record evidence and reason"
              />
            </label>
          </div>
          <div className="workflow-footer">
            <span>
              Progression is a recommendation, not an automatic change to enrolment or status.
            </span>
            <button
              className="module-button primary"
              onClick={() =>
                onNotice(
                  reviewReason.trim()
                    ? learner.name +
                        ': ' +
                        progressionDecision +
                        ' recommendation recorded for review.'
                    : 'Enter a reason before submitting the progression recommendation.',
                )
              }
            >
              Submit progression recommendation
            </button>
          </div>
        </>
      )}

      <div className="student-workflow-footer">
        <span>
          Preview environment · fictional sample records · changes are not saved to a school
          database.
        </span>
      </div>
    </section>
  )
}

function AcademicDeliveryWorkflow({
  tab,
  onNotice,
}: {
  tab: string
  onNotice: (message: string) => void
}) {
  const [week, setWeek] = useState('Week 3')
  const [teacher, setTeacher] = useState('Agnes Nanyonga')
  const [room, setRoom] = useState('Room 12')
  const [topic, setTopic] = useState('Quadratic equations')
  const [progress, setProgress] = useState('In progress')
  const periods = [
    {
      day: 'Monday',
      time: '08:00–08:40',
      subject: 'Mathematics',
      teacher: 'Agnes Nanyonga',
      room: 'Room 12',
      state: 'Confirmed',
    },
    {
      day: 'Monday',
      time: '08:40–09:20',
      subject: 'English',
      teacher: 'James Okello',
      room: 'Room 04',
      state: 'Confirmed',
    },
    {
      day: 'Tuesday',
      time: '10:20–11:00',
      subject: 'Physics',
      teacher: 'Mary Achieng',
      room: 'Lab 1',
      state: 'Conflict',
    },
    {
      day: 'Wednesday',
      time: '11:20–12:00',
      subject: 'Mathematics',
      teacher: 'Agnes Nanyonga',
      room: 'Room 12',
      state: 'Confirmed',
    },
  ]
  return (
    <section className="workflow-panel">
      <div className="workflow-heading">
        <div>
          <span className="module-eyebrow">
            {tab === 'Timetable' ? 'TIMETABLE BUILDER' : 'CURRICULUM DELIVERY'}
          </span>
          <h2>
            {tab === 'Timetable'
              ? 'Senior 4 North · Weekly schedule'
              : 'Senior 4 Mathematics · Scheme of work'}
          </h2>
          <p>
            {tab === 'Timetable'
              ? 'Review teacher, room and period allocations before publishing.'
              : 'Track planned topics, lesson delivery and syllabus coverage.'}
          </p>
        </div>
        <span className="workflow-count">
          {tab === 'Timetable' ? '1 clash flagged' : '68% syllabus covered'}
        </span>
      </div>
      {tab === 'Timetable' ? (
        <>
          <div className="workflow-form-grid">
            <label>
              Academic week
              <select value={week} onChange={(event) => setWeek(event.target.value)}>
                <option>Week 3</option>
                <option>Week 4</option>
                <option>Week 5</option>
              </select>
            </label>
            <label>
              Reassign teacher
              <select value={teacher} onChange={(event) => setTeacher(event.target.value)}>
                <option>Agnes Nanyonga</option>
                <option>James Okello</option>
                <option>Mary Achieng</option>
              </select>
            </label>
            <label>
              Room allocation
              <select value={room} onChange={(event) => setRoom(event.target.value)}>
                <option>Room 12</option>
                <option>Room 08</option>
                <option>Science Lab 1</option>
                <option>Science Lab 2</option>
              </select>
            </label>
          </div>
          <div className="workflow-checklist">
            {periods.map((period) => (
              <span key={period.day + period.time}>
                <b>
                  {period.day} · {period.time}
                </b>{' '}
                — {period.subject} · {period.teacher} · {period.room}{' '}
                <em>{period.state === 'Conflict' ? '⚠ Conflict' : '✓ Clear'}</em>
              </span>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="workflow-form-grid">
            <label>
              Current topic
              <input value={topic} onChange={(event) => setTopic(event.target.value)} />
            </label>
            <label>
              Delivery status
              <select value={progress} onChange={(event) => setProgress(event.target.value)}>
                <option>Not started</option>
                <option>In progress</option>
                <option>Completed</option>
                <option>Needs support</option>
              </select>
            </label>
          </div>
          <div className="workflow-checklist">
            <span>✓ Number systems and algebraic expressions · Completed</span>
            <span>✓ Linear equations and inequalities · Completed</span>
            <span>
              ◷ {topic} · {progress}
            </span>
            <span>○ Statistics and probability · Planned</span>
            <span>○ Geometry and trigonometry · Planned</span>
          </div>
        </>
      )}
      <div className="workflow-footer">
        <span>Changes remain drafts until authorised review.</span>
        <button
          className="module-button primary"
          onClick={() =>
            onNotice(
              tab === 'Timetable'
                ? 'Timetable draft for ' +
                    week +
                    ' saved with ' +
                    teacher +
                    ' and ' +
                    room +
                    '. Conflict review is still required.'
                : 'Scheme of work updated: ' + topic + ' marked ' + progress + ' in this preview.',
            )
          }
        >
          {tab === 'Timetable' ? 'Save timetable draft' : 'Update scheme of work'}
        </button>
      </div>
    </section>
  )
}

function AssessmentDesignWorkflow({
  tab,
  onNotice,
}: {
  tab: string
  onNotice: (message: string) => void
}) {
  const [planName, setPlanName] = useState('Term III Mathematics')
  const [weight, setWeight] = useState('40')
  const [criterion, setCriterion] = useState('Problem solving')
  const [level, setLevel] = useState('Proficient')
  return (
    <section className="workflow-panel">
      <div className="workflow-heading">
        <div>
          <span className="module-eyebrow">ASSESSMENT DESIGN</span>
          <h2>
            {tab === 'Assessment plans'
              ? 'Assessment plan builder'
              : tab === 'Rubrics'
                ? 'Competency rubric designer'
                : 'Grading scale configuration'}
          </h2>
          <p>
            {tab === 'Assessment plans'
              ? 'Define assessment components, weightings and evidence before marks entry.'
              : tab === 'Rubrics'
                ? 'Describe observable performance levels for consistent competency assessment.'
                : 'Configure school-approved grade bands and progression rules.'}
          </p>
        </div>
        <span className="workflow-count">
          {tab === 'Assessment plans'
            ? '100% total required'
            : tab === 'Rubrics'
              ? '4 performance levels'
              : 'School scale · Draft'}
        </span>
      </div>
      {tab === 'Assessment plans' ? (
        <div className="workflow-form-grid">
          <label>
            Plan name
            <input value={planName} onChange={(event) => setPlanName(event.target.value)} />
          </label>
          <label>
            Coursework weight (%)
            <input
              type="number"
              min="0"
              max="100"
              value={weight}
              onChange={(event) => setWeight(event.target.value)}
            />
          </label>
          <label>
            Examination weight (%)
            <input type="number" value={100 - Number(weight || 0)} readOnly />
          </label>
        </div>
      ) : tab === 'Rubrics' ? (
        <>
          <div className="workflow-form-grid">
            <label>
              Assessment criterion
              <input value={criterion} onChange={(event) => setCriterion(event.target.value)} />
            </label>
            <label>
              Performance level
              <select value={level} onChange={(event) => setLevel(event.target.value)}>
                <option>Beginning</option>
                <option>Developing</option>
                <option>Proficient</option>
                <option>Advanced</option>
              </select>
            </label>
          </div>
          <div className="workflow-checklist">
            <span>Advanced · Applies concepts independently and explains reasoning.</span>
            <span>Proficient · Solves familiar problems accurately with clear working.</span>
            <span>Developing · Demonstrates partial understanding with some support.</span>
            <span>Beginning · Requires guided support to identify key concepts.</span>
          </div>
        </>
      ) : (
        <div className="workflow-checklist">
          <span>A · 80–100 · Excellent mastery</span>
          <span>B · 70–79 · Very good achievement</span>
          <span>C · 60–69 · Good achievement</span>
          <span>D · 50–59 · Basic achievement</span>
          <span>E · 0–49 · Below expected standard</span>
        </div>
      )}
      <div className="workflow-footer">
        <span>Rubrics and grade scales require school approval before official use.</span>
        <button
          className="module-button primary"
          onClick={() =>
            onNotice(
              tab === 'Assessment plans'
                ? Number(weight) >= 0 && Number(weight) <= 100
                  ? planName +
                    ' saved as a draft with ' +
                    weight +
                    '% coursework and ' +
                    (100 - Number(weight)) +
                    '% examination.'
                  : 'Enter a valid coursework weight from 0 to 100.'
                : tab === 'Rubrics'
                  ? 'Rubric criterion "' + criterion + '" set to ' + level + ' in this preview.'
                  : 'Grading scale preview saved for authorised review.',
            )
          }
        >
          Save draft
        </button>
      </div>
    </section>
  )
}

function SpecializedWorkflow({
  domain,
  tab,
  onNotice,
}: {
  domain: Domain
  tab: string
  onNotice: (message: string) => void
}) {
  const [attendance, setAttendance] = useState<Record<string, string>>({
    Amina: 'Present',
    Brian: 'Present',
    Cynthia: 'Absent',
    Daniel: 'Present',
  })
  const [marks, setMarks] = useState<Record<string, string>>({
    Amina: '78',
    Brian: '64',
    Cynthia: '81',
    Daniel: '56',
  })
  const [markStates, setMarkStates] = useState<Record<string, MarkStatus>>({
    Amina: 'scored',
    Brian: 'scored',
    Cynthia: 'scored',
    Daniel: 'scored',
  })
  const [maximumMark, setMaximumMark] = useState('100')
  const csvInputRef = useRef<HTMLInputElement>(null)
  const [assessmentType, setAssessmentType] = useState('End of term examination')
  const [decision, setDecision] = useState('Approve publication')
  const [reason, setReason] = useState('')
  const [paymentRef, setPaymentRef] = useState('MM-982744')
  const [applicationStage, setApplicationStage] = useState('Shortlisted')
  const learnerRows = [
    { name: 'Amina Nambasa', id: 'REN-2401', key: 'Amina', className: 'S.4 North' },
    { name: 'Brian Ochieng', id: 'REN-2388', key: 'Brian', className: 'S.4 North' },
    { name: 'Cynthia Ayaa', id: 'REN-2374', key: 'Cynthia', className: 'S.4 North' },
    { name: 'Daniel Mugisha', id: 'REN-2369', key: 'Daniel', className: 'S.4 North' },
  ]
  const assessmentDefinition: AssessmentDefinition = {
    maxScore: Number(maximumMark),
    allowDecimalMarks: false,
    moderationRequired: true,
  }
  const rosterStudentIds = learnerRows.map((learner) => learner.id)
  const markEntries: MarkEntry[] = learnerRows.map((learner) => {
    const status = markStates[learner.key] ?? 'missing'
    const value = marks[learner.key] ?? ''
    if (status !== 'scored') return { studentId: learner.id, status }
    if (value.trim() === '') return { studentId: learner.id, status: 'missing' }
    return { studentId: learner.id, status: 'scored', score: Number(value) }
  })
  const markIssues = validateMarkEntries(assessmentDefinition, rosterStudentIds, markEntries)
  const markSummary = summarizeMarkEntries(assessmentDefinition, markEntries)
  const canSubmitMarks = canSubmitAssessment(assessmentDefinition, rosterStudentIds, markEntries)
  const invalidMarkIssues = markIssues.filter((issue) =>
    ['invalid_max_score', 'invalid_score', 'score_out_of_range', 'decimal_not_allowed'].includes(
      issue.code,
    ),
  )
  const missingMarkIssues = markIssues.filter((issue) =>
    ['missing_mark', 'missing_student'].includes(issue.code),
  )
  const issueStudentIds = new Set(markIssues.map((issue) => issue.studentId).filter(Boolean))

  if (domain === 'attendance' && (tab === 'Daily register' || tab === 'Lesson attendance')) {
    const present = Object.values(attendance).filter((value) => value === 'Present').length
    return (
      <section className="workflow-panel">
        <div className="workflow-heading">
          <div>
            <span className="module-eyebrow">LIVE REGISTER PREVIEW</span>
            <h2>{tab}: Senior 4 North</h2>
            <p>29 December 2026 · Morning session · Class teacher: Agnes Nanyonga</p>
          </div>
          <span className="workflow-count">{present} / 4 present</span>
        </div>
        <div className="workflow-register">
          {Object.entries(attendance).map(([name, value]) => (
            <div className="workflow-register-row" key={name}>
              <strong>
                {name === 'Amina'
                  ? 'Amina Nambasa'
                  : name === 'Brian'
                    ? 'Brian Ochieng'
                    : name === 'Cynthia'
                      ? 'Cynthia Ayaa'
                      : 'Daniel Mugisha'}
              </strong>
              <span className="workflow-muted">S.4 North</span>
              <select
                aria-label={name + ' attendance'}
                value={value}
                onChange={(event) =>
                  setAttendance((current) => ({ ...current, [name]: event.target.value }))
                }
              >
                <option>Present</option>
                <option>Absent</option>
                <option>Late</option>
                <option>Excused</option>
              </select>
            </div>
          ))}
        </div>
        <div className="workflow-footer">
          <span>Changes are held in this preview only.</span>
          <button
            className="module-button primary"
            onClick={() =>
              onNotice(
                'Attendance register preview submitted for review. No school record was changed.',
              )
            }
          >
            Submit register
          </button>
        </div>
      </section>
    )
  }

  if (domain === 'exams' && tab === 'Marks entry') {
    return (
      <section className="workflow-panel assessment-entry">
        <div className="workflow-heading">
          <div>
            <span className="module-eyebrow">TEACHER ASSESSMENT WORKSPACE</span>
            <h2>Enter class marks</h2>
            <p>Senior 4 North · Mathematics · Teacher: Agnes Nanyonga</p>
          </div>
          <span className="workflow-count">Draft · Not published</span>
        </div>
        <div className="assessment-context-grid">
          <label>
            Assessment
            <select
              value={assessmentType}
              onChange={(event) => setAssessmentType(event.target.value)}
            >
              <option>End of term examination</option>
              <option>Continuous assessment test</option>
              <option>Practical assessment</option>
              <option>Coursework</option>
            </select>
          </label>
          <label>
            Academic period
            <input value="2026 · Term III" readOnly />
          </label>
          <label>
            Maximum mark
            <input
              type="number"
              min="1"
              max="1000"
              value={maximumMark}
              onChange={(event) => setMaximumMark(event.target.value)}
            />
          </label>
          <label>
            Due date
            <input type="text" value="05 January 2027" readOnly />
          </label>
        </div>
        <div className="assessment-toolbar">
          <div>
            <strong>Class register</strong>
            <span>{learnerRows.length} learners · changes held in this draft</span>
          </div>
          <div className="assessment-toolbar-actions">
            <span className="assessment-save-state">
              <i /> Draft changes
            </span>
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              aria-label="Import marks CSV"
              hidden
              onChange={async (event) => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (!file) return
                if (file.size > 1024 * 1024) {
                  onNotice('CSV import failed: the file must be 1 MB or smaller.')
                  return
                }

                try {
                  const lines = (await file.text())
                    .replace(/^\uFEFF/, '')
                    .trim()
                    .split(/\r?\n/)
                  const header = lines
                    .shift()
                    ?.split(',')
                    .map((value) => value.trim().toLowerCase())
                  if (
                    !header ||
                    !header.includes('student_id') ||
                    !header.includes('score') ||
                    !header.includes('status')
                  ) {
                    onNotice(
                      'CSV import failed: use the template columns student_id, score, status.',
                    )
                    return
                  }

                  const idIndex = header.indexOf('student_id')
                  const scoreIndex = header.indexOf('score')
                  const statusIndex = header.indexOf('status')
                  const nextMarks = { ...marks }
                  const nextStates = { ...markStates }
                  const seen = new Set<string>()
                  const learnerById = new Map(
                    learnerRows.map((learner) => [learner.id, learner] as const),
                  )
                  let imported = 0

                  for (const [lineIndex, line] of lines.entries()) {
                    if (!line.trim()) continue
                    const cells = line.split(',').map((value) => value.trim())
                    const studentId = cells[idIndex] ?? ''
                    const learner = learnerById.get(studentId)
                    if (!learner) {
                      onNotice(
                        'CSV import failed on row ' +
                          (lineIndex + 2) +
                          ': unknown student ID ' +
                          studentId +
                          '.',
                      )
                      return
                    }
                    if (seen.has(studentId)) {
                      onNotice('CSV import failed: duplicate student ID ' + studentId + '.')
                      return
                    }
                    seen.add(studentId)

                    const rawScore = cells[scoreIndex] ?? ''
                    const rawStatus = (cells[statusIndex] ?? '').toLowerCase()
                    const status = rawStatus || (rawScore ? 'scored' : 'missing')
                    if (!['scored', 'absent', 'exempt', 'missing'].includes(status)) {
                      onNotice(
                        'CSV import failed on row ' + (lineIndex + 2) + ': unsupported status.',
                      )
                      return
                    }
                    if (status === 'scored' && (!rawScore || !Number.isFinite(Number(rawScore)))) {
                      onNotice(
                        'CSV import failed on row ' +
                          (lineIndex + 2) +
                          ': scored entries need a numeric mark.',
                      )
                      return
                    }

                    nextStates[learner.key] = status as MarkStatus
                    nextMarks[learner.key] = status === 'scored' ? rawScore : ''
                    imported += 1
                  }

                  setMarks(nextMarks)
                  setMarkStates(nextStates)
                  onNotice(
                    imported +
                      ' learner mark row(s) imported into this unsaved draft. Review validation before submission.',
                  )
                } catch {
                  onNotice(
                    'CSV import failed. Check that the file is a readable CSV and try again.',
                  )
                }
              }}
            />
            <button
              className="module-button secondary"
              onClick={() => csvInputRef.current?.click()}
            >
              Import CSV
            </button>
            <button
              className="module-button secondary"
              onClick={() => {
                const csv = [
                  'student_id,score,status',
                  ...learnerRows.map((learner) => learner.id + ',,missing'),
                ].join('\n')
                const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
                const link = document.createElement('a')
                link.href = url
                link.download = 'rendo-marks-template.csv'
                link.click()
                URL.revokeObjectURL(url)
              }}
            >
              Download template
            </button>
          </div>
        </div>
        <div className="assessment-grid-wrap">
          <table className="assessment-grid">
            <thead>
              <tr>
                <th>Learner</th>
                <th>Student ID</th>
                <th>Mark / {maximumMark || '—'}</th>
                <th>Entry status</th>
                <th>Grade</th>
              </tr>
            </thead>
            <tbody>
              {learnerRows.map((learner, index) => {
                const value = marks[learner.key] ?? ''
                const state = markStates[learner.key] ?? 'scored'
                const score = Number(value)
                const percentage =
                  Number.isFinite(score) && Number(maximumMark) > 0
                    ? (score / Number(maximumMark)) * 100
                    : -1
                const grade =
                  state !== 'scored' || value === '' || percentage < 0 || percentage > 100
                    ? '—'
                    : percentage >= 80
                      ? 'A'
                      : percentage >= 70
                        ? 'B'
                        : percentage >= 60
                          ? 'C'
                          : percentage >= 50
                            ? 'D'
                            : 'E'
                return (
                  <tr key={learner.id}>
                    <td>
                      <div className="assessment-learner">
                        <span>{String(index + 1).padStart(2, '0')}</span>
                        <strong>{learner.name}</strong>
                      </div>
                    </td>
                    <td className="module-reference">{learner.id}</td>
                    <td>
                      <input
                        className="assessment-mark-input"
                        aria-label={'Mark for ' + learner.name}
                        data-mark-input="true"
                        aria-invalid={issueStudentIds.has(learner.id)}
                        type="number"
                        min="0"
                        max={maximumMark}
                        step="1"
                        value={state === 'scored' ? value : ''}
                        disabled={state !== 'scored'}
                        placeholder="—"
                        onChange={(event) =>
                          setMarks((current) => ({ ...current, [learner.key]: event.target.value }))
                        }
                        onKeyDown={(event) => {
                          if (event.key !== 'Enter') return
                          event.preventDefault()
                          const inputs = Array.from(
                            document.querySelectorAll<HTMLInputElement>(
                              '[data-mark-input="true"]:not(:disabled)',
                            ),
                          )
                          const currentIndex = inputs.indexOf(event.currentTarget)
                          inputs[currentIndex + 1]?.focus()
                        }}
                      />
                    </td>
                    <td>
                      <select
                        className="assessment-state-select"
                        aria-label={'Entry status for ' + learner.name}
                        value={state}
                        onChange={(event) =>
                          setMarkStates((current) => ({
                            ...current,
                            [learner.key]: event.target.value as MarkStatus,
                          }))
                        }
                      >
                        <option value="scored">Marked</option>
                        <option value="absent">Absent</option>
                        <option value="exempt">Exempt</option>
                        <option value="missing">Missing</option>
                      </select>
                    </td>
                    <td>
                      <span className="assessment-grade">{grade}</span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div className="assessment-summary">
          <div>
            <span>Class average</span>
            <strong>
              {markSummary.averageScore === null ? '—' : markSummary.averageScore.toFixed(1)} /{' '}
              {maximumMark || '—'}
            </strong>
          </div>
          <div>
            <span>Marks entered</span>
            <strong>
              {markSummary.scored} / {learnerRows.length}
            </strong>
          </div>
          <div>
            <span>Missing entries</span>
            <strong className={missingMarkIssues.length ? 'has-warning' : ''}>
              {missingMarkIssues.length}
            </strong>
          </div>
          <div>
            <span>Validation errors</span>
            <strong className={invalidMarkIssues.length ? 'has-warning' : ''}>
              {invalidMarkIssues.length}
            </strong>
          </div>
        </div>
        {markIssues.length > 0 && (
          <div className="assessment-validation" role="status">
            <strong>Before you submit</strong>
            {invalidMarkIssues.length > 0 && (
              <span>{invalidMarkIssues.map((issue) => issue.message).join(' ')}</span>
            )}
            {missingMarkIssues.length > 0 && (
              <span>
                {missingMarkIssues.length} learner entry issue(s) remain. Record a valid mark, or
                explicitly select Absent or Exempt where appropriate.
              </span>
            )}
          </div>
        )}
        <div className="workflow-footer">
          <span>
            Absent, exempt, missing and zero are treated as different outcomes. Results stay
            unpublished until review.
          </span>
          <button
            className="module-button primary"
            disabled={!canSubmitMarks}
            onClick={() =>
              onNotice(
                'Demo marks submitted to the review queue. This preview does not save official school results.',
              )
            }
          >
            Submit for review
          </button>
        </div>
      </section>
    )
  }

  if (
    domain === 'exams' &&
    (tab === 'Results review' ||
      tab === 'Results overview' ||
      tab === 'Results records' ||
      tab === 'Performance analysis' ||
      tab === 'Analysis' ||
      tab === 'Report cards')
  ) {
    return (
      <section className="workflow-panel assessment-review">
        <div className="workflow-heading">
          <div>
            <span className="module-eyebrow">ACADEMIC OVERSIGHT · READ ONLY</span>
            <h2>
              {tab === 'Report cards'
                ? 'Report card publication'
                : tab === 'Performance analysis' || tab === 'Analysis'
                  ? 'Academic performance'
                  : 'Assessment results review'}
            </h2>
            <p>Senior 4 · Term III 2026 · Leadership view</p>
          </div>
          <span className="workflow-count">Read-only oversight</span>
        </div>
        <div className="assessment-review-grid">
          <article>
            <span>Assessments completed</span>
            <strong>18 / 20</strong>
            <small>2 still in progress</small>
          </article>
          <article>
            <span>Marks submitted</span>
            <strong>96.4%</strong>
            <small>1,238 of 1,284 entries</small>
          </article>
          <article>
            <span>Awaiting moderation</span>
            <strong>08</strong>
            <small>Across 4 subjects</small>
          </article>
          <article>
            <span>Ready to publish</span>
            <strong>12</strong>
            <small>Approval workflow configured</small>
          </article>
        </div>
        <div className="assessment-subject-list">
          <div className="assessment-subject-head">
            <strong>Subject performance snapshot</strong>
            <span>Aggregate results · sample data</span>
          </div>
          {[
            ['Mathematics', '72.8%', '96%'],
            ['English Language', '76.4%', '100%'],
            ['Physics', '68.2%', '91%'],
            ['Biology', '74.1%', '98%'],
          ].map(([subject, averageValue, completion]) => (
            <div className="assessment-subject-row" key={subject}>
              <strong>{subject}</strong>
              <span>
                Class average <b>{averageValue}</b>
              </span>
              <span>
                Entry completion <b>{completion}</b>
              </span>
              <div className="assessment-progress">
                <i style={{ width: completion }} />
              </div>
            </div>
          ))}
        </div>
        <div className="workflow-footer">
          <span>
            Headteacher can review completion, trends and publication status but cannot edit teacher
            marks here.
          </span>
          <button
            className="module-button secondary"
            onClick={() =>
              onNotice(
                'A read-only academic summary would be exported in the live reporting workflow.',
              )
            }
          >
            Export summary
          </button>
        </div>
      </section>
    )
  }

  if (domain === 'exams' && tab === 'Moderation') {
    return (
      <section className="workflow-panel">
        <div className="workflow-heading">
          <div>
            <span className="module-eyebrow">MODERATION WORKSPACE</span>
            <h2>Review submitted assessment</h2>
            <p>Senior 4 Mathematics · Submitted by Agnes Nanyonga</p>
          </div>
          <span className="workflow-count">Awaiting moderation</span>
        </div>
        <div className="workflow-checklist">
          <span>✓ Class list matched</span>
          <span>✓ Marks are within configured range</span>
          <span>! Two entries flagged for review</span>
        </div>
        <div className="workflow-form-grid">
          <label>
            Decision
            <select value={decision} onChange={(event) => setDecision(event.target.value)}>
              <option>Approve publication</option>
              <option>Return for correction</option>
            </select>
          </label>
          <label>
            Moderation note
            <input
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Explain your decision"
            />
          </label>
        </div>
        <div className="workflow-footer">
          <span>Every moderation decision requires a reason and audit event.</span>
          <button
            className="module-button primary"
            onClick={() =>
              onNotice(
                reason.trim()
                  ? 'Demo moderation decision: ' + decision + '. No official result was changed.'
                  : 'Add a moderation note before continuing.',
              )
            }
          >
            Record decision
          </button>
        </div>
      </section>
    )
  }

  if (domain === 'finance' && (tab === 'Payments' || tab === 'Reconciliation')) {
    return (
      <section className="workflow-panel">
        <div className="workflow-heading">
          <div>
            <span className="module-eyebrow">PAYMENT VERIFICATION</span>
            <h2>
              {tab === 'Payments'
                ? 'Verify incoming payment'
                : 'Bank & mobile money reconciliation'}
            </h2>
            <p>Provider settlement remains with the payment provider and school account.</p>
          </div>
          <span className="workflow-count">UGX 620,000</span>
        </div>
        <div className="workflow-form-grid">
          <label>
            Student / payer
            <input defaultValue="Brian Ochieng" />
          </label>
          <label>
            Invoice reference
            <input defaultValue="INV-2388" />
          </label>
          <label>
            Provider reference
            <input value={paymentRef} onChange={(event) => setPaymentRef(event.target.value)} />
          </label>
          <label>
            Amount (UGX)
            <input defaultValue="620000" inputMode="numeric" />
          </label>
        </div>
        <div className="workflow-footer">
          <span>Verify against the provider statement before allocating.</span>
          <button
            className="module-button primary"
            onClick={() =>
              onNotice(
                'Payment reference ' +
                  paymentRef +
                  ' marked for manual verification in this preview.',
              )
            }
          >
            Match transaction
          </button>
        </div>
      </section>
    )
  }
  if (
    domain === 'admissions' &&
    (tab === 'Review queue' || tab === 'Applications' || tab === 'Offers')
  ) {
    return (
      <section className="workflow-panel">
        <div className="workflow-heading">
          <div>
            <span className="module-eyebrow">APPLICATION REVIEW</span>
            <h2>Miriam Atim · APP-27041</h2>
            <p>Applying for Senior 1 · Day · Submitted 18 December 2026</p>
          </div>
          <span className="workflow-count">Documents 2 / 3</span>
        </div>
        <div className="workflow-checklist">
          <span>✓ Birth certificate uploaded</span>
          <span>✓ Previous school report uploaded</span>
          <span>! Parent contact verification pending</span>
        </div>
        <div className="workflow-form-grid">
          <label>
            Application stage
            <select
              value={applicationStage}
              onChange={(event) => setApplicationStage(event.target.value)}
            >
              <option>Received</option>
              <option>Under review</option>
              <option>Shortlisted</option>
              <option>Offer issued</option>
              <option>Waitlisted</option>
              <option>Declined</option>
            </select>
          </label>
          <label>
            Reviewer notes
            <input
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Add a review note"
            />
          </label>
        </div>
        <div className="workflow-footer">
          <span>Offer and enrolment require authorised review.</span>
          <button
            className="module-button primary"
            onClick={() =>
              onNotice(
                'Application ' +
                  applicationStage.toLowerCase() +
                  ' in this preview. No applicant was contacted.',
              )
            }
          >
            Update application
          </button>
        </div>
      </section>
    )
  }
  if (
    domain === 'students' &&
    ['Profiles', 'Enrolment', 'Guardians', 'Class allocation', 'Documents', 'Progression'].includes(
      tab,
    )
  )
    return <StudentRecordWorkflow tab={tab} onNotice={onNotice} />
  if (domain === 'academics' && (tab === 'Timetable' || tab === 'Curriculum'))
    return <AcademicDeliveryWorkflow tab={tab} onNotice={onNotice} />
  if (
    domain === 'exams' &&
    (tab === 'Assessment plans' || tab === 'Rubrics' || tab === 'Grading scales')
  )
    return <AssessmentDesignWorkflow tab={tab} onNotice={onNotice} />
  if (domain === 'approvals') {
    return (
      <section className="workflow-panel">
        <div className="workflow-heading">
          <div>
            <span className="module-eyebrow">DECISION WORKSPACE</span>
            <h2>APR-081 · S.4 Mathematics marks</h2>
            <p>Submitted by Agnes Nanyonga · Examination moderation</p>
          </div>
          <span className="workflow-count">Awaiting decision</span>
        </div>
        <div className="workflow-checklist">
          <span>✓ Marks entry complete</span>
          <span>✓ Class totals checked</span>
          <span>! HOD moderation required before publication</span>
        </div>
        <div className="workflow-form-grid">
          <label>
            Decision
            <select value={decision} onChange={(event) => setDecision(event.target.value)}>
              <option>Approve</option>
              <option>Return for correction</option>
              <option>Reject</option>
            </select>
          </label>
          <label>
            Decision reason
            <input
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Required audit note"
            />
          </label>
        </div>
        <div className="workflow-footer">
          <span>Decision and reason are part of the audit trail.</span>
          <button
            className="module-button primary"
            onClick={() =>
              onNotice(
                reason.trim()
                  ? 'Preview decision: ' + decision + '. Reason: ' + reason
                  : 'Add a decision reason before submitting.',
              )
            }
          >
            Record decision
          </button>
        </div>
      </section>
    )
  }
  if (domain === 'finance' && tab === 'Expenses') {
    return (
      <section className="workflow-panel">
        <div className="workflow-heading">
          <div>
            <span className="module-eyebrow">EXPENSE CONTROL</span>
            <h2>Expense claim review</h2>
            <p>Laboratory supplies · Submitted by Science department</p>
          </div>
          <span className="workflow-count">UGX 1,460,000</span>
        </div>
        <div className="workflow-checklist">
          <span>✓ Supplier invoice attached</span>
          <span>✓ Department head endorsement</span>
          <span>! Bursar review pending</span>
        </div>
        <div className="workflow-footer">
          <span>Payment release is not initiated by this preview.</span>
          <button
            className="module-button primary"
            onClick={() => onNotice('Expense claim queued for bursar review in this preview.')}
          >
            Send for review
          </button>
        </div>
      </section>
    )
  }
  if (domain === 'staff' && tab === 'Payroll') {
    return (
      <section className="workflow-panel">
        <div className="workflow-heading">
          <div>
            <span className="module-eyebrow">PAYROLL PREPARATION</span>
            <h2>December 2026 payroll</h2>
            <p>86 staff · Draft payroll batch · No payment instruction created</p>
          </div>
          <span className="workflow-count">UGX 68.4M</span>
        </div>
        <div className="workflow-checklist">
          <span>✓ Staff assignments imported</span>
          <span>✓ Allowances calculated</span>
          <span>! 3 leave adjustments need review</span>
        </div>
        <div className="workflow-footer">
          <span>Payroll export requires authorised sign-off.</span>
          <button
            className="module-button primary"
            onClick={() => onNotice('Payroll batch prepared for review in this preview.')}
          >
            Prepare payroll
          </button>
        </div>
      </section>
    )
  }
  return null
}

export function ModuleWorkspace({ role, view }: { role: RoleId; view: string }) {
  const domain = resolveDomain(role, view)
  const config = domains[domain]
  const availableTabs: DomainConfig['tabs'] =
    domain === 'exams' && role === 'headteacher'
      ? [
          'Assessments',
          'Assessment plans',
          'Moderation',
          'Results review',
          'Rubrics',
          'Performance analysis',
          'Report cards',
          'Analysis',
        ]
      : domain === 'exams' && role === 'teacher'
        ? ['My assessments', 'Marks entry', 'Gradebook', 'Rubrics', 'Grading scales']
        : domain === 'exams' && role === 'owner'
          ? ['Assessments', 'Results overview', 'Performance analysis', 'Report cards', 'Analysis']
          : domain === 'exams' && role === 'registrar'
            ? ['Assessments', 'Results records', 'Report cards']
            : config.tabs
  const [tab, setTab] = useState(
    availableTabs.find((item) => item.toLowerCase() === view.toLowerCase()) ?? availableTabs[0],
  )
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('All statuses')
  const [selected, setSelected] = useState<RecordRow | null>(null)
  const [records, setRecords] = useState(config.rows)
  const [page, setPage] = useState(1)
  const [showForm, setShowForm] = useState(false)
  const [formValues, setFormValues] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState('')
  const pageSize = 5
  const filtered = records.filter((item) => {
    const matchesQuery = [item.title, item.subtitle, item.id, item.meta]
      .join(' ')
      .toLowerCase()
      .includes(query.toLowerCase())
    const matchesStatus = status === 'All statuses' || item.status === status
    const matchesTab =
      tab === availableTabs[0] ||
      (tab.toLowerCase().includes('review') &&
        (item.status === 'Needs review' || item.status === 'Pending')) ||
      (tab.toLowerCase().includes('queue') && item.status === 'Pending') ||
      (tab.toLowerCase().includes('offer') && item.id.startsWith('APP-')) ||
      (tab.toLowerCase().includes('payment') &&
        (item.id.startsWith('PAY-') || item.id.startsWith('INV-'))) ||
      (tab.toLowerCase().includes('attendance') && item.id.startsWith('ATT-')) ||
      (tab.toLowerCase().includes('marks') && item.id.startsWith('EXM-')) ||
      (tab.toLowerCase().includes('report') && item.id.startsWith('RPT-')) ||
      (tab.toLowerCase().includes('directory') && item.id.startsWith('STF-')) ||
      (tab.toLowerCase().includes('children') && item.id.startsWith('REN-')) ||
      (tab.toLowerCase().includes('assignment') &&
        (item.id.startsWith('ASN-') || item.id.startsWith('ATY-'))) ||
      (domain === 'assignments' &&
        tab.toLowerCase().includes('submission') &&
        item.id.startsWith('ASN-')) ||
      (domain === 'activities' &&
        tab.toLowerCase().includes('participation') &&
        item.id.startsWith('ACT-')) ||
      (domain === 'activities' &&
        tab.toLowerCase().includes('type') &&
        item.id.startsWith('ATY-')) ||
      (domain === 'activities' &&
        tab.toLowerCase().includes('calendar') &&
        item.id.startsWith('ACT-')) ||
      (domain === 'classrooms' &&
        tab.toLowerCase().includes('facilit') &&
        item.id.startsWith('FAC-')) ||
      (domain === 'classrooms' &&
        tab.toLowerCase().includes('asset') &&
        item.id.startsWith('AST-')) ||
      (domain === 'classrooms' &&
        tab.toLowerCase().includes('utilisation') &&
        item.id.startsWith('ROOM-')) ||
      (domain === 'guardians' &&
        tab.toLowerCase().includes('relationship') &&
        item.id.startsWith('REL-')) ||
      (domain === 'guardians' &&
        tab.toLowerCase().includes('contact') &&
        item.id.startsWith('GUA-'))
    return matchesQuery && matchesStatus && matchesTab
  })
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize)

  function exportRows() {
    const headings = config.columns.map(([label]) => label)
    const lines = [
      headings,
      ...filtered.map((item) => config.columns.map(([, key]) => String(item[key] ?? ''))),
    ]
    const csv = lines
      .map((line) => line.map((cell) => '"' + cell.replaceAll('"', '""') + '"').join(','))
      .join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'rendo-demo-' + domain + '.csv'
    anchor.click()
    URL.revokeObjectURL(url)
    setNotice('Demo CSV exported. This file contains fictional sample records.')
  }

  function submitDemoForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = Object.entries(formValues)
    const title = values[0]?.[1]?.trim() || 'New preview record'
    const subtitle =
      values
        .slice(1, 3)
        .map(([, value]) => value)
        .filter(Boolean)
        .join(' · ') || config.singular
    const id = domain.slice(0, 3).toUpperCase() + '-' + Date.now().toString().slice(-6)
    const created: RecordRow = {
      id,
      title,
      subtitle,
      meta: 'Created in this preview session',
      status: 'Draft',
      detail: values.map(([field, value]) => field + ': ' + value).join('\\n'),
      ...(formValues['Amount (UGX)'] ? { amount: 'UGX ' + formValues['Amount (UGX)'] } : {}),
    }
    setRecords((current) => [created, ...current])
    setSelected(created)
    setQuery('')
    setStatus('All statuses')
    setTab(availableTabs[0])
    setPage(1)
    setNotice(
      'Preview record added to this session only. It has not been saved to a school database.',
    )
    setShowForm(false)
    setFormValues({})
  }

  return (
    <section className="module-workspace">
      <div className="module-heading">
        <div>
          <div className="module-eyebrow">{role.toUpperCase()} WORKSPACE / MODULE PREVIEW</div>
          <h1>{view === 'Overview' ? config.title : view}</h1>
          <p>{config.description}</p>
        </div>
        <div className="module-actions">
          <button className="module-button secondary" onClick={exportRows}>
            Export CSV
          </button>
          <button className="module-button primary" onClick={() => setShowForm(true)}>
            + New {config.singular}
          </button>
        </div>
      </div>

      <div className="module-stat-grid">
        {config.stats.map(([value, label, note]) => (
          <article className="module-stat" key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
            <small>{note}</small>
          </article>
        ))}
      </div>

      <div className="module-layout">
        <div className="module-main-column">
          <section className="module-panel">
            <div className="module-tabs" role="tablist" aria-label={config.title + ' sections'}>
              {availableTabs.map((item) => (
                <button
                  aria-selected={tab === item}
                  className={tab === item ? 'active' : ''}
                  key={item}
                  onClick={() => {
                    setTab(item)
                    setPage(1)
                    setSelected(null)
                  }}
                  role="tab"
                >
                  {item}
                </button>
              ))}
            </div>
            <SpecializedWorkflow domain={domain} tab={tab} onNotice={setNotice} />
            <div className="module-toolbar">
              <label className="module-search" aria-label={'Search ' + config.title}>
                <span aria-hidden="true">⌕</span>
                <input
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value)
                    setPage(1)
                  }}
                  placeholder={'Search ' + config.title.toLowerCase() + '...'}
                />
              </label>
              <select
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value)
                  setPage(1)
                }}
                aria-label="Filter by status"
              >
                <option>All statuses</option>
                <option>Active</option>
                <option>Pending</option>
                <option>Needs review</option>
                <option>Completed</option>
                <option>Overdue</option>
                <option>Draft</option>
                <option>Suspended</option>
              </select>
              <span className="module-result-count">{filtered.length} records</span>
            </div>
            <div className="module-table-wrap">
              <table className="module-table" aria-label={config.title + ' records'}>
                <thead>
                  <tr>
                    {config.columns.map(([label]) => (
                      <th key={label} scope="col">
                        {label}
                      </th>
                    ))}
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((item) => (
                    <tr className={selected?.id === item.id ? 'selected' : ''} key={item.id}>
                      <td>
                        <strong>{item.title}</strong>
                        <small>{item.meta}</small>
                      </td>
                      <td>{item.subtitle}</td>
                      <td className="module-reference">{item.id}</td>
                      <td>
                        <span className={statusClass(item.status)}>{item.status}</span>
                      </td>
                      {config.columns.length > 4 && (
                        <td className="module-amount">{item.amount}</td>
                      )}
                      <td>
                        <button
                          className="module-row-action"
                          aria-label={'View details for ' + item.title}
                          onClick={() => setSelected(item)}
                        >
                          View details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {visible.length === 0 && (
                <div className="module-empty">
                  <strong>No matching records</strong>
                  <span>Try changing your search or status filter.</span>
                </div>
              )}
            </div>
            <div className="module-pagination">
              <span>
                Showing {filtered.length ? (page - 1) * pageSize + 1 : 0}–
                {Math.min(page * pageSize, filtered.length)} of {filtered.length}
              </span>
              <div>
                <button disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>
                  Previous
                </button>
                <span>
                  Page {page} of {pageCount}
                </span>
                <button disabled={page >= pageCount} onClick={() => setPage((value) => value + 1)}>
                  Next
                </button>
              </div>
            </div>
          </section>
          <div className="module-preview-note">
            <span>i</span>
            <p>
              <strong>Preview environment.</strong> Records are fictional. Forms, filters and
              exports demonstrate the intended experience; changes are not persisted to a live
              school database.
            </p>
          </div>
        </div>

        <aside className="module-side-column">
          {selected ? (
            <section className="module-panel module-detail">
              <div className="module-detail-head">
                <div>
                  <span className="module-eyebrow">RECORD DETAILS</span>
                  <h2>{selected.title}</h2>
                </div>
                <button onClick={() => setSelected(null)} aria-label="Close record details">
                  ×
                </button>
              </div>
              <span className={statusClass(selected.status)}>{selected.status}</span>
              <dl>
                <div>
                  <dt>Reference</dt>
                  <dd>{selected.id}</dd>
                </div>
                <div>
                  <dt>Category</dt>
                  <dd>{selected.subtitle}</dd>
                </div>
                <div>
                  <dt>Updated</dt>
                  <dd>{selected.meta}</dd>
                </div>
                {selected.amount && (
                  <div>
                    <dt>Amount</dt>
                    <dd>{selected.amount}</dd>
                  </div>
                )}
              </dl>
              <div className="module-detail-description">
                <strong>Record summary</strong>
                <p>{selected.detail}</p>
              </div>
              <div className="module-detail-actions">
                <button
                  onClick={() =>
                    setNotice('Edit mode is a preview only; no record has been changed.')
                  }
                >
                  Edit record
                </button>
                <button
                  onClick={() =>
                    setNotice(
                      'This action is illustrative and is not connected to a live workflow.',
                    )
                  }
                >
                  More actions
                </button>
              </div>
            </section>
          ) : (
            <section className="module-panel module-side-card">
              <span className="module-eyebrow">WORKSPACE GUIDE</span>
              <h2>{config.title}</h2>
              <p>{config.description}</p>
              <div className="module-guide-list">
                <div>
                  <b>01</b>
                  <span>Review the overview and key indicators.</span>
                </div>
                <div>
                  <b>02</b>
                  <span>Use sections and filters to locate records.</span>
                </div>
                <div>
                  <b>03</b>
                  <span>Open a record to inspect its details.</span>
                </div>
                <div>
                  <b>04</b>
                  <span>Use the create action to preview a new record form.</span>
                </div>
              </div>
            </section>
          )}
          <section className="module-panel module-side-card">
            <span className="module-eyebrow">QUICK INSIGHT</span>
            <h2>
              {domain === 'finance'
                ? 'Collection performance'
                : domain === 'attendance'
                  ? 'Daily attendance'
                  : domain === 'exams'
                    ? 'Assessment progress'
                    : domain === 'admissions'
                      ? 'Intake pipeline'
                      : 'Operational focus'}
            </h2>
            <div className="module-insight-value">
              {domain === 'finance'
                ? '79.3%'
                : domain === 'attendance'
                  ? '94.2%'
                  : domain === 'exams'
                    ? '86%'
                    : domain === 'admissions'
                      ? '46'
                      : '12'}
            </div>
            <p>
              {domain === 'finance'
                ? 'Of billed fees collected this term.'
                : domain === 'attendance'
                  ? 'Learners marked present today.'
                  : domain === 'exams'
                    ? 'Assessment marks submitted so far.'
                    : domain === 'admissions'
                      ? 'Applications in the 2027 intake.'
                      : 'Items currently flagged for follow-up.'}
            </p>
          </section>
        </aside>
      </div>

      {notice && (
        <div className="module-toast" role="status">
          <span>{notice}</span>
          <button onClick={() => setNotice('')}>Dismiss</button>
        </div>
      )}
      {showForm && (
        <div
          className="module-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowForm(false)
          }}
        >
          <form
            className="module-form-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="module-form-title"
            onSubmit={submitDemoForm}
          >
            <div className="module-form-head">
              <div>
                <span className="module-eyebrow">NEW {config.singular.toUpperCase()}</span>
                <h2 id="module-form-title">Create {config.singular}</h2>
                <p>Enter the details below to preview the form.</p>
              </div>
              <button type="button" onClick={() => setShowForm(false)} aria-label="Close form">
                ×
              </button>
            </div>
            <div className="module-form-grid">
              {config.formFields.map((field) => {
                const optional = field.toLowerCase().includes('(optional)')
                const normalized = field.toLowerCase()
                const value = formValues[field] ?? ''
                const update = (nextValue: string) =>
                  setFormValues((values) => ({ ...values, [field]: nextValue }))
                const choices =
                  normalized === 'sex'
                    ? ['Female', 'Male', 'Not recorded']
                    : normalized.includes('relationship')
                      ? ['Mother', 'Father', 'Guardian', 'Grandparent', 'Other']
                      : normalized.includes('class') || normalized.includes('stream')
                        ? [
                            'Senior 1 North',
                            'Senior 1 East',
                            'Senior 2 North',
                            'Senior 2 East',
                            'Senior 3 North',
                            'Senior 3 East',
                            'Senior 4 North',
                            'Senior 4 East',
                            'Senior 5 North',
                            'Senior 6 Arts',
                          ]
                        : null
                return (
                  <label key={field}>
                    {field}
                    {choices ? (
                      <select
                        required={!optional}
                        value={value}
                        onChange={(event) => update(event.target.value)}
                      >
                        <option value="">Select {field.toLowerCase()}</option>
                        {choices.map((choice) => (
                          <option key={choice}>{choice}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        required={!optional}
                        type={
                          normalized.includes('date')
                            ? 'date'
                            : normalized.includes('phone')
                              ? 'tel'
                              : 'text'
                        }
                        value={value}
                        onChange={(event) => update(event.target.value)}
                        placeholder={'Enter ' + field.toLowerCase()}
                      />
                    )}
                  </label>
                )
              })}
            </div>
            <div className="module-form-footer">
              <span>Demo only · Nothing is sent to a server</span>
              <button
                type="button"
                className="module-button secondary"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </button>
              <button type="submit" className="module-button primary">
                Save preview
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  )
}
