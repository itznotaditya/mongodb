from __future__ import annotations

import argparse
import os
import random
from datetime import datetime, timedelta, timezone

from dotenv import load_dotenv
from pymongo import ASCENDING, MongoClient


STATUSES = ["pending", "paid", "shipped", "cancelled", "failed"]
CATEGORIES = ["electronics", "fashion", "grocery", "books", "furniture", "beauty"]
REGIONS = ["north", "south", "east", "west"]
PAYMENT_METHODS = ["card", "upi", "cod", "wallet"]


def weighted_status() -> str:
    # "pending" is intentionally very common.
    # This makes status a low-selectivity field.
    r = random.random()
    if r < 0.65:
        return "pending"
    if r < 0.82:
        return "paid"
    if r < 0.94:
        return "shipped"
    if r < 0.98:
        return "cancelled"
    return "failed"


def weighted_tenant() -> str:
    # tenant_1 is intentionally large/noisy.
    # This makes tenantId_1 useful but not enough.
    r = random.random()
    if r < 0.55:
        return "tenant_1"
    return f"tenant_{random.randint(2, 15)}"


def make_doc(i: int) -> dict:
    created_at = datetime.now(timezone.utc) - timedelta(
        days=random.randint(0, 180),
        minutes=random.randint(0, 1440),
    )

    tenant_id = weighted_tenant()
    status = weighted_status()
    category = random.choice(CATEGORIES)

    return {
        "orderId": f"ORD-{i:08d}",
        "tenantId": tenant_id,
        "customerId": f"CUST-{random.randint(1, 15000):06d}",
        "status": status,
        "category": category,
        "region": random.choice(REGIONS),
        "paymentMethod": random.choice(PAYMENT_METHODS),
        "amount": round(random.uniform(50, 50000), 2),
        "createdAt": created_at,
        "priority": random.random() < 0.08,
        "itemCount": random.randint(1, 12),
        # This makes projection recommendations meaningful later.
        "notes": "large-text-field-" + ("x" * 700),
        "metadata": {
            "source": random.choice(["web", "mobile", "partner"]),
            "campaign": random.choice(["summer", "festival", "none", "clearance"]),
        },
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--database", default="ai_dba_demo")
    parser.add_argument("--collection", default="orders_perf_lab")
    parser.add_argument("--count", type=int, default=50000)
    parser.add_argument("--drop", action="store_true")
    args = parser.parse_args()

    load_dotenv()

    uri = os.environ.get("MONGODB_URI")
    if not uri:
        raise RuntimeError("MONGODB_URI is missing from .env")

    client = MongoClient(uri)
    db = client[args.database]
    coll = db[args.collection]

    if args.drop:
        print(f"Dropping {args.database}.{args.collection}")
        coll.drop()

    batch_size = 1000
    batch = []

    print(f"Inserting {args.count} documents into {args.database}.{args.collection}")

    for i in range(args.count):
        batch.append(make_doc(i))

        if len(batch) >= batch_size:
            coll.insert_many(batch)
            batch.clear()

    if batch:
        coll.insert_many(batch)

    print("Creating intentionally incomplete indexes")

    # These are deliberately incomplete.
    # They create realistic bad plans:
    # MongoDB may use one of them, but still sort/filter inefficiently.
    coll.create_index([("tenantId", ASCENDING)])
    coll.create_index([("customerId", ASCENDING)])
    coll.create_index([("status", ASCENDING)])

    print("Done.")
    print("Existing indexes:")
    for index in coll.list_indexes():
        print(index)


if __name__ == "__main__":
    main()