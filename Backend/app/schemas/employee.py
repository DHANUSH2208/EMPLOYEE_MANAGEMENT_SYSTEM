import re
from datetime import date, time
from decimal import Decimal
from typing import Literal

from pydantic import (
    BaseModel,
    EmailStr,
    Field,
    field_validator,
    model_validator,
)


class EmployeeCreate(BaseModel):

    employee_name: str = Field(min_length=3, max_length=100)
    email: EmailStr
    mobile_number: str = Field(min_length=10, max_length=15)
    department: str = Field(min_length=2, max_length=100)
    designation: str = Field(min_length=2, max_length=100)
    salary: Decimal = Field(ge=0)
    status: str = "Active"
    joining_date: date

    @field_validator("employee_name", "department", "designation")
    @classmethod
    def clean_text(cls, value):
        value = value.strip()
        if not value:
            raise ValueError("This field cannot be empty")
        return value

    @field_validator("mobile_number")
    @classmethod
    def validate_employee_mobile(cls, value):
        if not re.fullmatch(r"[0-9]{10,15}", value):
            raise ValueError("Enter a valid mobile number")
        return value

    @field_validator("status")
    @classmethod
    def validate_status(cls, value):
        normalized = value.strip().capitalize()
        if normalized not in ("Active", "Inactive"):
            raise ValueError("Status must be Active or Inactive")
        return normalized


class AttendanceCreate(BaseModel):
    attendance_date: date
    status: Literal["Present", "Absent", "Leave"] = "Present"
    check_in: time | None = None
    check_out: time | None = None
    notes: str | None = Field(default=None, max_length=500)

    @field_validator("status", mode="before")
    @classmethod
    def normalize_attendance_status(cls, value):
        if isinstance(value, str):
            return value.strip().capitalize()
        return value

    @field_validator("notes")
    @classmethod
    def clean_notes(cls, value):
        if value is None:
            return None
        return value.strip() or None

    @model_validator(mode="after")
    def validate_attendance_times(self):
        if self.status != "Present" and (self.check_in or self.check_out):
            raise ValueError("Check-in and check-out times are only for present days")

        if self.check_in and self.check_out and self.check_out <= self.check_in:
            raise ValueError("Check-out must be later than check-in")

        return self
