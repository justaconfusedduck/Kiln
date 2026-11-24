import os

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.config import TEST_DATABASE_URL
from app.db import get_db
from app.main import app
from app.seed import seed_db

os.environ["DATABASE_URL"] = TEST_DATABASE_URL

test_engine = create_engine(TEST_DATABASE_URL, pool_pre_ping=True)
TestSessionLocal = sessionmaker(bind=test_engine, autoflush=False, autocommit=False)


@pytest.fixture(scope="session", autouse=True)
def setup_test_db():
    cfg = Config("alembic.ini")
    cfg.set_main_option("sqlalchemy.url", TEST_DATABASE_URL)
    command.upgrade(cfg, "head")
    yield
    test_engine.dispose()


@pytest.fixture()
def db_session() -> Session:
    with TestSessionLocal() as session:
        seed_db(session)
        yield session


@pytest.fixture()
def client(db_session: Session):
    def _override_get_db():
        with TestSessionLocal() as session:
            yield session

    app.dependency_overrides[get_db] = _override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()

