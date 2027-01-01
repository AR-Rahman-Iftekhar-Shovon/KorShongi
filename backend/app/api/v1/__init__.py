from fastapi import APIRouter

from app.api.v1 import (
    auth,
    bulk_works,
    client_import,
    clients,
    fees,
    follow_ups,
    health,
    links,
    originals,
    work_types,
    works,
)

router = APIRouter(prefix="/api/v1")
router.include_router(health.router)
router.include_router(auth.router)
router.include_router(client_import.router)
router.include_router(clients.router)
router.include_router(links.router)
router.include_router(work_types.router)
router.include_router(works.router)
router.include_router(fees.router)
router.include_router(follow_ups.router)
router.include_router(originals.router)
router.include_router(bulk_works.router)
