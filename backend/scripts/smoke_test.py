from __future__ import annotations

import asyncio
import os

from dotenv import load_dotenv

try:
    from pymongo import AsyncMongoClient
except Exception as exc:  # pragma: no cover
    raise RuntimeError("Install pymongo>=4.13 before running this script.") from exc


async def main() -> None:
    load_dotenv()
    uri = os.environ.get("MONGODB_URI")
    if not uri:
        raise RuntimeError("MONGODB_URI is required.")
    client = AsyncMongoClient(uri)
    result = await client.admin.command("ping")
    print({"mongo_ping": result})
    await client.close()


if __name__ == "__main__":
    asyncio.run(main())
