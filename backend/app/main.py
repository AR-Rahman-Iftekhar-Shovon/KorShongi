from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse

from app.api.v1 import router as v1_router
from app.services.client_service import ClientError


def _client_error(_: Request, e: Exception) -> JSONResponse:
    assert isinstance(e, ClientError)
    return JSONResponse({"detail": e.code, "field": e.field}, status.HTTP_422_UNPROCESSABLE_CONTENT)


def create_app() -> FastAPI:
    app = FastAPI(title="Korshongi API", version="0.1.0")
    app.add_exception_handler(ClientError, _client_error)
    app.include_router(v1_router)
    return app


app = create_app()
