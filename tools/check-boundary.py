"""Compare the Sadahalli OSM source snapshot with the Survey of India Karnataka archive.

Usage: /usr/bin/python3 tools/check-boundary.py /path/to/KARNATAKA.zip
Requires GDAL Python bindings. Only derived comparisons are printed.
"""
import hashlib
import json
import re
import sys
from pathlib import Path

from osgeo import ogr, osr

ROOT = Path(__file__).resolve().parents[1]
ogr.UseExceptions()
archive = Path(sys.argv[1]).resolve()
with archive.open("rb") as source:
    digest = hashlib.file_digest(source, "sha256").hexdigest()

dataset = ogr.Open(f"/vsizip/{archive}/KARNATAKA/KARNATAKA.shp", 0)
layer = dataset.GetLayer()
layer.SetAttributeFilter("Vill_LGD = '625397'")
assert layer.GetFeatureCount() == 1, "Expected exactly one Sadahalli village record"
feature = layer.GetNextFeature()
assert feature["Vill_name"].casefold() == "sadahalli"
assert feature["Sub_dist"].casefold() == "devanahalli"
assert feature["District"].casefold() in ("bengaluru rural", "bangalore rural")
boundary = feature.GetGeometryRef()
assert boundary.GetGeometryName() in ("POLYGON", "MULTIPOLYGON") and boundary.IsValid()

wgs84 = osr.SpatialReference()
wgs84.ImportFromEPSG(4326)
wgs84.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
project = osr.CoordinateTransformation(wgs84, layer.GetSpatialRef())

records = json.loads((ROOT / "frontend/data/sadahalli-facilities.geojson").read_text())["features"]
pilot_js = (ROOT / "frontend/sadahalli-records.mjs").read_text()
for osm_id in ("2470878246", "2470898534"):
    match = re.search(r'id: "' + osm_id + r'"[\s\S]*?lat: ([\d.]+), lon: ([\d.]+)', pilot_js)
    assert match, f"Missing mapped transport node {osm_id}"
    records.append({"id": f"node/{osm_id}", "geometry": {
        "type": "Point", "coordinates": [float(match[2]), float(match[1])],
    }})

records.extend(json.loads((ROOT / "frontend/data/sadahalli-road-candidates.geojson").read_text())["features"])

comparisons = {}
for record in records:
    geometry = ogr.CreateGeometryFromJson(json.dumps(record["geometry"]))
    assert geometry.IsValid()
    geometry.Transform(project)
    if boundary.Contains(geometry):
        relation = "inside"
    elif boundary.Disjoint(geometry):
        relation = "outside"
    else:
        relation = "intersects boundary"
    if geometry.GetGeometryName() == "LINESTRING":
        assert relation == "intersects boundary" and boundary.Intersection(geometry).Length() > 0
        relation = "crosses"
    comparisons[record["id"]] = relation

print(json.dumps({
    "archiveSha256": digest,
    "recordId": feature["OBJECTID"],
    "villageCode": feature["Vill_LGD"],
    "areaSquareMetres": round(boundary.GetArea()),
    "spatialComparisons": comparisons,
}, indent=2))
