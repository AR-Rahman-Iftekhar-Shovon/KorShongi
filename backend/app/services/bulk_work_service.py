"""Start one kind of work for many clients at once, as at the beginning of a tax season. Sends nothing."""

from collections import defaultdict
from dataclasses import dataclass
from datetime import date

from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.orm import Session, lazyload

from app.models.client import Client
from app.models.work import Work
from app.models.work_type import WorkType
from app.services import work_service
from app.services.audit_service import Who
from app.services.errors import InvalidData
from app.services.work_service import WorkData
from app.services.work_type_service import Repeats


class StartManyData(BaseModel):
    model_config = ConfigDict(extra="forbid")

    repeats: Repeats
    period: str = Field(default="", max_length=10)
    target_date: date | None = None
    client_ids: list[int] = Field(min_length=1, max_length=1000)


@dataclass
class ClientPlan:
    """What starting would do for one client."""

    client: Client
    labels: list[str]  # one work for each; empty when the client already has them all
    had_before: bool  # had this work in an earlier period, so probably needs it again
    other_repeats: str | None  # does this work in another rhythm, e.g. VAT every three months
    last_works: dict[str, Work]  # label -> the earlier work whose papers are asked for again


@dataclass
class StartedMany:
    works: int
    clients: int
    skipped: int  # picked, but already had the work or was archived meanwhile


def plan_for_all(db: Session, work_type: WorkType, repeats: Repeats, period: str) -> list[ClientPlan]:
    """Every active client, by name."""
    work_service.check_period(repeats, period)
    works_of = defaultdict(list)
    query = (
        select(Work)
        .where(Work.work_type_id == work_type.id, Work.status != "cancelled")
        .options(lazyload(Work.items))
        .order_by(Work.id)
    )
    for w in db.scalars(query):
        works_of[w.client_id].append(w)
    clients = db.scalars(select(Client).where(Client.archived_at.is_(None)).order_by(Client.name, Client.id))
    return [_plan(c, works_of[c.id], repeats, period) for c in clients.unique()]


def _plan(client: Client, works: list[Work], repeats: Repeats, period: str) -> ClientPlan:
    same_rhythm = [w for w in works if w.repeats == repeats]
    # Work done once may be needed again after it is finished; a period is never done twice.
    there = {w.label for w in same_rhythm if w.period == period and (repeats != "once" or w.status == "open")}
    earlier = [w for w in same_rhythm if w.period < period]
    last_period = max((w.period for w in earlier), default=None)
    last_works = {w.label: w for w in earlier if w.period == last_period}
    if last_works:
        labels = [label for label in last_works if label not in there]
    else:
        labels = [] if there else [""]
    other = works[-1].repeats if works and works[-1].repeats != repeats else None
    return ClientPlan(client, labels, bool(last_works), other, last_works)


def start_many(db: Session, work_type: WorkType, data: StartManyData, who: Who = "adviser") -> StartedMany:
    """All or nothing: if one cannot be saved, none are."""
    picked = set(data.client_ids)
    known = set(db.scalars(select(Client.id).where(Client.id.in_(picked))))
    if picked - known:
        raise InvalidData("unknown_client", "client_ids")
    plans = [p for p in plan_for_all(db, work_type, data.repeats, data.period) if p.client.id in picked]
    works = clients = 0
    try:
        for plan in plans:
            for label in plan.labels:
                last = plan.last_works.get(label)
                work_service.add_work(
                    db,
                    plan.client,
                    work_type,
                    WorkData(
                        repeats=data.repeats,
                        period=data.period,
                        label=label,
                        target_date=data.target_date,
                        items=work_service.papers_again(last) if last else None,
                    ),
                    who,
                )
                works += 1
            clients += bool(plan.labels)
    except InvalidData:
        db.rollback()
        raise
    db.commit()
    return StartedMany(works, clients, len(picked) - clients)
