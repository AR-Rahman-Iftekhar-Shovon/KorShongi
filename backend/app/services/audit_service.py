from typing import Any, Literal

from sqlalchemy.orm import Session

from app.models.audit_log import AuditLog

Who = Literal["adviser", "agent", "system"]


def record(
    db: Session,
    who: Who,
    action: str,
    record_type: str,
    record_id: int,
    old: dict[str, Any] | None = None,
    new: dict[str, Any] | None = None,
) -> None:
    """Add an audit row to the caller's transaction, so a change and its log entry are saved together."""
    db.add(AuditLog(who=who, action=action, record_type=record_type, record_id=record_id, old=old, new=new))
