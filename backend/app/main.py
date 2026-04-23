"""FastAPI proxy for Xtream Codes IPTV panels.

Why a proxy?
  * Upstream IPTV servers often refuse requests without a realistic
    ``User-Agent`` header (the API connection resets otherwise).
  * Stream endpoints typically geo-block non-residential IPs, but a
    backend deployed in an EU region can reach them.
  * It keeps the upstream host out of the browser's URL bar so it is less
    likely to be filtered by restrictive networks.

The backend is stateless: the IPTV credentials are sent on every request
by the frontend. They are never logged or persisted here.
"""

from __future__ import annotations

import logging
from typing import Any
from urllib.parse import urlencode

import httpx
from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse

logger = logging.getLogger("iptv")
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")

BROWSER_UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36"
)

# Upstream can be slow, especially for VOD metadata.
HTTP_TIMEOUT = httpx.Timeout(connect=15.0, read=60.0, write=30.0, pool=None)
# Generous limits so many concurrent segment fetches do not starve each other.
HTTP_LIMITS = httpx.Limits(max_connections=200, max_keepalive_connections=50)

app = FastAPI(title="IPTV Proxy", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"],
)


def _normalize_host(host: str) -> str:
    """Return ``scheme://host[:port]`` without trailing slash."""
    host = host.strip()
    if not host:
        raise HTTPException(status_code=400, detail="host is required")
    if "://" not in host:
        host = f"http://{host}"
    return host.rstrip("/")


def _forward_headers(request: Request) -> dict[str, str]:
    """Copy a minimal set of headers from the client to the upstream."""
    headers = {"User-Agent": BROWSER_UA, "Accept": "*/*"}
    # Pass through range requests so seeking on VOD works correctly.
    if rng := request.headers.get("range"):
        headers["Range"] = rng
    return headers


@app.get("/healthz")
def healthz() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/auth")
async def auth(
    host: str = Query(...),
    username: str = Query(...),
    password: str = Query(...),
) -> JSONResponse:
    """Verify credentials and return account/server info."""
    base = _normalize_host(host)
    url = f"{base}/player_api.php?{urlencode({'username': username, 'password': password})}"
    async with httpx.AsyncClient(timeout=HTTP_TIMEOUT, limits=HTTP_LIMITS, follow_redirects=True) as client:
        try:
            r = await client.get(url, headers={"User-Agent": BROWSER_UA})
        except httpx.HTTPError as e:
            raise HTTPException(status_code=502, detail=f"upstream error: {e}") from e
    if r.status_code != 200:
        raise HTTPException(status_code=r.status_code, detail="authentication failed")
    try:
        data: dict[str, Any] = r.json()
    except ValueError as e:
        raise HTTPException(status_code=502, detail="invalid upstream response") from e
    if data.get("user_info", {}).get("auth") != 1:
        raise HTTPException(status_code=401, detail="invalid credentials")
    return JSONResponse(data)


@app.get("/api/xtream")
async def xtream(
    request: Request,
    host: str = Query(...),
    username: str = Query(...),
    password: str = Query(...),
    action: str = Query(...),
    category_id: str | None = Query(default=None),
    series_id: str | None = Query(default=None),
    vod_id: str | None = Query(default=None),
    stream_id: str | None = Query(default=None),
) -> JSONResponse:
    """Generic passthrough for ``/player_api.php`` actions."""
    del request
    base = _normalize_host(host)
    params: dict[str, str] = {
        "username": username,
        "password": password,
        "action": action,
    }
    if category_id is not None:
        params["category_id"] = category_id
    if series_id is not None:
        params["series_id"] = series_id
    if vod_id is not None:
        params["vod_id"] = vod_id
    if stream_id is not None:
        params["stream_id"] = stream_id

    url = f"{base}/player_api.php?{urlencode(params)}"
    async with httpx.AsyncClient(timeout=HTTP_TIMEOUT, limits=HTTP_LIMITS, follow_redirects=True) as client:
        try:
            r = await client.get(url, headers={"User-Agent": BROWSER_UA})
        except httpx.HTTPError as e:
            raise HTTPException(status_code=502, detail=f"upstream error: {e}") from e
    if r.status_code != 200:
        raise HTTPException(status_code=r.status_code, detail=r.text[:200] or "upstream error")
    try:
        return JSONResponse(r.json())
    except ValueError:
        # Some actions return an empty body; normalize to an empty list.
        return JSONResponse([])


def _guess_media_type(url: str, upstream_ct: str | None) -> str:
    u = url.lower()
    if u.endswith(".m3u8"):
        return "application/vnd.apple.mpegurl"
    if u.endswith(".ts"):
        return "video/mp2t"
    if u.endswith(".mp4"):
        return "video/mp4"
    if u.endswith(".mkv"):
        return "video/x-matroska"
    if u.endswith(".avi"):
        return "video/x-msvideo"
    return upstream_ct or "application/octet-stream"


async def _proxy_stream(upstream_url: str, request: Request) -> StreamingResponse:
    """Stream the upstream response back to the client.

    For HLS playlists (``.m3u8``) we buffer fully so we can rewrite absolute
    segment URLs to route through this proxy. Everything else is streamed.
    """
    headers = _forward_headers(request)
    client = httpx.AsyncClient(timeout=HTTP_TIMEOUT, limits=HTTP_LIMITS, follow_redirects=True)
    try:
        req = client.build_request("GET", upstream_url, headers=headers)
        r = await client.send(req, stream=True)
    except httpx.HTTPError as e:
        await client.aclose()
        raise HTTPException(status_code=502, detail=f"upstream error: {e}") from e

    if r.status_code >= 400:
        body = await r.aread()
        await r.aclose()
        await client.aclose()
        raise HTTPException(status_code=r.status_code, detail=body[:200].decode("utf-8", "replace") or "upstream error")

    # Buffer HLS playlists so we can rewrite them.
    upstream_ct = r.headers.get("content-type", "")
    is_m3u8 = "mpegurl" in upstream_ct.lower() or upstream_url.lower().split("?", 1)[0].endswith(".m3u8")
    if is_m3u8:
        body = await r.aread()
        await r.aclose()
        await client.aclose()
        text = body.decode("utf-8", "replace")
        rewritten = _rewrite_m3u8(text, upstream_url)
        return StreamingResponse(
            iter([rewritten.encode("utf-8")]),
            status_code=r.status_code,
            media_type="application/vnd.apple.mpegurl",
            headers={"Cache-Control": "no-cache"},
        )

    async def body_iter():
        try:
            async for chunk in r.aiter_raw():
                yield chunk
        finally:
            await r.aclose()
            await client.aclose()

    response_headers: dict[str, str] = {}
    for h in ("content-length", "content-range", "accept-ranges", "cache-control"):
        v = r.headers.get(h)
        if v:
            response_headers[h] = v

    return StreamingResponse(
        body_iter(),
        status_code=r.status_code,
        media_type=_guess_media_type(upstream_url, upstream_ct),
        headers=response_headers,
    )


def _rewrite_m3u8(text: str, upstream_url: str) -> str:
    """Rewrite absolute URLs in an HLS playlist so they go through this proxy."""
    from urllib.parse import quote, urljoin

    out_lines: list[str] = []
    for line in text.splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#"):
            # Handle URI attributes in tags like EXT-X-KEY, EXT-X-MAP.
            out_lines.append(_rewrite_tag_uri(line, upstream_url))
            continue
        absolute = urljoin(upstream_url, stripped)
        out_lines.append(f"/api/proxy?u={quote(absolute, safe='')}")
    return "\n".join(out_lines) + ("\n" if text.endswith("\n") else "")


def _rewrite_tag_uri(line: str, upstream_url: str) -> str:
    from urllib.parse import quote, urljoin

    key = 'URI="'
    idx = line.find(key)
    if idx == -1:
        return line
    start = idx + len(key)
    end = line.find('"', start)
    if end == -1:
        return line
    original = line[start:end]
    absolute = urljoin(upstream_url, original)
    proxied = f"/api/proxy?u={quote(absolute, safe='')}"
    return line[:start] + proxied + line[end:]


@app.get("/api/proxy")
async def proxy(request: Request, u: str = Query(..., description="absolute upstream URL")) -> StreamingResponse:
    """Generic URL passthrough used by rewritten HLS segment URIs."""
    if not u.startswith(("http://", "https://")):
        raise HTTPException(status_code=400, detail="invalid URL")
    return await _proxy_stream(u, request)


@app.get("/api/stream/{kind}/{stream_id}.{ext}")
async def stream(
    request: Request,
    kind: str,
    stream_id: str,
    ext: str,
    host: str = Query(...),
    username: str = Query(...),
    password: str = Query(...),
) -> StreamingResponse:
    """Proxy a live/VOD/series stream.

    ``kind`` is one of ``live``, ``movie``, ``series``. The upstream URL
    convention is ``<host>/<kind>/<user>/<pass>/<stream_id>.<ext>``.
    """
    if kind not in {"live", "movie", "series"}:
        raise HTTPException(status_code=400, detail="invalid kind")
    base = _normalize_host(host)
    upstream = f"{base}/{kind}/{username}/{password}/{stream_id}.{ext}"
    return await _proxy_stream(upstream, request)


@app.get("/api/timeshift/{stream_id}")
async def timeshift(
    request: Request,
    stream_id: str,
    host: str = Query(...),
    username: str = Query(...),
    password: str = Query(...),
    duration: int = Query(..., description="minutes"),
    start: str = Query(..., description="YYYY-MM-DD:HH-MM"),
) -> StreamingResponse:
    """Proxy catch-up/timeshift streams."""
    base = _normalize_host(host)
    upstream = f"{base}/streaming/timeshift.php?{urlencode({'username': username, 'password': password, 'stream': stream_id, 'start': start, 'duration': duration})}"
    return await _proxy_stream(upstream, request)
