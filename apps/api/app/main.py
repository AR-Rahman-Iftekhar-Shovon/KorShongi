from fastapi import FastAPI

from app.api.v1 import router as v1_router


def create_app() -> FastAPI:
    app = FastAPI(title="Korshongi API", version="0.1.0")
    app.include_router(v1_router)
    return app


app = create_app()
