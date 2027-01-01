from datetime import date, datetime, timedelta, timezone

# Bangladesh has no daylight saving, so a fixed offset is enough.
DHAKA = timezone(timedelta(hours=6))


def dhaka_today() -> date:
    return datetime.now(DHAKA).date()
