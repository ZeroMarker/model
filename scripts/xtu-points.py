"""Validate XTU reference points and export local draft coordinates."""
import csv
import hashlib
import math
import sys
from pathlib import Path

folder = Path(__file__).resolve().parents[1] / "docs" / "xtu"
if len(sys.argv) > 1:
    digest = hashlib.sha256(Path(sys.argv[1]).read_bytes()).hexdigest()
    if digest != "939f81cc5a14a8ed690ce7b2f028b6da00bc4d8bc6ab85bbe73addcc551b878a":
        raise ValueError("Map version changed. Recheck landmarks before use.")

points = {}
with (folder / "points.csv").open(encoding="utf-8", newline="") as f:
    for row in csv.DictReader(f):
        key = row["id"]
        u, v = int(row["u"]), int(row["v"])
        if key in points or not (0 <= u < 982 and 0 <= v < 1400):
            raise ValueError(key)
        points[key] = (u, v, row["role"])

u0, v0, role = points["gate"]
if role != "origin" or points["statue"][2] != "baseline":
    raise ValueError("Invalid baseline")
xy = {k: (u-u0, v0-v) for k, (u, v, _) in points.items()}
a, b = [xy[k] for k in points if points[k][2] == "fit"]
if not a[0]*b[1] - a[1]*b[0] or sum(p[2] == "check" for p in points.values()) < 2:
    raise ValueError("Need non-collinear controls and two checks")
scale = 58 / math.hypot(*xy["statue"])
with (folder / "draft.csv").open("w", encoding="utf-8", newline="") as f:
    writer = csv.writer(f, lineterminator="\n")
    writer.writerow(["id", "right_px", "up_px", "plaza_right_m_est", "plaza_up_m_est"])
    for k, (x, y) in xy.items():
        local = [round(x*scale, 2), round(y*scale, 2)] if k in ("gate", "statue") else ["", ""]
        writer.writerow([k, x, y, *local])
print(f"{len(points)} points; plaza only: {scale:.4f} m/px")
