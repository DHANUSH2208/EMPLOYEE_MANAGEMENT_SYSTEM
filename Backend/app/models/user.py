from sqlalchemy import Column, DateTime, Integer, String, func

from app.db.base import Base


class User(Base):
    __tablename__ = "users"

    user_id = Column(
        Integer,
        primary_key=True,
        index=True,
        autoincrement=True
    )

    full_name = Column(String(100), nullable=False)

    email = Column(
        String(150),
        unique=True,
        nullable=False,
        index=True
    )

    mobile_number = Column(String(15), nullable=False)

    password = Column(String(255), nullable=True)

    created_at = Column(
        DateTime,
        server_default=func.current_timestamp()
    )

    google_sub = Column(
        String(255),
        unique=True,
        nullable=True
    )

    auth_provider = Column(
        String(20),
        nullable=False,
        default="local"
    )
