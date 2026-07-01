# AI DBA Assistant Backend

Fresh starter backend for a phased AI DBA Assistant for MongoDB Atlas.

This first cut implements:

- FastAPI backend
- MongoDB connection manager using the current PyMongo async API
- Internal metadata/audit storage
- Gemini LLM provider abstraction, with Azure OpenAI placeholder
- Database inventory endpoints
- Index inventory endpoint
- Query analysis with `explain("executionStats")`
- Deterministic query/index recommendations
- LLM-generated explanation of recommendations
- Atlas Admin API client skeleton using service-account OAuth

## Run locally

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -e .
cp .env.example .env
# edit .env with your Atlas connection string and Gemini key
uvicorn app.main:app --reload
```

Open:

```text
http://localhost:8000/docs
```

## First endpoint to test

```http
GET /api/v1/health
```

Then:

```http
GET /api/v1/databases
GET /api/v1/databases/{database}/collections
GET /api/v1/databases/{database}/collections/{collection}/indexes
POST /api/v1/queries/analyze
```

## Important safety defaults

- `READ_ONLY_MODE=true` by default.
- This version does not execute write operations.
- Index creation is returned only as a recommendation.
- All query analysis uses `explain`, not actual writes.
- Do not use broad database credentials in production.

## Example query analysis request

```json
{
  "database": "sample_mflix",
  "collection": "movies",
  "operation": "find",
  "filter": {"year": 1995, "genres": "Comedy"},
  "sort": {"title": 1},
  "projection": {"title": 1, "year": 1, "genres": 1},
  "limit": 25,
  "use_llm": true
}
```
