# Architecture

## Principle

The assistant should not be `User -> LLM -> MongoDB`.

It should be:

```text
User
  -> API
  -> deterministic tools collect facts
  -> rule engine produces findings
  -> LLM explains those findings
  -> policy engine controls risky actions
  -> audit log records everything
```

## Current implemented components

```text
FastAPI app
MongoManager
PolicyEngine
AuditLogger
LLMProvider
  GeminiProvider
  AzureOpenAIProvider
InventoryService
QueryOptimizerService
AtlasAdminClient skeleton
```

## Planned phases

1. Foundation.
2. Database and Atlas inventory.
3. Query optimization advisor.
4. Slow query discovery.
5. Index lifecycle advisor.
6. Atlas health advisor.
7. Incident triage.
8. Security advisor.
9. Backup advisor.
10. Cost/capacity advisor.
11. Human-approved execution.
12. Optional MongoDB MCP integration.
13. Production hardening.
