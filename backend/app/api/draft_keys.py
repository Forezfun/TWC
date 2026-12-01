"""Keys restricted to reading topics and managing unpublished instructions."""

from datetime import datetime
from hashlib import sha256
from secrets import token_urlsafe
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Header, HTTPException, Response
from pydantic import BaseModel, ConfigDict
from sqlalchemy import delete, select

from app.api.deps import Admin, Session, current_admin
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
staff = [Depends(current_admin)]


class KeyOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    hint: str
    created_at: datetime
    owner_id: int | None


class CreatedKey(KeyOut):
    key: str


class DraftInput(InstructionInput):
    is_published: Literal[False] = False


def digest(key: str) -> str:
    return sha256(key.encode()).hexdigest()


@router.get("/admin/api-keys", dependencies=staff, response_model=list[KeyOut])
async def list_keys(session: Session, response: Response):
    response.headers["Cache-Control"] = "no-store"
    return (await session.scalars(select(DraftApiKey).order_by(DraftApiKey.id.desc()))).all()


@router.post("/admin/api-keys", dependencies=staff, response_model=CreatedKey, status_code=201)
async def create_key(admin: Admin, session: Session, response: Response, full_access: bool = False):
    prefix = "twc_admin_" if full_access else "twc_draft_"
    key = prefix + token_urlsafe(32)
    row = DraftApiKey(digest=digest(key), hint=key[-8:], owner_id=admin.id if full_access else None)
    session.add(row)
    await session.commit()
    await session.refresh(row)
    response.headers["Cache-Control"] = "no-store"
    return CreatedKey(
        id=row.id, hint=row.hint, created_at=row.created_at, owner_id=row.owner_id, key=key
    )


@router.delete("/admin/api-keys/{key_id}", dependencies=staff, status_code=204)
async def revoke_key(key_id: int, session: Session):
    await session.execute(delete(DraftApiKey).where(DraftApiKey.id == key_id))
    await session.commit()


async def require_key(session: Session, x_api_key: Annotated[str | None, Header()] = None):
    if not x_api_key or not x_api_key.startswith("twc_draft_") or len(x_api_key) != 53:
        raise HTTPException(401, "Нужен действующий API-ключ")
    key = await session.scalar(
        select(DraftApiKey.id).where(DraftApiKey.digest == digest(x_api_key))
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
