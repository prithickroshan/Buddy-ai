"""Intelligent media intent classification and retrieval (images, products, videos, websites)."""

import ipaddress
import os
import re
from typing import Any, Dict, List, Optional
from urllib.parse import urlparse
import httpx

from app.services.image_generation_service import is_image_generation_intent


def classify_media_intent(message: str, has_images: bool = False) -> Dict[str, Any]:
    """Determine the appropriate media action from a user prompt."""
    if has_images:
        return {"intent": "image_identify", "query": message}

    text = (message or "").strip()
    lowered = text.lower()

    # 1. Website preview
    url_match = re.search(r"(https?://[^\s]+)", text)
    if url_match and any(k in lowered for k in ("show", "preview", "open", "screenshot", "website", "site")):
        return {"intent": "website_preview", "query": url_match.group(1)}

    # 2. Image generation
    is_img_gen, cleaned_prompt = is_image_generation_intent(text, has_images=has_images)
    if is_img_gen:
        return {"intent": "image_generate", "query": cleaned_prompt}

    # 3. Video search
    if any(k in lowered for k in ("find a video", "show me a video", "video of", "videos about", "search video")):
        return {"intent": "video_search", "query": text}

    # 4. Product search
    if any(k in lowered for k in ("find a product", "buy ", "shop for", "compare prices", "product ", "headphones", "laptop under")):
        return {"intent": "product_search", "query": text}

    # 5. Show / find an image
    if any(
        k in lowered
        for k in (
            "show me an image",
            "show an image",
            "show me a picture",
            "show a picture",
            "picture of",
            "photo of",
            "image of",
            "pictures of",
            "photos of",
            "images of",
        )
    ):
        clean_q = re.sub(
            r"^(show me|show|find|get)\s+(an?\s+)?(image|picture|photo|pictures|photos|images)\s+(of\s+)?",
            "",
            lowered,
        ).strip(" .?!")
        return {"intent": "image_search", "query": clean_q or text}

    return {"intent": "none", "query": text}


async def search_wikimedia_images(query: str, limit: int = 4) -> List[Dict[str, Any]]:
    """Retrieve real, attributed public images from Wikimedia Commons API."""
    params = {
        "action": "query",
        "generator": "search",
        "gsrsearch": query,
        "gsrnamespace": 6,
        "gsrlimit": limit,
        "prop": "imageinfo",
        "iiprop": "url|mime|extmetadata",
        "iiurlwidth": 800,
        "format": "json",
    }
    headers = {"User-Agent": "BuddyAI/1.0 (https://buddy-ai.local)"}
    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.get("https://commons.wikimedia.org/w/api.php", params=params, headers=headers)
    if resp.status_code != 200:
        return []

    pages = resp.json().get("query", {}).get("pages", {})
    results: List[Dict[str, Any]] = []
    for page in pages.values():
        infos = page.get("imageinfo") or []
        if not infos:
            continue
        info = infos[0]
        mime = info.get("mime", "")
        if not mime.startswith("image/"):
            continue
        url = info.get("thumburl") or info.get("url")
        if not url:
            continue
        results.append(
            {
                "title": page.get("title", "").replace("File:", ""),
                "url": url,
                "source_url": info.get("descriptionurl") or url,
                "source": "Wikimedia Commons",
            }
        )
    return results[:limit]


def _is_public_http_url(url: str) -> bool:
    try:
        parsed = urlparse(url)
        if parsed.scheme not in ("http", "https") or not parsed.hostname:
            return False
        host = parsed.hostname.lower()
        if host in ("localhost", "127.0.0.1", "::1"):
            return False
        try:
            ip = ipaddress.ip_address(host)
            if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved:
                return False
        except ValueError:
            pass
        return True
    except Exception:
        return False


async def fetch_website_preview(url: str) -> Dict[str, Any]:
    """Safely fetch public website metadata (title, description, og:image) for preview cards."""
    if not _is_public_http_url(url):
        return {"ok": False, "error": "Only public HTTP/HTTPS URLs can be previewed."}

    try:
        async with httpx.AsyncClient(timeout=10.0, follow_redirects=True) as client:
            resp = await client.get(url, headers={"User-Agent": "BuddyAI-Preview/1.0"})
        if resp.status_code >= 400:
            return {"ok": False, "error": f"Website returned HTTP {resp.status_code}."}
        html = resp.text[:100000]
    except httpx.RequestError:
        return {"ok": False, "error": "Could not reach the requested website."}

    title_m = re.search(r"<title[^>]*>(.*?)</title>", html, re.IGNORECASE | re.DOTALL)
    desc_m = re.search(
        r'<meta[^>]+name=["\']description["\'][^>]+content=["\'](.*?)["\']',
        html,
        re.IGNORECASE,
    )
    og_img_m = re.search(
        r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\'](.*?)["\']',
        html,
        re.IGNORECASE,
    )

    return {
        "ok": True,
        "url": url,
        "title": (title_m.group(1).strip() if title_m else url)[:160],
        "description": (desc_m.group(1).strip() if desc_m else "")[:300],
        "image_url": og_img_m.group(1).strip() if og_img_m else None,
    }


async def search_videos(query: str, limit: int = 4) -> Dict[str, Any]:
    """Search videos via YouTube Data API v3 if YOUTUBE_API_KEY is configured."""
    api_key = os.getenv("YOUTUBE_API_KEY", "").strip()
    if not api_key:
        return {
            "configured": False,
            "videos": [],
            "message": "No video search API (YOUTUBE_API_KEY) is configured on the backend.",
        }

    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.get(
            "https://www.googleapis.com/youtube/v3/search",
            params={"part": "snippet", "q": query, "type": "video", "maxResults": limit, "key": api_key},
        )
    if resp.status_code != 200:
        return {"configured": True, "videos": [], "message": "Video search failed."}

    items = []
    for it in resp.json().get("items", []):
        vid = it.get("id", {}).get("videoId")
        snip = it.get("snippet", {})
        if vid:
            items.append(
                {
                    "video_id": vid,
                    "title": snip.get("title", ""),
                    "channel": snip.get("channelTitle", ""),
                    "thumbnail_url": snip.get("thumbnails", {}).get("medium", {}).get("url"),
                    "url": f"https://www.youtube.com/watch?v={vid}",
                }
            )
    return {"configured": True, "videos": items}


async def search_products(query: str) -> Dict[str, Any]:
    """Product search requires an authorized product/shopping API integration."""
    api_key = os.getenv("SHOPPING_API_KEY", "").strip()
    if not api_key:
        return {
            "configured": False,
            "products": [],
            "message": "No live product/shopping API (SHOPPING_API_KEY) is configured.",
        }
    return {"configured": True, "products": []}
