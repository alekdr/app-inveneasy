"""
Autenticación compartida para las rutas del backend.

Verifica el token de Supabase que envía el frontend en la cabecera
`Authorization: Bearer <access_token>` y devuelve el id del usuario dueño
del token. Así ninguna ruta acepta un `user_id` escrito a mano.
"""
from typing import Optional

from fastapi import Header, HTTPException, status
from supabase import Client, create_client

from app.core.config import get_settings


def get_client() -> Client:
    """Crea un cliente de Supabase con la clave de servicio (o la pública)."""
    settings = get_settings()
    key = settings.supabase_service_key or settings.supabase_key

    if not settings.supabase_url or not key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase no está configurado en el backend",
        )

    return create_client(settings.supabase_url, key)


def _fallback_client() -> Client:
    """Cliente sin caché; solo se usa si la dependencia no lo inyecta."""
    return get_client()


def get_authenticated_user_id(
    authorization: Optional[str] = Header(default=None),
) -> str:
    """Devuelve el id del usuario autenticado o lanza 401."""
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token de autenticación requerido",
        )

    token = authorization.split(" ", 1)[1].strip()
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token de autenticación requerido",
        )

    try:
        user_res = _fallback_client().auth.get_user(token)
        if not user_res or not user_res.user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED, detail="Sesión inválida"
            )
        return user_res.user.id
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Token inválido o expirado"
        )
