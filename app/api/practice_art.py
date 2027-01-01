"""Geometric crests for fictional practice champions."""

from math import cos, sin, tau

from fastapi import HTTPException, Response


def emblem(asset: str):
    name, _, ext = asset.partition(".")
    if (
        not name.isascii()
        or not name.isalpha()
        or ext not in ("png", "jpg")
        or len(name) > 40
    ):
        raise HTTPException(404)
    seed = sum(i * ord(c) for i, c in enumerate(name, 1))
    hue = seed * 47 % 360
    sides = 4 + seed % 5
    points = []
    for n in range(2 * sides):
        angle = tau * n / (2 * sides)
        r = 43 if n % 2 == 0 else 22 + seed % 11
        points.append(f"{50 + r * sin(angle):.1f},{50 - r * cos(angle):.1f}")
    box = "0 0 100 100" if ext == "png" else "-175 0 330 100"
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box}" preserveAspectRatio="xMidYMid slice">
    <defs><linearGradient id="ink" x2="1" y2="1"><stop stop-color="hsl({hue},75%,47%)"/>
    <stop offset="1" stop-color="hsl({(hue + 65) % 360},82%,12%)"/></linearGradient></defs>
    <rect x="-200" y="-50" width="400" height="200" fill="url(#ink)"/>
    <g stroke="white" stroke-opacity=".35" fill="none"><circle cx="50" cy="50" r="38"/>
    <circle cx="50" cy="50" r="57"/><circle cx="50" cy="50" r="65"/></g>
    <polygon points="{" ".join(points)}" fill="#081827" stroke="white" stroke-width="2"/>
    <text x="50" y="62" text-anchor="middle" fill="white" font-family="sans-serif" font-size="34" font-weight="bold">{name[0].upper()}</text></svg>"""
    return Response(
        svg,
        media_type="image/svg+xml",
        headers={"Cache-Control": "private, max-age=3600"},
    )
