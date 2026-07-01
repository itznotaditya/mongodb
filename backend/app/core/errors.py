class AppError(Exception):
    """Base application exception."""


class ConfigurationError(AppError):
    """Raised when required configuration is missing or invalid."""


class PolicyViolation(AppError):
    """Raised when an operation is blocked by policy."""


class NotFoundError(AppError):
    """Raised when an entity cannot be found."""
