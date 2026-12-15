#!/usr/bin/env python3
"""
Generate a geographically accurate, self-contained Tamil Nadu 38-District
Route Network SVG and high-resolution PNG from data/tamilnadu-districts.geojson.
"""

import base64
import html
import io
import json
import math
import os
from PIL import Image, ImageDraw, ImageFont

GEOJSON_PATH = os.path.join("data", "tamilnadu-districts.geojson")
DEST_DIR = os.path.join("public", "images", "destinations")
OUT_SVG_PUBLIC = os.path.join("public", "images", "tamil-nadu-route-map.svg")
OUT_SVG_ROOT = os.path.join("images", "tamil-nadu-route-map.svg")
OUT_PNG_PUBLIC = os.path.join("public", "images", "tamil-nadu-route-map.png")
OUT_PNG_ROOT = os.path.join("images", "tamil-nadu-route-map.png")

# 16 Verified Destinations (city-level coordinates)
DESTINATIONS = [
    {"name": "Chennai", "lat": 13.0827, "lng": 80.2707, "img": "chennai.webp", "label_dx": 10, "label_dy": -10, "anchor": "start",
     "callout": (925, 140)},
    {"name": "Vellore", "lat": 12.9165, "lng": 79.1325, "img": "vellore.webp", "label_dx": 0, "label_dy": -13, "anchor": "middle",
     "callout": None},
    {"name": "Hosur", "lat": 12.7409, "lng": 77.8253, "img": "hosur.webp", "label_dx": -10, "label_dy": -6, "anchor": "end",
     "callout": (90, 195)},
    {"name": "Yercaud", "lat": 11.7753, "lng": 78.2090, "img": "yercaud.webp", "label_dx": 10, "label_dy": -9, "anchor": "start",
     "callout": None},
    {"name": "Salem", "lat": 11.6643, "lng": 78.1460, "img": "salem.webp", "label_dx": -12, "label_dy": 10, "anchor": "end",
     "callout": (90, 345)},
    {"name": "Ooty", "lat": 11.4102, "lng": 76.6950, "img": "ooty.webp", "label_dx": -14, "label_dy": -10, "anchor": "end",
     "callout": (90, 495)},
    {"name": "Erode", "lat": 11.3410, "lng": 77.7172, "img": "erode.webp", "label_dx": 8, "label_dy": -8, "anchor": "start",
     "callout": None},
    {"name": "Coimbatore", "lat": 11.0168, "lng": 76.9558, "img": "coimbatore.webp", "label_dx": -10, "label_dy": 14, "anchor": "end",
     "callout": (90, 645)},
    {"name": "Kumbakonam", "lat": 10.9602, "lng": 79.3845, "img": "kumbakonam.webp", "label_dx": 10, "label_dy": -10, "anchor": "start",
     "callout": (925, 345)},
    {"name": "Trichy", "lat": 10.7905, "lng": 78.7047, "img": "trichy.webp", "label_dx": -10, "label_dy": -8, "anchor": "end",
     "callout": None},
    {"name": "Thanjavur", "lat": 10.7870, "lng": 79.1378, "img": "thanjavur.webp", "label_dx": 8, "label_dy": 18, "anchor": "start",
     "callout": (925, 505)},
    {"name": "Kodaikanal", "lat": 10.2381, "lng": 77.4892, "img": "kodaikanal.webp", "label_dx": -10, "label_dy": 4, "anchor": "end",
     "callout": (90, 795)},
    {"name": "Madurai", "lat": 9.9252, "lng": 78.1198, "img": "madurai.webp", "label_dx": 10, "label_dy": 14, "anchor": "start",
     "callout": (925, 665)},
    {"name": "Rameswaram", "lat": 9.2881, "lng": 79.3129, "img": "rameswaram.webp", "label_dx": 10, "label_dy": -8, "anchor": "start",
     "callout": (925, 825)},
    {"name": "Tirunelveli", "lat": 8.7139, "lng": 77.7567, "img": "tirunelveli.webp", "label_dx": -12, "label_dy": 2, "anchor": "end",
     "callout": (90, 945)},
    {"name": "Kanyakumari", "lat": 8.0883, "lng": 77.5385, "img": "kanyakumari.webp", "label_dx": 10, "label_dy": 14, "anchor": "start",
     "callout": (925, 975)},
]

ROUTES = [
    ("Chennai", "Salem"),
    ("Chennai", "Trichy"),
    ("Chennai", "Madurai"),
    ("Chennai", "Coimbatore"),
    ("Coimbatore", "Ooty"),
    ("Salem", "Erode"),
    ("Salem", "Madurai"),
    ("Trichy", "Thanjavur"),
    ("Madurai", "Rameswaram"),
    ("Madurai", "Kanyakumari"),
    ("Trichy", "Kumbakonam"),
    ("Salem", "Yercaud"),
]

SVG_W = 1120
SVG_H = 1360
MAP_LEFT = 225
MAP_TOP = 115
MAP_W = 640
MAP_H = 920


def ring_area_and_centroid(ring):
    if len(ring) < 3:
        return 0.0, (ring[0][0], ring[0][1]) if ring else (0.0, 0.0)
    area2 = 0.0
    cx = 0.0
    cy = 0.0
    for i in range(len(ring) - 1):
        x0, y0 = ring[i]
        x1, y1 = ring[i + 1]
        cross = x0 * y1 - x1 * y0
        area2 += cross
        cx += (x0 + x1) * cross
        cy += (y0 + y1) * cross
    if abs(area2) < 1e-12:
        xs = [p[0] for p in ring]
        ys = [p[1] for p in ring]
        return 0.0, (sum(xs) / len(xs), sum(ys) / len(ys))
    return abs(area2) * 0.5, (cx / (3.0 * area2), cy / (3.0 * area2))


def main():
    with open(GEOJSON_PATH, "r", encoding="utf-8") as f:
        geojson = json.load(f)

    features = sorted(
        geojson["features"],
        key=lambda ft: (ft.get("properties", {}).get("dtname") or "").lower(),
    )
    assert len(features) == 38, f"Expected 38 districts, found {len(features)}"

    all_lons, all_lats = [], []
    for ft in features:
        geom = ft["geometry"]
        polys = [geom["coordinates"]] if geom["type"] == "Polygon" else geom["coordinates"]
        for poly in polys:
            for ring in poly:
                for lon, lat in ring:
                    all_lons.append(lon)
                    all_lats.append(lat)

    min_lon, max_lon = min(all_lons), max(all_lons)
    min_lat, max_lat = min(all_lats), max(all_lats)
    mid_lat = (min_lat + max_lat) / 2.0
    cos_lat = math.cos(math.radians(mid_lat))

    geo_w = (max_lon - min_lon) * cos_lat
    geo_h = max_lat - min_lat
    scale = min(MAP_W / geo_w, MAP_H / geo_h)
    offset_x = MAP_LEFT + (MAP_W - geo_w * scale) / 2.0
    offset_y = MAP_TOP + (MAP_H - geo_h * scale) / 2.0

    def project(lon, lat):
        x = offset_x + (lon - min_lon) * cos_lat * scale
        y = offset_y + (max_lat - lat) * scale
        return round(x, 2), round(y, 2)

    dest_b64 = {}
    for d in DESTINATIONS:
        p = os.path.join(DEST_DIR, d["img"])
        with Image.open(p) as im:
            buf = io.BytesIO()
            im.resize((96, 96), Image.Resampling.LANCZOS).save(buf, format="JPEG", quality=80)
            dest_b64[d["name"]] = "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode("ascii")

    dest_by_name = {}
    for d in DESTINATIONS:
        px, py = project(d["lng"], d["lat"])
        dest_by_name[d["name"]] = {**d, "x": px, "y": py}

    svg = []
    svg.append(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {SVG_W} {SVG_H}" width="{SVG_W}" height="{SVG_H}" role="img" aria-labelledby="tnMapTitle tnMapDesc">')
    svg.append('  <title id="tnMapTitle">YazhGo Taxi — Tamil Nadu 38-District Route Network Map</title>')
    svg.append('  <desc id="tnMapDesc">Geographically accurate map of Tamil Nadu showing all 38 districts, 16 major destinations with photographs, and illustrative taxi route connections.</desc>')
    svg.append("  <defs>")
    svg.append('    <radialGradient id="navyBg" cx="50%" cy="42%" r="65%">')
    svg.append('      <stop offset="0%" stop-color="#132342"/>')
    svg.append('      <stop offset="100%" stop-color="#070E1C"/>')
    svg.append("    </radialGradient>")
    svg.append('    <linearGradient id="stateFill" x1="0%" y1="0%" x2="100%" y2="100%">')
    svg.append('      <stop offset="0%" stop-color="#193058"/>')
    svg.append('      <stop offset="100%" stop-color="#10203D"/>')
    svg.append("    </linearGradient>")
    for d in DESTINATIONS:
        if d["callout"]:
            cx, cy = d["callout"]
            svg.append(f'    <clipPath id="clip-{d["name"].lower()}"><rect x="{cx}" y="{cy}" width="68" height="68" rx="10" ry="10"/></clipPath>')
    svg.append("  </defs>")

    svg.append(f'  <rect width="{SVG_W}" height="{SVG_H}" fill="url(#navyBg)" rx="20"/>')

    # Subtle graticule lines
    svg.append('  <g stroke="#1E345A" stroke-width="0.7" stroke-dasharray="4 6" opacity="0.55">')
    for lat_tick in (8, 9, 10, 11, 12, 13):
        _, gy = project(min_lon, lat_tick)
        svg.append(f'    <line x1="36" y1="{gy}" x2="{SVG_W - 36}" y2="{gy}"/>')
        svg.append(f'    <text x="42" y="{gy - 5}" fill="#5E7CA8" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="10" stroke="none">{lat_tick}°N</text>')
    for lon_tick in (77, 78, 79, 80):
        gx, _ = project(lon_tick, min_lat)
        svg.append(f'    <line x1="{gx}" y1="92" x2="{gx}" y2="1055"/>')
        svg.append(f'    <text x="{gx + 4}" y="1048" fill="#5E7CA8" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="10" stroke="none">{lon_tick}°E</text>')
    svg.append("  </g>")

    # Header branding
    svg.append('  <text x="560" y="44" text-anchor="middle" fill="#D4AF6A" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="13" font-weight="800" letter-spacing="3">YAZHGO TAXI • TAMIL NADU ROUTE NETWORK</text>')
    svg.append('  <text x="560" y="74" text-anchor="middle" fill="#FFFFFF" font-family="Playfair Display, Georgia, serif" font-size="28" font-weight="700">All 38 Districts &amp; Major Destinations</text>')

    svg.append('  <text x="955" y="255" text-anchor="middle" fill="#3B5B8C" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="13" font-weight="700" letter-spacing="4" opacity="0.65">BAY OF BENGAL</text>')
    svg.append('  <text x="545" y="1040" text-anchor="middle" fill="#3B5B8C" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="12" font-weight="700" letter-spacing="4" opacity="0.65">INDIAN OCEAN</text>')

    # 1. All 38 authentic district polygons
    district_records = []
    svg.append('  <g id="tamilnadu-districts">')
    for idx, ft in enumerate(features, start=1):
        dtname = ft["properties"]["dtname"]
        geom = ft["geometry"]
        polys = [geom["coordinates"]] if geom["type"] == "Polygon" else geom["coordinates"]
        path_cmds = []
        best_area = -1.0
        best_centroid = (0.0, 0.0)

        for poly in polys:
            for r_idx, ring in enumerate(poly):
                pts = [project(lon, lat) for lon, lat in ring]
                if r_idx == 0:
                    area, cent = ring_area_and_centroid(pts)
                    if area > best_area:
                        best_area = area
                        best_centroid = cent
                cmd = "M " + " L ".join(f"{x} {y}" for x, y in pts) + " Z"
                path_cmds.append(cmd)

        d_attr = " ".join(path_cmds)
        svg.append(f'    <path id="dist-{idx}" d="{d_attr}" fill="url(#stateFill)" stroke="#385C94" stroke-width="1.1" stroke-linejoin="round"><title>{html.escape(dtname)}</title></path>')
        district_records.append((idx, dtname, best_centroid[0], best_centroid[1], best_area))
    svg.append("  </g>")

    # Gold perimeter highlight
    svg.append('  <g id="tamilnadu-outline-accent" pointer-events="none" opacity="0.45">')
    for ft in features:
        geom = ft["geometry"]
        polys = [geom["coordinates"]] if geom["type"] == "Polygon" else geom["coordinates"]
        path_cmds = []
        for poly in polys:
            for ring in poly:
                pts = [project(lon, lat) for lon, lat in ring]
                path_cmds.append("M " + " L ".join(f"{x} {y}" for x, y in pts) + " Z")
        svg.append(f'    <path d="{" ".join(path_cmds)}" fill="none" stroke="#D4AF6A" stroke-width="0.65" stroke-linejoin="round"/>')
    svg.append("  </g>")

    # 2. All 38 numbered district labels at polygon centroids
    svg.append('  <g id="district-numbers">')
    for idx, dtname, cx, cy, area in district_records:
        svg.append(f'    <circle cx="{cx:.1f}" cy="{cy:.1f}" r="8.5" fill="#0B162C" stroke="#4D73AB" stroke-width="0.9" opacity="0.88"/>')
        svg.append(f'    <text x="{cx:.1f}" y="{cy + 3.2:.1f}" text-anchor="middle" fill="#9FC0EC" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="9" font-weight="700">{idx}</text>')
    svg.append("  </g>")

    # 3. 12 illustrative schematic route connections
    svg.append('  <g id="illustrative-routes">')
    for a_name, b_name in ROUTES:
        a = dest_by_name[a_name]
        b = dest_by_name[b_name]
        svg.append(f'    <line x1="{a["x"]}" y1="{a["y"]}" x2="{b["x"]}" y2="{b["y"]}" stroke="#D4AF6A" stroke-width="2" stroke-dasharray="7 5" opacity="0.78"/>')
    svg.append("  </g>")

    # 4. External photo callouts with thin leader lines to exact city coordinates
    svg.append('  <g id="destination-photo-callouts">')
    for d in DESTINATIONS:
        if not d["callout"]:
            continue
        p = dest_by_name[d["name"]]
        cx, cy = d["callout"]
        lx = cx + 68 if cx < 500 else cx
        ly = cy + 34
        svg.append(f'    <line x1="{lx}" y1="{ly}" x2="{p["x"]}" y2="{p["y"]}" stroke="#D4AF6A" stroke-width="1.15" stroke-dasharray="3 3" opacity="0.8"/>')
        svg.append(f'    <rect x="{cx - 3}" y="{cy - 3}" width="150" height="74" rx="12" fill="#0D1930" stroke="#D4AF6A" stroke-width="1.4"/>')
        svg.append(f'    <image href="{dest_b64[d["name"]]}" x="{cx}" y="{cy}" width="68" height="68" preserveAspectRatio="xMidYMid slice" clip-path="url(#clip-{d["name"].lower()})"/>')
        svg.append(f'    <text x="{cx + 75}" y="{cy + 32}" fill="#FFFFFF" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="11" font-weight="800">{html.escape(d["name"])}</text>')
        svg.append(f'    <text x="{cx + 75}" y="{cy + 47}" fill="#D4AF6A" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="9" font-weight="600">Taxi Hub</text>')
    svg.append("  </g>")

    # 5. All 16 destination markers & city labels at exact projected coordinates
    svg.append('  <g id="destination-markers">')
    for d in DESTINATIONS:
        p = dest_by_name[d["name"]]
        px, py = p["x"], p["y"]
        svg.append(f'    <circle cx="{px}" cy="{py}" r="8" fill="#D4AF6A" opacity="0.25"/>')
        svg.append(f'    <circle cx="{px}" cy="{py}" r="5" fill="#D4AF6A" stroke="#FFFFFF" stroke-width="1.8"/>')
        tx = px + d["label_dx"]
        ty = py + d["label_dy"]
        svg.append(f'    <text x="{tx}" y="{ty}" text-anchor="{d["anchor"]}" fill="#FFFFFF" stroke="#070E1C" stroke-width="3" paint-order="stroke" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="12" font-weight="800">{html.escape(d["name"])}</text>')
    svg.append("  </g>")

    # 6. Legend + All 38 Districts Index
    svg.append('  <rect x="36" y="1068" width="1048" height="264" rx="14" fill="#0B1528" stroke="#284676" stroke-width="1.2"/>')
    svg.append('  <circle cx="66" cy="1094" r="5" fill="#D4AF6A" stroke="#FFFFFF" stroke-width="1.5"/>')
    svg.append('  <text x="80" y="1098" fill="#FFFFFF" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="11.5" font-weight="700">Major Taxi Destination (Exact Coordinates)</text>')
    svg.append('  <line x1="390" y1="1094" x2="430" y2="1094" stroke="#D4AF6A" stroke-width="2.2" stroke-dasharray="6 4"/>')
    svg.append('  <text x="440" y="1098" fill="#D4AF6A" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="11.5" font-weight="700">Illustrative Route Connection (Not live road geometry)</text>')
    svg.append('  <rect x="820" y="1086" width="16" height="14" rx="3" fill="#162A4C" stroke="#385C94" stroke-width="1.2"/>')
    svg.append('  <text x="844" y="1098" fill="#9FC0EC" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="11.5" font-weight="700">1–38 Tamil Nadu Districts</text>')
    svg.append('  <line x1="56" y1="1114" x2="1064" y2="1114" stroke="#1E365E" stroke-width="1"/>')

    col_x = [60, 315, 570, 825]
    for i, (idx, dtname, _, _, _) in enumerate(district_records):
        col = i // 10
        row = i % 10
        x = col_x[col]
        y = 1138 + row * 19
        svg.append(f'  <text x="{x}" y="{y}" fill="#D4AF6A" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="11" font-weight="800">{idx:02d}.</text>')
        svg.append(f'  <text x="{x + 24}" y="{y}" fill="#E2EAF6" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="11" font-weight="500">{html.escape(dtname)}</text>')

    svg.append('  <text x="560" y="1350" text-anchor="middle" fill="#6F8CB8" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="10">Boundary Source: datta07/INDIAN-SHAPEFILES (Tamil Nadu 38 Districts GeoJSON) • YazhGo Taxi</text>')
    svg.append("</svg>")

    svg_text = "\n".join(svg)
    for out_path in (OUT_SVG_PUBLIC, OUT_SVG_ROOT):
        with open(out_path, "w", encoding="utf-8") as f:
            f.write(svg_text)
        print(f"Wrote SVG: {out_path} ({os.path.getsize(out_path)} bytes)")

    # High-resolution PNG export via Pillow
    scale_png = 1.5
    pw, ph = int(SVG_W * scale_png), int(SVG_H * scale_png)
    png_img = Image.new("RGB", (pw, ph), (9, 18, 36))
    draw = ImageDraw.Draw(png_img)

    try:
        font_title = ImageFont.truetype("C:/Windows/Fonts/georgia.ttf", int(26 * scale_png))
        font_sub = ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", int(12 * scale_png))
        font_city = ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", int(11 * scale_png))
        font_num = ImageFont.truetype("C:/Windows/Fonts/arialbd.ttf", int(9 * scale_png))
        font_leg = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", int(11 * scale_png))
    except Exception:
        font_title = font_sub = font_city = font_num = font_leg = ImageFont.load_default()

    draw.text((pw // 2, int(36 * scale_png)), "YAZHGO TAXI • TAMIL NADU ROUTE NETWORK", fill=(212, 175, 106), font=font_sub, anchor="mm")
    draw.text((pw // 2, int(68 * scale_png)), "All 38 Districts & Major Destinations", fill=(255, 255, 255), font=font_title, anchor="mm")

    for ft in features:
        geom = ft["geometry"]
        polys = [geom["coordinates"]] if geom["type"] == "Polygon" else geom["coordinates"]
        for poly in polys:
            for r_idx, ring in enumerate(poly):
                pts = [(project(lon, lat)[0] * scale_png, project(lon, lat)[1] * scale_png) for lon, lat in ring]
                if len(pts) >= 3 and r_idx == 0:
                    draw.polygon(pts, fill=(22, 41, 75), outline=(56, 92, 148))

    for idx, dtname, cx, cy, _ in district_records:
        px, py = cx * scale_png, cy * scale_png
        r = 8 * scale_png
        draw.ellipse((px - r, py - r, px + r, py + r), fill=(11, 22, 44), outline=(77, 115, 171), width=1)
        draw.text((px, py), str(idx), fill=(159, 192, 236), font=font_num, anchor="mm")

    for a_name, b_name in ROUTES:
        a, b = dest_by_name[a_name], dest_by_name[b_name]
        draw.line(
            [(a["x"] * scale_png, a["y"] * scale_png), (b["x"] * scale_png, b["y"] * scale_png)],
            fill=(212, 175, 106),
            width=max(2, int(2 * scale_png)),
        )

    for d in DESTINATIONS:
        if not d["callout"]:
            continue
        p = dest_by_name[d["name"]]
        cx, cy = d["callout"]
        lx = (cx + 68 if cx < 500 else cx) * scale_png
        ly = (cy + 34) * scale_png
        draw.line([(lx, ly), (p["x"] * scale_png, p["y"] * scale_png)], fill=(212, 175, 106), width=2)
        bx0, by0 = int((cx - 3) * scale_png), int((cy - 3) * scale_png)
        bx1, by1 = int((cx + 147) * scale_png), int((cy + 71) * scale_png)
        draw.rounded_rectangle((bx0, by0, bx1, by1), radius=14, fill=(13, 25, 48), outline=(212, 175, 106), width=2)
        thumb_path = os.path.join(DEST_DIR, d["img"])
        with Image.open(thumb_path) as tim:
            tsize = int(68 * scale_png)
            tim_resized = tim.convert("RGB").resize((tsize, tsize), Image.Resampling.LANCZOS)
            png_img.paste(tim_resized, (int(cx * scale_png), int(cy * scale_png)))
        draw.text((int((cx + 74) * scale_png), int((cy + 32) * scale_png)), d["name"], fill=(255, 255, 255), font=font_num, anchor="lm")

    for d in DESTINATIONS:
        p = dest_by_name[d["name"]]
        px, py = p["x"] * scale_png, p["y"] * scale_png
        r = 5 * scale_png
        draw.ellipse((px - r, py - r, px + r, py + r), fill=(212, 175, 106), outline=(255, 255, 255), width=2)
        anchor_map = {"start": "lm", "end": "rm", "middle": "mm"}
        draw.text(
            ((p["x"] + d["label_dx"]) * scale_png, (p["y"] + d["label_dy"]) * scale_png),
            d["name"],
            fill=(255, 255, 255),
            font=font_city,
            anchor=anchor_map.get(d["anchor"], "lm"),
        )

    draw.rounded_rectangle(
        (int(36 * scale_png), int(1068 * scale_png), int(1084 * scale_png), int(1332 * scale_png)),
        radius=16,
        fill=(11, 21, 40),
        outline=(40, 70, 118),
        width=2,
    )
    for i, (idx, dtname, _, _, _) in enumerate(district_records):
        col = i // 10
        row = i % 10
        x = col_x[col] * scale_png
        y = (1134 + row * 19) * scale_png
        draw.text((x, y), f"{idx:02d}. {dtname}", fill=(226, 234, 246), font=font_leg, anchor="lm")

    for out_png in (OUT_PNG_PUBLIC, OUT_PNG_ROOT):
        png_img.save(out_png, "PNG", optimize=True)
        print(f"Wrote PNG: {out_png} ({os.path.getsize(out_png)} bytes)")


if __name__ == "__main__":
    main()
