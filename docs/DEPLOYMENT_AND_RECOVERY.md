# Deployment, backups and disaster recovery

Use a simple, low-cost managed deployment initially. Document app, database, storage, DNS and recovery configuration. Separate dev, preview and production when financially practical; preview uses synthetic data only. Production deploys require human approval.

Secrets are separate per environment, least privilege and stored in a secret manager/GitHub secrets. `.env.example` contains placeholders only. Rotate after suspected exposure or staff access changes.

## Maximum practical database protection target
Implement progressively, documenting provider capability and cost:
1. Primary: managed PostgreSQL, TLS, private networking where available, least-privilege roles, RLS, monitoring and restricted admin access.
2. High availability: provider-supported standby/failover in primary region where affordable.
3. Disaster recovery: independent copy in separate region/account or provider boundary where practical.
4. PITR: target at least 30 days where supported and affordable.
5. Immutable independent backups protected from ordinary production credentials and accidental deletion.

Target schedule: daily backups retained 30 days; weekly 12 weeks; monthly 12 months; immutable/off-account copy at least 90 days. Confirm exact vendor retention, regions, encryption, restore method and cost—do not assume plan features.

Initial recovery targets to validate: RPO ≤1 minute and RTO ≤30 minutes for critical service where provider/architecture support it. Do not advertise until tested.

Test database restore monthly, object-storage recovery separately and broader DR quarterly. Verify counts, tenant isolation, financial totals, login and key workflows. Record date, restore point, duration and issues. Database backup does not automatically back up object files.

Monitor uptime, connections, latency, storage, backup completion, job/webhook failures and unusual access. Never remove RLS, encryption, independent backups or restore tests to save money.
