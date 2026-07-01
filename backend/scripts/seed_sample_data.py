from __future__ import annotations

import argparse
import asyncio
import os
import random
from datetime import UTC, datetime, timedelta

from dotenv import load_dotenv

try:
    from pymongo import AsyncMongoClient
except Exception as exc:  # pragma: no cover
    raise RuntimeError("Install pymongo>=4.13 before running this script.") from exc


async def main() -> None:
    parser = argparse.ArgumentParser(description="Seed sample data for AI DBA Assistant demos.")
    parser.add_argument("--database", default="ai_dba_demo")
    parser.add_argument("--collection", default="orders")
    parser.add_argument("--drop", action="store_true")
    parser.add_argument("--count", type=int, default=5000)
    args = parser.parse_args()

    load_dotenv()
    uri = os.environ.get("MONGODB_URI")
    if not uri:
        raise RuntimeError("MONGODB_URI is required in environment or .env.")

    client = AsyncMongoClient(uri)
    db = client[args.database]
    collection = db[args.collection]

    if args.drop:
        await collection.drop()

    tenants = [f"tenant_{i}" for i in range(1, 21)]
    statuses = ["pending", "paid", "cancelled", "refunded"]
    categories = ["books", "electronics", "grocery", "clothing", "sports"]
    now = datetime.now(UTC)

    docs = []
    for i in range(args.count):
        docs.append(
            {
                "orderId": f"ord_{i}",
                "tenantId": random.choice(tenants),
                "customerId": f"cust_{random.randint(1, 800)}",
                "status": random.choice(statuses),
                "category": random.choice(categories),
                "amount": round(random.uniform(5, 500), 2),
                "createdAt": now - timedelta(minutes=random.randint(0, 120000)),
                "notes": "sample order document" * random.randint(1, 4),
            }
        )

    if docs:
        await collection.insert_many(docs)

    # Intentionally create only partial/simple indexes so the advisor can find gaps.
    await collection.create_index({"tenantId": 1})
    await collection.create_index({"customerId": 1})

    print(f"Inserted {len(docs)} documents into {args.database}.{args.collection}")
    print("Try analyzing a query like:")
    print(
        '{"database":"ai_dba_demo","collection":"orders","operation":"find",'
        '"filter":{"tenantId":"tenant_1","status":"pending"},'
        '"sort":{"createdAt":-1},"limit":50,"use_llm":false}'
    )

    await client.close()


if __name__ == "__main__":
    asyncio.run(main())
