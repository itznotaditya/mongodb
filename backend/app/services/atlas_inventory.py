from __future__ import annotations

from typing import Any

from app.atlas.admin_client import AtlasAdminClient
from app.core.config import Settings, get_settings

class AtlasInventoryService:
    def __init__(
        self,
        settings_or_client: Settings | AtlasAdminClient,
        policy: object | None = None,
        audit: object | None = None,
    ) -> None:
        if isinstance(settings_or_client, Settings):
            self.settings = settings_or_client
            self.client = AtlasAdminClient(settings_or_client)
        else:
            self.settings = get_settings()
            self.client = settings_or_client

        self.policy = policy
        self.audit = audit

    def _project_id(self, project_id: str | None = None) -> str:
        resolved = project_id or self.settings.atlas_project_id
        if not resolved:
            raise RuntimeError(
                "Atlas project ID is missing. Set ATLAS_PROJECT_ID in .env "
                "or pass project_id in the request."
            )
        return resolved

    async def list_projects(self) -> dict[str, Any]:
        raw = await self.client.list_projects()
        return {
            "total_count": raw.get("totalCount", 0),
            "projects": [
                {
                    "id": item.get("id"),
                    "name": item.get("name"),
                    "org_id": item.get("orgId"),
                    "created": item.get("created"),
                }
                for item in raw.get("results", [])
            ],
        }

    async def list_clusters(self, project_id: str | None = None) -> dict[str, Any]:
        pid = self._project_id(project_id)
        raw = await self.client.list_clusters(pid)

        clusters = []
        for item in raw.get("results", []):
            provider_settings = item.get("providerSettings", {}) or {}
            connection_strings = item.get("connectionStrings", {}) or {}

            clusters.append(
                {
                    "name": item.get("name"),
                    "mongo_db_version": item.get("mongoDBVersion"),
                    "state_name": item.get("stateName"),
                    "cluster_type": item.get("clusterType"),
                    "provider": provider_settings.get("providerName"),
                    "region": provider_settings.get("regionName"),
                    "instance_size": provider_settings.get("instanceSizeName"),
                    "disk_size_gb": item.get("diskSizeGB"),
                    "backup_enabled": item.get("backupEnabled"),
                    "pit_enabled": item.get("pitEnabled"),
                    "connection_strings": {
                        "standard_srv": connection_strings.get("standardSrv"),
                    },
                }
            )

        return {
            "project_id": pid,
            "total_count": raw.get("totalCount", len(clusters)),
            "clusters": clusters,
        }

    async def get_cluster(self, cluster_name: str, project_id: str | None = None) -> dict[str, Any]:
        pid = self._project_id(project_id)
        item = await self.client.get_cluster(pid, cluster_name)

        return {
            "project_id": pid,
            "name": item.get("name"),
            "mongo_db_version": item.get("mongoDBVersion"),
            "state_name": item.get("stateName"),
            "cluster_type": item.get("clusterType"),
            "provider_settings": item.get("providerSettings"),
            "replication_specs": item.get("replicationSpecs"),
            "disk_size_gb": item.get("diskSizeGB"),
            "backup_enabled": item.get("backupEnabled"),
            "pit_enabled": item.get("pitEnabled"),
            "auto_scaling": item.get("autoScaling"),
            "connection_strings": {
                "standard_srv": (item.get("connectionStrings", {}) or {}).get("standardSrv"),
            },
        }

    async def list_alerts(
        self,
        project_id: str | None = None,
        status: str | None = None,
    ) -> dict[str, Any]:
        pid = self._project_id(project_id)
        raw = await self.client.list_alerts(pid, status=status)

        alerts = []
        for item in raw.get("results", []):
            alerts.append(
                {
                    "id": item.get("id"),
                    "status": item.get("status"),
                    "event_type_name": item.get("eventTypeName"),
                    "created": item.get("created"),
                    "updated": item.get("updated"),
                    "acknowledged_until": item.get("acknowledgedUntil"),
                    "hostname_and_port": item.get("hostnameAndPort"),
                    "cluster_name": item.get("clusterName"),
                    "metric_name": item.get("metricName"),
                    "current_value": item.get("currentValue"),
                }
            )

        return {
            "project_id": pid,
            "total_count": raw.get("totalCount", len(alerts)),
            "alerts": alerts,
        }

    async def list_database_users(self, project_id: str | None = None) -> dict[str, Any]:
        pid = self._project_id(project_id)
        raw = await self.client.list_database_users(pid)

        users = []
        for item in raw.get("results", []):
            users.append(
                {
                    "username": item.get("username"),
                    "database_name": item.get("databaseName"),
                    "roles": item.get("roles", []),
                    "scopes": item.get("scopes", []),
                    "labels": item.get("labels", []),
                }
            )

        return {
            "project_id": pid,
            "total_count": raw.get("totalCount", len(users)),
            "users": users,
        }

    async def list_network_access(self, project_id: str | None = None) -> dict[str, Any]:
        pid = self._project_id(project_id)
        raw = await self.client.list_network_access(pid)

        entries = []
        for item in raw.get("results", []):
            entries.append(
                {
                    "ip_address": item.get("ipAddress"),
                    "cidr_block": item.get("cidrBlock"),
                    "aws_security_group": item.get("awsSecurityGroup"),
                    "comment": item.get("comment"),
                    "delete_after_date": item.get("deleteAfterDate"),
                }
            )

        return {
            "project_id": pid,
            "total_count": raw.get("totalCount", len(entries)),
            "entries": entries,
        }

    async def get_inventory_summary(self, project_id: str | None = None) -> dict[str, Any]:
        pid = self._project_id(project_id)

        clusters = await self.list_clusters(pid)
        alerts = await self.list_alerts(pid, status="OPEN")
        users = await self.list_database_users(pid)
        network = await self.list_network_access(pid)

        public_network_entries = [
            entry
            for entry in network["entries"]
            if entry.get("cidr_block") == "0.0.0.0/0"
        ]

        risk_hints = []

        if public_network_entries:
            risk_hints.append("Public network access 0.0.0.0/0 is enabled.")

        if alerts["total_count"] > 0:
            risk_hints.append("There are open Atlas alerts.")

        return {
            "project_id": pid,
            "cluster_count": clusters["total_count"],
            "open_alert_count": alerts["total_count"],
            "database_user_count": users["total_count"],
            "network_access_count": network["total_count"],
            "public_network_access_detected": bool(public_network_entries),
            "clusters": clusters["clusters"],
            "open_alerts": alerts["alerts"],
            "risk_hints": risk_hints,
        }