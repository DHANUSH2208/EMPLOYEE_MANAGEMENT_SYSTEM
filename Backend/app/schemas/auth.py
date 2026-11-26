import re

from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator


class UserRegister(BaseModel):

    full_name: str = Field(min_length=3, max_length=100)
    email: EmailStr
    mobile_number: str = Field(min_length=10, max_length=15)
    password: str = Field(min_length=8, max_length=72)
    confirm_password: str

    @field_validator("full_name")
    @classmethod
    def validate_name(cls, value):
        value = value.strip()
        if len(value) < 3:
            raise ValueError("Full name must contain at least 3 characters")
        return value

    @field_validator("mobile_number")
    @classmethod
    def validate_mobile(cls, value):
        if not re.fullmatch(r"[0-9]{10,15}", value):
            raise ValueError("Enter a valid mobile number")
        return value

    @field_validator("password")
    @classmethod
    def validate_password_length(cls, value):
        if len(value.encode("utf-8")) > 72:
            raise ValueError("Password must not exceed 72 bytes")
        return value

    @model_validator(mode="after")
    def validate_passwords(self):
        if self.password != self.confirm_password:
            raise ValueError("Passwords do not match")

        if not re.search(r"[A-Z]", self.password):
            raise ValueError("Password must contain an uppercase letter")

        if not re.search(r"[a-z]", self.password):
            raise ValueError("Password must contain a lowercase letter")

        if not re.search(r"[0-9]", self.password):
            raise ValueError("Password must contain a number")

        return self


class GoogleRegister(BaseModel):

    credential: str = Field(min_length=1)
    mobile_number: str | None = None

    @field_validator("mobile_number", mode="before")
    @classmethod
    def validate_mobile(cls, value):
        if value is None or value == "":
            return None

        if not isinstance(value, str):
            raise ValueError("Enter a valid mobile number")

        value = value.strip()

        if not re.fullmatch(r"[0-9]{10,15}", value):
            raise ValueError("Enter a valid mobile number")

        return value


class UserLogin(BaseModel):

    email: EmailStr
    password: str = Field(min_length=1)
