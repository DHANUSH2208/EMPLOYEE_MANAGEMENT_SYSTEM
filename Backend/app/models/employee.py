from sqlalchemy import Column, Date, DateTime, Integer, Numeric, String, func

from app.db.base import Base


class Employee(Base):
    __tablename__ = "employees"

    employee_id = Column(
        Integer,
        primary_key=True,
        index=True,
        autoincrement=True
    )

    employee_name = Column(
        String(100),
        nullable=False
    )

    email = Column(
        String(150),
        unique=True,
        nullable=False,
        index=True
    )

    mobile_number = Column(
        String(15),
        nullable=False
    )

    department = Column(
        String(100),
        nullable=False
    )

    designation = Column(
        String(100),
        nullable=False
    )

    salary = Column(
        Numeric(12, 2),
        nullable=False
    )

    status = Column(
        String(20),
        nullable=False,
        default="Active"
    )

    joining_date = Column(
        Date,
        nullable=False
    )

    created_at = Column(
        DateTime,
        server_default=func.current_timestamp(),
        nullable=False
    )
