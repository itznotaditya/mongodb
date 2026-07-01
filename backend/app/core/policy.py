from dataclasses import dataclass

from app.core.config import Settings
from app.core.errors import PolicyViolation


@dataclass(frozen=True)
class PolicyDecision:
    allowed: bool
    reason: str
    requires_approval: bool = False


class PolicyEngine:
    """Small initial policy engine.

    This is intentionally conservative. Phase 0-2 are read-only and recommendation-only.
    """

    READ_ONLY_ACTIONS = {
        "ping",
        "list_databases",
        "list_collections",
        "list_indexes",
        "run_explain",
        "analyze_query",
        "list_atlas_projects",
        "list_atlas_clusters",
        "list_atlas_alerts",
    }

    APPROVAL_REQUIRED_ACTIONS = {
        "create_index",
        "drop_index",
        "scale_cluster",
        "modify_backup_policy",
        "modify_network_access",
        "create_database_user",
        "modify_database_user",
    }

    FORBIDDEN_ACTIONS = {
        "drop_database",
        "drop_collection",
        "delete_cluster",
        "disable_backups",
        "expose_public_network_access",
    }

    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    def decide(self, action: str) -> PolicyDecision:
        if action in self.FORBIDDEN_ACTIONS:
            return PolicyDecision(False, f"Action '{action}' is forbidden.")

        if action in self.READ_ONLY_ACTIONS:
            return PolicyDecision(True, f"Action '{action}' is read-only.")

        if action in self.APPROVAL_REQUIRED_ACTIONS:
            if self.settings.read_only_mode:
                return PolicyDecision(
                    False,
                    f"Action '{action}' requires approval and is blocked while READ_ONLY_MODE=true.",
                    requires_approval=True,
                )
            return PolicyDecision(
                False,
                f"Action '{action}' requires an approval workflow, not implemented yet.",
                requires_approval=True,
            )

        return PolicyDecision(False, f"Unknown action '{action}' is blocked by default.")

    def assert_allowed(self, action: str) -> None:
        decision = self.decide(action)
        if not decision.allowed:
            raise PolicyViolation(decision.reason)
