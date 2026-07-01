# Security Model

## Current defaults

- `READ_ONLY_MODE=true`.
- No production action executor is implemented.
- Dev token is optional locally, but should be changed before shared deployments.
- Atlas Admin API calls use service-account OAuth when configured.
- Database data access uses normal MongoDB database credentials.

## Access separation

The system treats Atlas control-plane credentials and database data-plane credentials separately.

Control plane:

- Atlas projects
- clusters
- alerts
- backups
- users
- network settings

Data plane:

- databases
- collections
- indexes
- explain plans
- query analysis

## Production requirements before real use

- Replace dev token with real authentication.
- Add RBAC.
- Use a secret manager.
- Restrict network access.
- Use read-only database users for analysis.
- Require approvals for all mutations.
- Log all tool calls.
- Redact sensitive query literals before sending to LLMs.
