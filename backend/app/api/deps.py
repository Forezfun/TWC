from hashlib import sha256
from typing import Annotated

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import read_token
from app.db import get_session
from app.models.admin import AdminUser, DraftApiKey

Session = Annotated[AsyncSession, Depends(get_session)]


async def current_admin(request: Request, session: Session) -> AdminUser:
    """Достаёт сотрудника из заголовка Authorization: Bearer <jwt>."""
    header = request.headers.get("authorization", "")
    scheme, _, token = header.partition(" ")
    user_id = read_token(token) if scheme.lower() == "bearer" and token else None
    key = request.headers.get("x-api-key", "")
    if not header and (
        (len(key) == 53 and key.startswith("twc_admin_"))
        or (len(key) == 56 and key.startswith("twc_educator_"))
    ):
        user_id = await session.scalar(
            select(DraftApiKey.owner_id).where(
                DraftApiKey.digest == sha256(key.encode()).hexdigest(),
                DraftApiKey.scope == ("admin" if key.startswith("twc_admin_") else "educator"),
            )
        )
    user = await session.get(AdminUser, user_id) if user_id else None
    if user is None or not user.is_active or user.is_archived:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED,
            "Нужно войти в админку",
            headers={"WWW-Authenticate": "Bearer"},
        )
    request.state.educator_key = not header and (
        key.startswith("twc_educator_") or (bool(key) and user.role == "educator")
    )
    return user


Admin = Annotated[AdminUser, Depends(current_admin)]


def educator_key(request: Request) -> bool:
    return getattr(request.state, "educator_key", False)


async def require_manager(request: Request, user: Admin) -> AdminUser:
    if user.role != "admin" or educator_key(request):
        raise HTTPException(403, "Доступно только администратору")
    return user


Manager = Annotated[AdminUser, Depends(require_manager)]


def require_draft_access(request: Request, published: bool) -> None:
    if published and educator_key(request):
        raise HTTPException(403, "Ключ педагога позволяет работать только с черновиками")
