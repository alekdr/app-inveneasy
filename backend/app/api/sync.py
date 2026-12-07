"""
Offline-First Sync API - Endpoints de sincronización idempotente y resolución de conflictos.
"""
from datetime import datetime, timezone
from typing import Any, Literal, Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Query, status
from pydantic import BaseModel, Field
from supabase import Client, create_client

from app.core.config import get_settings

router = APIRouter(prefix="/sync", tags=["sync"])

SYNCABLE_TABLES = {
    "closet_categories",
    "closet_subcategories",
    "closet_items",
    "routines",
    "routine_logs",
    "financial_transactions",
    "shopping_items",
    "savings",
    "debts",
    "budgets",
    "fixed_expenses",
    "habits",
    "habit_logs",
    "calendar_events",
    "wishlist_items",
    "goals",
    "recipes",
    "recipe_logs",
}


def get_client() -> Client:
    settings = get_settings()
    key = settings.supabase_service_key or settings.supabase_key
    if not settings.supabase_url or not key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase no está configurado en el backend",
        )
    return create_client(settings.supabase_url, key)


def get_authenticated_user_id(
    authorization: Optional[str] = Header(default=None),
    client: Client = Depends(get_client),
) -> str:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token de autenticación requerido",
        )
    token = authorization.split(" ", 1)[1].strip()
    try:
        user_res = client.auth.get_user(token)
        if not user_res or not user_res.user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Sesión inválida")
        return user_res.user.id
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token inválido o expirado")


class SyncOperationIn(BaseModel):
    operation_id: str
    table: str
    record_id: str
    action: Literal["insert", "upsert", "update", "delete"]
    payload: dict[str, Any] = Field(default_factory=dict)
    base_version: Optional[int] = None
    client_updated_at: Optional[str] = None


class SyncPushRequest(BaseModel):
    operations: list[SyncOperationIn] = Field(default_factory=list)


class SyncAckRequest(BaseModel):
    operation_ids: list[str] = Field(default_factory=list)


class ConflictResolveRequest(BaseModel):
    table: str
    record_id: str
    resolution: Literal["keep_local", "keep_server", "merge"]
    local_data: Optional[dict[str, Any]] = None


@router.post("/push")
def sync_push(
    body: SyncPushRequest,
    user_id: str = Depends(get_authenticated_user_id),
    client: Client = Depends(get_client),
):
    results: list[dict[str, Any]] = []
    now_iso = datetime.now(timezone.utc).isoformat()

    for op in body.operations:
        if op.table not in SYNCABLE_TABLES:
            results.append({
                "operation_id": op.operation_id,
                "status": "failed",
                "error": f"Tabla no permitida: {op.table}",
            })
            continue

        # Idempotencia: verificar si esta operación ya fue procesada
        try:
            existing_log = (
                client.table("sync_operations_log")
                .select("operation_id, status")
                .eq("operation_id", op.operation_id)
                .eq("user_id", user_id)
                .execute()
            )
            if existing_log.data:
                results.append({
                    "operation_id": op.operation_id,
                    "status": "synced",
                })
                continue
        except Exception:
            pass

        payload = dict(op.payload)
        payload["user_id"] = user_id
        payload.setdefault("id", op.record_id)
        payload["updated_at"] = now_iso

        try:
            if op.action in ("insert", "upsert"):
                res = client.table(op.table).upsert(payload).execute()
                server_record = res.data[0] if res.data else payload
            elif op.action == "update":
                if op.base_version is not None:
                    curr = (
                        client.table(op.table)
                        .select("*")
                        .eq("id", op.record_id)
                        .eq("user_id", user_id)
                        .execute()
                    )
                    if curr.data:
                        server_row = curr.data[0]
                        server_ver = int(server_row.get("version") or 1)
                        if server_ver > op.base_version:
                            results.append({
                                "operation_id": op.operation_id,
                                "status": "conflict",
                                "server_record": server_row,
                                "error": "Conflicto de versión con el servidor",
                            })
                            continue
                        payload["version"] = server_ver + 1
                res = (
                    client.table(op.table)
                    .update(payload)
                    .eq("id", op.record_id)
                    .eq("user_id", user_id)
                    .execute()
                )
                server_record = res.data[0] if res.data else payload
            elif op.action == "delete":
                # Tombstone si existe columna deleted_at, si no eliminación directa
                try:
                    res = (
                        client.table(op.table)
                        .update({"deleted_at": now_iso, "updated_at": now_iso})
                        .eq("id", op.record_id)
                        .eq("user_id", user_id)
                        .execute()
                    )
                    server_record = res.data[0] if res.data else {"id": op.record_id, "deleted_at": now_iso}
                except Exception:
                    client.table(op.table).delete().eq("id", op.record_id).eq("user_id", user_id).execute()
                    server_record = {"id": op.record_id, "deleted_at": now_iso}

            try:
                client.table("sync_operations_log").upsert({
                    "operation_id": op.operation_id,
                    "user_id": user_id,
                    "table_name": op.table,
                    "record_id": op.record_id,
                    "action": op.action,
                    "status": "synced",
                    "processed_at": now_iso,
                }).execute()
            except Exception:
                pass

            results.append({
                "operation_id": op.operation_id,
                "status": "synced",
                "server_record": server_record,
            })
        except Exception as exc:
            results.append({
                "operation_id": op.operation_id,
                "status": "failed",
                "error": str(exc),
            })

    return {"results": results, "server_time": now_iso}


@router.get("/pull")
def sync_pull(
    since: Optional[str] = Query(default=None),
    user_id: str = Depends(get_authenticated_user_id),
    client: Client = Depends(get_client),
):
    changes: dict[str, list[dict[str, Any]]] = {}
    for table in sorted(SYNCABLE_TABLES):
        try:
            query = client.table(table).select("*").eq("user_id", user_id)
            if since:
                query = query.gte("updated_at", since)
            res = query.execute()
            if res.data:
                changes[table] = res.data
        except Exception:
            continue

    return {
        "changes": changes,
        "server_time": datetime.now(timezone.utc).isoformat(),
    }


@router.post("/ack")
def sync_ack(
    body: SyncAckRequest,
    user_id: str = Depends(get_authenticated_user_id),
    client: Client = Depends(get_client),
):
    return {
        "acknowledged": len(body.operation_ids),
        "user_id": user_id,
    }


@router.get("/status")
def sync_status(
    user_id: str = Depends(get_authenticated_user_id),
    client: Client = Depends(get_client),
):
    last_processed = None
    try:
        res = (
            client.table("sync_operations_log")
            .select("processed_at")
            .eq("user_id", user_id)
            .order("processed_at", desc=True)
            .limit(1)
            .execute()
        )
        if res.data:
            last_processed = res.data[0].get("processed_at")
    except Exception:
        pass

    return {
        "status": "ok",
        "user_id": user_id,
        "last_synced_at": last_processed,
        "server_time": datetime.now(timezone.utc).isoformat(),
    }


@router.post("/conflicts/resolve")
def resolve_conflict(
    body: ConflictResolveRequest,
    user_id: str = Depends(get_authenticated_user_id),
    client: Client = Depends(get_client),
):
    if body.table not in SYNCABLE_TABLES:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Tabla no válida")

    now_iso = datetime.now(timezone.utc).isoformat()
    if body.resolution == "keep_server":
        res = (
            client.table(body.table)
            .select("*")
            .eq("id", body.record_id)
            .eq("user_id", user_id)
            .execute()
        )
        return {"resolved": True, "record": res.data[0] if res.data else None}

    if not body.local_data:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Se requiere local_data")

    payload = dict(body.local_data)
    payload["user_id"] = user_id
    payload["id"] = body.record_id
    payload["updated_at"] = now_iso
    res = client.table(body.table).upsert(payload).execute()
    return {"resolved": True, "record": res.data[0] if res.data else payload}
