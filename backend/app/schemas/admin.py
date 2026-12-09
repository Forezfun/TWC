from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field

StaffRole = Literal["admin", "educator"]


class StaffRoleChange(BaseModel):
    role: StaffRole


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=200)


class AdminOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    email: str
    name: str
    is_active: bool
    is_archived: bool = False
    role: StaffRole = "admin"
    created_at: datetime


class LoginOut(BaseModel):
    token: str
    user: AdminOut


class AdminCreate(BaseModel):
    email: EmailStr
    name: str = Field(default="", max_length=120)
    password: str = Field(min_length=8, max_length=200)
    role: StaffRole = "admin"


class PasswordChange(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8, max_length=200)
