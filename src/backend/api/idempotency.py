"""Idempotency ledger helpers for safe offline-create replay."""
from typing import Optional
from sqlalchemy.orm import Session
from db import models


def should_short_circuit(key: Optional[str], existing_id: Optional[int]) -> bool:
    """Pure decision: only short-circuit when a key was supplied AND we've
    already recorded a row for it."""
    return key is not None and existing_id is not None


def lookup_processed(db: Session, key: Optional[str]) -> Optional[int]:
    if not key:
        return None
    row = db.query(models.ProcessedOperation).filter_by(key=key).first()
    return row.resource_id if row else None


def record_processed(db: Session, key: Optional[str], resource_type: str, resource_id: int) -> None:
    """Stage an idempotency ledger entry. Does NOT commit — the caller must
    commit so that the resource creation and the ledger entry are atomic."""
    if not key:
        return
    if db.query(models.ProcessedOperation).filter_by(key=key).first():
        return
    db.add(models.ProcessedOperation(key=key, resource_type=resource_type, resource_id=resource_id))
