"""Version 1 API router aggregation."""

from fastapi import APIRouter

from app.api.v1 import agents, auth, chat, conversations, files, images, location, media, memories, projects, providers, settings, usage, voices

api_v1_router = APIRouter(prefix="/api/v1")
api_v1_router.include_router(auth.router)
api_v1_router.include_router(providers.router)
api_v1_router.include_router(chat.router)
api_v1_router.include_router(conversations.router)
api_v1_router.include_router(settings.router)
api_v1_router.include_router(files.router)
api_v1_router.include_router(images.router)
api_v1_router.include_router(location.router)
api_v1_router.include_router(media.router)
api_v1_router.include_router(memories.router)
api_v1_router.include_router(usage.router)
api_v1_router.include_router(agents.router)
api_v1_router.include_router(projects.router)
api_v1_router.include_router(voices.router)
