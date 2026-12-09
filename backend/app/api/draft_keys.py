"""Keys restricted to reading topics and managing unpublished instructions."""

from datetime import datetime
from hashlib import sha256
from secrets import token_urlsafe
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Header, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict
from sqlalchemy import delete, select

from app.api.deps import Admin, Session, educator_key
from app.api.instructions import (
    InstructionInput,
    InstructionOut,
    TopicOut,
    all_topics,
    save_instruction,
)
from app.api.site_display import read_display
from app.models.admin import DraftApiKey
from app.models.instructions import Instruction

router = APIRouter()


class KeyOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    hint: str
    created_at: datetime
    owner_id: int | None
    scope: Literal["draft", "admin", "educator"] = "draft"


class CreatedKey(KeyOut):
    key: str


class DraftInput(InstructionInput):
    is_published: Literal[False] = False


def digest(key: str) -> str:
    return sha256(key.encode()).hexdigest()


def key_access(user: Admin, request: Request):
    if user.role == "admin" and not educator_key(request):
        return True
    return (DraftApiKey.owner_id == user.id) & (DraftApiKey.scope == "educator")


@router.get("/admin/api-keys", response_model=list[KeyOut])
async def list_keys(user: Admin, request: Request, session: Session, response: Response):
    response.headers["Cache-Control"] = "no-store"
    query = select(DraftApiKey).where(key_access(user, request)).order_by(DraftApiKey.id.desc())
    return (await session.scalars(query)).all()


@router.post("/admin/api-keys", response_model=CreatedKey, status_code=201)
async def create_key(
    admin: Admin, session: Session, response: Response, request: Request,
    full_access: bool = False, scope: Literal["draft", "admin", "educator"] | None = None,
):
    limited = admin.role == "educator" or educator_key(request)
    scope = scope or ("admin" if full_access else "educator" if limited else "draft")
    if limited and scope != "educator":
        raise HTTPException(403, "Доступен только ключ педагога")
    key = f"twc_{scope}_" + token_urlsafe(32)
    row = DraftApiKey(
        digest=digest(key), hint=key[-8:], owner_id=None if scope == "draft" else admin.id,
        scope=scope,
    )
    session.add(row)
    await session.commit()
    await session.refresh(row)
    response.headers["Cache-Control"] = "no-store"
    return CreatedKey(
        id=row.id, hint=row.hint, created_at=row.created_at, owner_id=row.owner_id,
        scope=row.scope, key=key,
    )


@router.delete("/admin/api-keys/{key_id}", status_code=204)
async def revoke_key(key_id: int, user: Admin, request: Request, session: Session):
    result = await session.execute(delete(DraftApiKey).where(
        DraftApiKey.id == key_id, key_access(user, request)
    ))
    if not result.rowcount:
        raise HTTPException(404, "Ключ не найден")
    await session.commit()


async def require_key(session: Session, x_api_key: Annotated[str | None, Header()] = None):
    if not x_api_key or not x_api_key.startswith("twc_draft_") or len(x_api_key) != 53:
        raise HTTPException(401, "Нужен действующий API-ключ")
    key = await session.scalar(
        select(DraftApiKey.id).where(
            DraftApiKey.digest == digest(x_api_key), DraftApiKey.scope == "draft"
        )
    )
    if key is None:
        raise HTTPException(401, "Нужен действующий API-ключ")


draft_access = [Depends(require_key)]


@router.get("/drafts/topics", dependencies=draft_access, response_model=list[TopicOut])
async def topics(session: Session):
    return await all_topics(session)


@router.get("/drafts/instructions", dependencies=draft_access, response_model=list[InstructionOut])
async def drafts(session: Session):
    query = select(Instruction).where(Instruction.is_published.is_(False)).order_by(Instruction.id)
    return (await session.scalars(query)).all()


@router.post(
    "/drafts/instructions",
    dependencies=draft_access,
    response_model=InstructionOut,
    status_code=201,
)
async def create_draft(payload: DraftInput, session: Session):
    return await save_instruction(payload, session, Instruction())


@router.put(
    "/drafts/instructions/{instruction_id}",
    dependencies=draft_access,
    response_model=InstructionOut,
)
async def update_draft(instruction_id: int, payload: DraftInput, session: Session):
    await read_display(session, lock=True)
    query = (
        select(Instruction)
        .where(Instruction.id == instruction_id, Instruction.is_published.is_(False))
        .with_for_update()
    )
    row = await session.scalar(query)
    if row is None:
        raise HTTPException(404, "Черновик не найден")
    return await save_instruction(payload, session, row)
