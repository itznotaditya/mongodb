# AI DBA Assistant for MongoDB Atlas

Fresh from-scratch starter implementation.

This repository starts with the architecture we discussed:

```text
User/UI
  -> FastAPI backend
  -> deterministic DBA tools
  -> rule-based findings
  -> LLM explanation layer
  -> policy + audit layer
  -> MongoDB Atlas
```

This first code drop covers Phase 0-2:

1. Foundation and safety defaults.
2. Database/index inventory.
3. Query optimization advisor using real MongoDB `explain("executionStats")` data.

Gemini is implemented as the default LLM provider for testing. Azure OpenAI is included as a swappable provider placeholder.

## Start here

```bash
cd backend
cp .env.example .env
python -m venv .venv
source .venv/bin/activate
pip install -e .

uvicorn app.main:app --reload

.\backend\.venv\Scripts\Activate
```

Open:

```text
http://localhost:8000/docs
```


## Frontend Running

To run the frontend dev server, follow these steps:

1. Open a new terminal window on your machine.
2. Navigate to the frontend directory: `cd frontend`
3. Install the dependencies (if not already done): `npm install`
4. Start the development server: `npm run dev -- --port 3000`
5. Open your browser and navigate to `http://localhost:3000`


## Safety posture

- Read-only by default.
- No automatic index creation.
- No cluster scaling.
- No database writes except internal metadata/audit storage and optional seed scripts.
- Every recommendation includes evidence and validation guidance.
