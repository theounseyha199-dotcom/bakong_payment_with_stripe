from datetime import UTC, datetime
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session
from app.core.config import settings

engine = create_engine(settings.database_url, pool_pre_ping=True)


def now():
    return datetime.now(UTC)


class Base(DeclarativeBase):
    pass


def database():
    with Session(engine, expire_on_commit=False) as session:
        yield session
