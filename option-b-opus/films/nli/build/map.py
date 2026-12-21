"""Map layers for the NLI film, drawn from the TBRPM web-map export of VISUM-MCP (read-only).

    python build/map.py            (run from films/nli/, with TBRPM_SHAPEFILES set to the shapefiles folder of that export)

Writes assets/map/<view>-<layer>.svg and build/map.json (the positions and rows the scenes use).
Geometry, link and node numbers, lane counts, zone numbers and names are the model's.
Volumes and v/c are made up from a hash of the link number, never read from the model:
the film marks every shot that shows them "Example values" (site policy: model results are held back).
"""
import hashlib
import json
import math
import os
import sys

SRC = os.environ.get("TBRPM_SHAPEFILES") or sys.exit("Set TBRPM_SHAPEFILES to the shapefiles folder of the TBRPM web-map export (exports/webmaps/TBRPM_*_layers/shapefiles)")
OUT = "assets/map"
W, H = 984, 852                      # the network editor's map area in the film frame (x 252-1236, y 160-1012)
LAT0 = 27.97                         # local equirectangular projection, metres
KX = 111320 * math.cos(math.radians(LAT0))
KY = 110574

# views: a focal point (lon, lat), the map-area pixel it lands on, and the map width in km.
# Focal points sit low and right: the headline veil covers the top left of the map.
VIEWS = {
    "air": ((-82.5275, 27.9775), (650, 540), 6.4),     # s01 end: zone 509, Tampa Intl Airport Main Terminal
    "core": ((-82.505, 27.950), (650, 520), 7.2),      # s02-s04, s06: Westshore, the grid east of the airport
}
EDIT_KM = 2.4                                          # s05: closer view on the edited link
WIDE_KM = 26.0                                         # s01 start: the zoom begins from this width, centred like "air"

VOL_BREAKS = [2200, 4700, 9000, 18000]  # the class breaks of the TBRPM volume legend (already on the site, figure 03)
VOL_COLORS = ["#ffffb2", "#fecc5c", "#fd8d3c", "#f03b20", "#bd0026"]
VOL_WIDTH = [1.6, 2.4, 3.4, 4.6, 6.2]
VC_BREAKS = [0.5, 0.7, 0.85, 1.0, 1.2]  # show_link_congestion classes (vtools/graphics.py)
VC_COLORS = ["#006400", "#32cd32", "#ffd700", "#ff8c00", "#e31a1c", "#8b0000"]
VC_WIDTH = [1.6, 2.0, 2.8, 3.6, 4.6, 5.8]
LANE_COLORS = ["#8c8c8c", "#2b59ff", "#00a651", "#e31a1c", "#7b2cbf"]   # 1, 2, 3, 4, 5+ lanes each way
LANE_WIDTH = [1.5, 2.6, 3.8, 5.0, 6.2]


def load(name):
    with open(os.path.join(SRC, name + ".geojson"), encoding="utf-8") as f:
        return json.load(f)["features"]


def rnd(no, salt):
    """Stable pseudo-random number in [0, 1) for a link: made-up values must not change between builds."""
    return int(hashlib.md5(f"{salt}:{no}".encode()).hexdigest()[:8], 16) / 2**32


def ftype(p):
    return p["FACL_TYPE"] or p["R_FACL_TYPE"]   # 0 marks the closed direction of a one-way link


def lanes(p):
    return max(p["NUMLANES"], p["R_NUMLANES"])


def fake_volume(p):
    """Made-up daily volume, shaped by facility type and lanes so the picture looks like a network."""
    t, n, r = ftype(p) // 10, max(lanes(p), 1), rnd(p["NO"], "vol")
    base = {1: 26000, 2: 8000, 3: 4200, 4: 2000, 5: 1200, 6: 6500, 7: 5000, 9: 21000}.get(t, 1500)
    return base * (0.55 + 0.35 * n) * (0.45 + 1.1 * r)


def fake_vc(p):
    t, r = ftype(p) // 10, rnd(p["NO"], "vc")
    base = {1: 0.92, 2: 0.82, 3: 0.72, 4: 0.55, 5: 0.4, 6: 0.75, 7: 0.7, 9: 0.8}.get(t, 0.5)
    return base * (0.5 + 0.8 * r + 0.35 * r ** 6)   # a thin tail of high values, as real v/c lists have


def klass(v, breaks):
    return sum(v > b for b in breaks)


class View:
    def __init__(self, focal, at, km):
        self.s = W / (km * 1000)                                    # px per metre
        self.cx = focal[0] * KX - (at[0] - W / 2) / self.s           # projected centre, metres
        self.cy = focal[1] * KY + (at[1] - H / 2) / self.s

    def px(self, lon, lat):
        return (round((lon * KX - self.cx) * self.s + W / 2, 1), round((self.cy - lat * KY) * self.s + H / 2, 1))


def inside(pts, pad=40, box=(0, 0, W, H)):
    x0, y0, x1, y1 = box
    return any(x0 - pad <= x <= x1 + pad and y0 - pad <= y <= y1 + pad for x, y in pts)


def path(pts):
    out, last = [], None
    for x, y in pts:
        if last and abs(x - last[0]) < 0.8 and abs(y - last[1]) < 0.8:
            continue
        out.append(f"{x:g},{y:g}")
        last = (x, y)
    if len(out) == 1:
        out.append(out[0])
    return "M" + "L".join(out)


def rings(g):
    return g["coordinates"] if g["type"] == "Polygon" else [r for poly in g["coordinates"] for r in poly]


def svg(body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">{body}</svg>\n'


def write(name, body):
    with open(os.path.join(OUT, name), "w", encoding="utf-8") as f:
        f.write(svg(body))


def esc(t):
    return t.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def legend(title, attr, rows, x=W - 236, y=14):
    """A Visum-style legend box (white, thin border, Arial), top right of the map."""
    h = 74 + 22 * len(rows)
    s = [f'<g font-family="Arial, sans-serif" font-size="13" fill="#000">',
         f'<rect x="{x}" y="{y}" width="222" height="{h}" fill="#fff" stroke="#000" stroke-width="1"/>',
         f'<text x="{x + 10}" y="{y + 20}" font-weight="bold">{title}</text>',
         f'<text x="{x + 10}" y="{y + 38}">{attr}</text>']
    ty = y + 64
    for color, width, label in rows:
        s.append(f'<line x1="{x + 12}" y1="{ty - 4}" x2="{x + 52}" y2="{ty - 4}" stroke="{color}" stroke-width="{width}"/>')
        s.append(f'<text x="{x + 62}" y="{ty}">{esc(label)}</text>')
        ty += 22
    return "".join(s) + "</g>"


def collect(v, links, zones, nodes, conns):
    L = []
    for f in links:
        p = f["properties"]
        if ftype(p) == 0:
            continue
        pts = [v.px(*c) for c in f["geometry"]["coordinates"]]
        if inside(pts):
            L.append((p, pts))
    L.sort(key=lambda a: fake_volume(a[0]))           # big roads drawn last, on top
    Z = []
    for f in zones:
        pr = [[v.px(*c) for c in ring] for ring in rings(f["geometry"])]
        if any(inside(r) for r in pr):
            Z.append((f["properties"], pr))
    used = {p["FROMNODENO"] for p, _ in L} | {p["TONODENO"] for p, _ in L}
    N = [(f["properties"]["NO"], v.px(*f["geometry"]["coordinates"])) for f in nodes if f["properties"]["NO"] in used]
    N = [(no, xy) for no, xy in N if -5 <= xy[0] <= W + 5 and -5 <= xy[1] <= H + 5]
    C = [pts for pts in ([v.px(*c) for c in f["geometry"]["coordinates"]] for f in conns) if inside(pts, 0)]
    return L, Z, N, C


def styled(L, value, breaks, colors, widths, keep=lambda p: True):
    out = []
    for p, pts in L:
        if keep(p):
            k = klass(value(p), breaks)
            out.append(f'<path d="{path(pts)}" fill="none" stroke="{colors[k]}" stroke-width="{widths[k]}" '
                       f'stroke-linecap="round" stroke-linejoin="round"/>')
    return "".join(out)


LAYERS = {  # the layers each view's scenes show (BRIEF.md storyline)
    "air": {"bg", "base"},
    "core": {"bg", "base", "vol", "vol-legend", "vol-labels", "filter", "cong", "cong-legend", "lanes", "lanes-legend"},
    "edit": {"bg", "lanes", "lanes-legend"},
}


def render(name, L, Z, N, C, skip=()):
    """The layers of one view. skip: link numbers left out (the scene draws them itself)."""
    L = [(p, pts) for p, pts in L if p["NO"] not in skip]

    def write(layer, body):
        if layer in LAYERS[name]:
            globals()["write"](f"{name}-{layer}.svg", body)
    zone_d = "".join(path(r) + "Z" for _, rs in Z for r in rs)
    write("bg", f'<rect width="{W}" height="{H}" fill="#f4f4f2"/>'
          f'<path d="{zone_d}" fill="#fbfbfa" stroke="#c9c9c9" stroke-width="0.9" stroke-linejoin="round"/>')
    conn = f'<path d="{"".join(path(c) for c in C)}" fill="none" stroke="#6b6b6b" stroke-width="0.9" stroke-dasharray="3 3"/>'
    nodes = "".join(f'<rect x="{x - 2.5}" y="{y - 2.5}" width="5" height="5" fill="#fff" stroke="#ff0000" stroke-width="1"/>'
                    for _, (x, y) in N)
    write("base", conn + "".join(
        f'<path d="{path(pts)}" fill="none" stroke="#00c000" stroke-width="{2.2 if ftype(p) < 20 else 1.5}" '
        f'stroke-linecap="round" stroke-linejoin="round"/>' for p, pts in L) + nodes)
    write("vol", conn + styled(L, fake_volume, VOL_BREAKS, VOL_COLORS, VOL_WIDTH) + nodes)
    write("vol-legend", legend("Links", "VOL_ALL", list(zip(VOL_COLORS, VOL_WIDTH, [
        "<= 2,200", "2,200 - 4,700", "4,700 - 9,000", "9,000 - 18,000", "> 18,000"]))))
    # set_filter: inactive links stay as thin grey (Visum draws them passive), active ones keep the volume style
    passive = "".join(path(pts) for p, pts in L if fake_vc(p) <= 1.0)
    write("filter", f'<path d="{passive}" fill="none" stroke="#c4c4c4" stroke-width="1" stroke-linecap="round"/>'
          + styled(L, fake_volume, VOL_BREAKS, VOL_COLORS, VOL_WIDTH, keep=lambda p: fake_vc(p) > 1.0))
    write("cong", conn + styled(L, fake_vc, VC_BREAKS, VC_COLORS, VC_WIDTH) + nodes)
    write("cong-legend", legend("Links", "VCAP_PM", list(zip(VC_COLORS, VC_WIDTH, [
        "<= 0.50 (LOS A-B)", "0.50 - 0.70 (C)", "0.70 - 0.85 (D)", "0.85 - 1.00 (E)", "1.00 - 1.20 (F)", "> 1.20 (F, severe)"]))))
    write("lanes", conn + styled(L, lambda p: lanes(p), [1, 2, 3, 4], LANE_COLORS, LANE_WIDTH) + nodes)
    write("lanes-legend", legend("Links", "Number of lanes", list(zip(LANE_COLORS, LANE_WIDTH, [
        "1", "2", "3", "4", "5 and more"]))))
    # one volume label per 150 x 110 px cell (the busiest link in it), so the boxes spread over the map
    best = {}
    for p, pts in L:
        mx, my = pts[len(pts) // 2]
        if not (30 < mx < W - 40 and 40 < my < H - 30) or (mx > W - 260 and my < 200):
            continue                                        # the top-right corner is the legend's
        cell = (int(mx // 150), int(my // 110))
        if cell not in best or fake_volume(p) > fake_volume(best[cell][0]):
            best[cell] = (p, (mx, my))
    labels, taken = [], []
    for p, (mx, my) in sorted(best.values(), key=lambda a: -fake_volume(a[0])):
        if not any(abs(mx - a) < 90 and abs(my - b) < 34 for a, b in taken):
            taken.append((mx, my))
            labels.append((mx, my, f"{round(fake_volume(p), -3):,.0f}"))
    write("vol-labels", "".join(
        f'<g font-family="Arial, sans-serif" font-size="13" text-anchor="middle">'
        f'<rect x="{x - 27}" y="{y - 10}" width="54" height="19" fill="#fff" stroke="#0000ff" stroke-width="1"/>'
        f'<text x="{x}" y="{y + 4.5}" fill="#0000ff">{t}</text></g>' for x, y, t in labels[:18]))
    return {"links": len(L), "zones": len(Z), "nodes": len(N), "filtered": sum(fake_vc(p) > 1.0 for p, _ in L)}


def main():
    os.makedirs(OUT, exist_ok=True)
    links, nodes, zones, conns = load("links"), load("nodes"), load("zones"), load("connectors")
    nodexy = {f["properties"]["NO"]: f["geometry"]["coordinates"] for f in nodes}
    data = {"size": [W, H], "views": {}}

    for name, (focal, at, km) in VIEWS.items():
        v = View(focal, at, km)
        L, Z, N, C = collect(v, links, zones, nodes, conns)
        vd = render(name, L, Z, N, C)
        vd.update(focal=focal, at=at, km=km)
        if name == "air":
            z = next(r for p, r in Z if p["NO"] == 509)
            xs, ys = [x for r in z for x, _ in r], [y for r in z for _, y in r]
            vd["z509"] = {"bbox": [min(xs), min(ys), max(xs), max(ys)], "d": "".join(path(r) + "Z" for r in z)}
            vd["airport_zones"] = {p["NO"]: p["NAME"] for p, _ in Z if p["NO"] in (509, 510, 511, 528)}
        if name == "core":
            # the list window's rows: the five highest made-up v/c in view (real link and node numbers, made-up v/c)
            rows = sorted(((round(fake_vc(p), 2), p) for p, _ in L), key=lambda a: -a[0])[:5]
            geo = {p["NO"]: pts for p, pts in L}
            vd["rows"] = [{"no": p["NO"], "from": p["FROMNODENO"], "to": p["TONODENO"], "vc": vc, "d": path(geo[p["NO"]])}
                          for vc, p in rows]
            # the link for the edit scene: two-way, 2 lanes each way, an arterial, long enough to see, near the focal point
            best = None
            for p, pts in L:
                if p["NUMLANES"] == 2 and p["R_NUMLANES"] == 2 and ftype(p) // 10 in (2, 3):
                    (x0, y0), (x1, y1) = pts[0], pts[-1]
                    ln, mx, my = math.hypot(x1 - x0, y1 - y0), (x0 + x1) / 2, (y0 + y1) / 2
                    score = ln - math.hypot(mx - 650, my - 520) * 0.3
                    if ln > 40 and (not best or score > best[0]):
                        best = (score, p)
            edit = best[1]
        data["views"][name] = vd

    # s05: a closer view centred on the edited link, which the scene draws itself so its width can change
    a, b = nodexy[edit["FROMNODENO"]], nodexy[edit["TONODENO"]]
    v = View(((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), (640, 560), EDIT_KM)
    L, Z, N, C = collect(v, links, zones, nodes, conns)
    vd = render("edit", L, Z, N, C, skip={edit["NO"]})
    feat = next(f for f in links if f["properties"]["NO"] == edit["NO"])
    pts = [v.px(*c) for c in feat["geometry"]["coordinates"]]
    vd["edit"] = {"no": edit["NO"], "from": edit["FROMNODENO"], "to": edit["TONODENO"], "type": ftype(edit),
                  "lanes": [edit["NUMLANES"], edit["R_NUMLANES"]], "d": path(pts), "a": pts[0], "b": pts[-1],
                  "lane_colors": LANE_COLORS, "lane_width": LANE_WIDTH}
    data["views"]["edit"] = vd

    # s01's zoom: the wide map in the "air" view's pixel space, so a viewBox tween goes from wide to air
    focal, at, km = VIEWS["air"]
    v = View(focal, at, km)
    f = WIDE_KM / km
    box = (W / 2 - W * f / 2, H / 2 - H * f / 2, W / 2 + W * f / 2, H / 2 + H * f / 2)
    wl = [path(pts) for pts in ([v.px(*c) for c in feat["geometry"]["coordinates"]] for feat in links
                                if ftype(feat["properties"])) if inside(pts, 20, box)]
    zl = [path(pr) + "Z" for feat in zones for pr in ([v.px(*c) for c in ring] for ring in rings(feat["geometry"]))
          if inside(pr, 20, box)]
    data["wide"] = {"viewBox": [round(box[0], 1), round(box[1], 1), round(W * f, 1), round(H * f, 1)],
                    "links": len(wl), "zones_d": "".join(zl), "links_d": "".join(wl)}

    with open("build/map.json", "w", encoding="utf-8") as fo:
        json.dump(data, fo)
    for k, vd in data["views"].items():
        print(k, {a: b for a, b in vd.items() if a not in ("z509", "rows", "edit")})
    print("rows", [{k: v for k, v in r.items() if k != "d"} for r in data["views"]["core"]["rows"]])
    print("edit", {k: v for k, v in data["views"]["edit"]["edit"].items() if k != "d"})
    print("wide links", data["wide"]["links"], "viewBox", data["wide"]["viewBox"],
          "bytes", len(data["wide"]["links_d"]) + len(data["wide"]["zones_d"]))


if __name__ == "__main__":
    main()
