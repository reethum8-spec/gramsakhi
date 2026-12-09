"""Build the seven-village catalogue from a reviewed OpenStreetMap snapshot.

Run with GDAL enabled:
  /usr/bin/python3 tools/build-nearby-assets.py /path/to/KARNATAKA.zip /path/to/map.osm
The downloaded polygon archive stays local. The output contains original OSM
geometry and qualitative boundary matches, plus citations to public documents.
"""
from pathlib import Path
import hashlib
import json
import sys
from xml.etree import ElementTree

from osgeo import ogr, osr

ogr.UseExceptions()

# Each item is a reviewed snapshot object, in display order within its category.
VILLAGES = {
    "pujanahalli": ("625398", {
        "Road": ["way/36993366", "way/251882756"],
        "Water": ["way/1176834566"],
        "Transport": ["node/430226937"],
    }),
    "kannamangala": ("625399", {
        "Road": ["way/36993171", "way/239391514"],
        "Water": ["way/1174690175", "way/1176824625"],
        "Education": ["way/1241122171", "way/1299834634"],
        "Transport": ["node/2471198636", "node/1157255508", "node/2471825765"],
    }),
    "kempathimmanahalli": ("625395", {
        "Road": ["way/779544368", "way/239291000"],
        "Water": ["way/1176243964", "way/1204638465"],
        "Transport": ["node/2470900571", "node/2471150881"],
    }),
    "doddappanahalli": ("625394", {
        "Road": ["way/260125465", "way/1225579886"],
        "Water": ["way/1176267839"],
    }),
    "palya": ("625393", {
        "Road": ["way/239327467"],
        "Transport": ["node/2471234164"],
    }),
    "yerthiganahalli": ("625402", {
        "Road": ["way/36993148", "way/60046919"],
        "Water": ["way/1352492210", "way/1179900059"],
        "Transport": ["node/12981495660", "node/13354861307"],
    }),
    "uganavadi": ("625384", {
        "Road": ["way/779544368", "way/779544369"],
        "Water": ["way/1175895134", "way/1173478835"],
        "Transport": ["node/2470903313", "node/2471139513", "node/2471151108"],
    }),
}

EDUCATION_REPORT = "https://dsel.education.gov.in/sites/default/files/2022-06/pab_karnataka_22_23.pdf"
WATER_REPORT = "https://kla.kar.nic.in/council/Replies/unstarred/16032022/usq1902%2816032022%29.pdf"
HEALTH_LEAD = "https://villageinfo.in/karnataka/bengaluru-rural/devanahalli/kannamangala/"
SCHOOLS = {
    "pujanahalli": [("29210312203", "Government Lower Primary School, Poojanahalli", "6278")],
    "kannamangala": [("29210312201", "Government Higher Primary School, Kannamangala", "6598")],
    "kempathimmanahalli": [("29210311901", "Government Lower Primary School, Kempathimmanahalli", "6142")],
    "palya": [
        ("29210311801", "Government Lower Primary School, Kannamangala Palya", "6124"),
        ("29210311802", "Government Urdu Higher Primary School, Kannamangala Palya", "6776"),
    ],
    "yerthiganahalli": [("29210312301", "Government Higher Primary School, Yarthiganahalli", "6799")],
    "uganavadi": [("29210311401", "Government Higher Primary School, Uganavadi", "6759")],
}
DOCUMENTS = {
    "kannamangala": [
        {
            "id": "kla-1902-175",
            "type": "Water",
            "name": "Kannamangala water storage tank",
            "mappedAs": "Public works record · Location pending",
            "sourceUrl": WATER_REPORT,
            "provenance": "Karnataka Legislative Council · reply to question 1902, item 175",
            "known": ["The 2022 reply lists a 2020–21 Horticulture Department repair for a water storage tank in Kannamangala."],
            "missing": ["Exact location, current condition, current operator and intended use."],
            "evidence": "Documented",
        },
        {
            "id": "census-hsc-625399",
            "type": "Healthcare",
            "name": "Kannamangala health sub-centre",
            "mappedAs": "Historical directory lead · Location pending",
            "sourceUrl": HEALTH_LEAD,
            "provenance": "VillageInfo.in · Census-based directory cross-reference",
            "known": ["The secondary village directory lists a health sub-centre for Kannamangala in Devanahalli."],
            "missing": ["Confirm the facility in the district health register and obtain exact location and current service information."],
            "evidence": "Historical lead",
        },
    ],
}

CHECKS = {
    "Road": "Ownership, access restrictions, maintenance agency and current condition.",
    "Water": "Waterbody use, seasonality, access and condition. Drinking-water use is unconfirmed.",
    "Education": "Official school identifier, entrance, current operation and independent site verification.",
    "Transport": "Current bus service, direction, stop accessibility and shelter condition.",
}


def document_records(village):
    records = []
    for code, name, row in SCHOOLS.get(village, []):
        records.append({
            "id": f"udise-{code}",
            "type": "Education",
            "name": name,
            "mappedAs": "School register entry · Location pending",
            "sourceUrl": EDUCATION_REPORT,
            "provenance": "Ministry of Education · Karnataka Project Approval Board, 2022–23",
            "reference": f"UDISE {code}",
            "known": [f"The 2022–23 approval document lists this institution at row {row} under UDISE code {code}."],
            "missing": ["Confirm the current school profile and a geolocated campus or entrance before placing a pin."],
            "evidence": "Documented",
        })
    return records + DOCUMENTS.get(village, [])


def point(lon, lat):
    result = ogr.Geometry(ogr.wkbPoint)
    result.AddPoint_2D(lon, lat)
    return result


def line(coords, kind):
    result = ogr.Geometry(kind)
    for coord in coords:
        result.AddPoint_2D(*coord)
    return result


def label(category, tags):
    if category == "Road":
        return "Road segment" if tags["highway"] != "residential" else "Residential road segment"
    if category == "Water":
        return "Lake" if tags.get("water") == "lake" else "Pond" if tags.get("water") == "pond" else "Water basin"
    if category == "Education":
        return "School footprint"
    return "Bus stop"


def mapped_record(ref, category, obj, nodes, boundary):
    osm_type, osm_id = ref.split("/")
    tags = {tag.get("k"): tag.get("v") for tag in obj.findall("tag")}
    description = label(category, tags)
    name = tags.get("name") or "Unnamed " + description.lower()
    if category == "Transport" and tags.get("name") and "bus stop" not in name.lower():
        name += " bus stop"
    record = {
        "id": osm_id,
        "osmType": osm_type,
        "type": category,
        "name": name,
        "mappedAs": description,
        "language": tags.get("name:kn"),
        "sourceUrl": f"https://www.openstreetmap.org/{ref}",
        "provenance": "OpenStreetMap contributors · ODbL",
        "osmEditedAt": obj.get("timestamp"),
        "osmVersion": int(obj.get("version")),
        "missing": [CHECKS[category]],
        "evidence": "OSM mapped",
    }
    if osm_type == "node":
        marker = point(*nodes[osm_id])
        assert boundary.Contains(marker), ref
        record["positionNote"] = "Mapped OSM node"
        record["known"] = ["The mapped point falls inside the published village polygon."]
    else:
        coords = [nodes[entry.get("ref")] for entry in obj.findall("nd")]
        coordinates = [[lat, lon] for lon, lat in coords]
        if category == "Road":
            geometry = line(coords, ogr.wkbLineString)
            assert geometry.IsValid() and tags.get("access") not in ("private", "no"), ref
            shared = boundary.Intersection(geometry)
            assert shared.GetDimension() == 1 and shared.Length() > 0.00015, ref
            segments = [shared] if shared.GetGeometryName() == "LINESTRING" else [
                member for member in shared if member.GetGeometryName() == "LINESTRING"
            ]
            segment = max(segments, key=lambda item: item.Length())
            marker = segment.Value(segment.Length() / 2)
            record["line"] = coordinates
            record["positionNote"] = "Representative point on the road within the village"
            record["known"] = [
                "The source road intersects the published village polygon. Its original geometry can extend into other villages.",
                "OSM road classification: " + tags["highway"].replace("_", " ") + ".",
            ]
            if tags.get("surface"):
                record["known"].append("OSM surface tag: " + tags["surface"] + ".")
        else:
            assert coords[0] == coords[-1] and len(coords) > 3, ref
            geometry = ogr.Geometry(ogr.wkbPolygon)
            geometry.AddGeometry(line(coords, ogr.wkbLinearRing))
            assert geometry.IsValid() and boundary.Contains(geometry), ref
            marker = geometry.PointOnSurface()
            record["footprint"] = coordinates
            record["positionNote"] = "Representative point inside the source footprint"
            record["known"] = ["The OSM footprint falls inside the published village polygon."]
    record["lat"] = round(marker.GetY(), 7)
    record["lon"] = round(marker.GetX(), 7)
    assert boundary.Contains(marker), ref
    return record


def main():
    archive = Path(sys.argv[1]).resolve()
    osm_file = Path(sys.argv[2])
    with osm_file.open("rb") as source:
        digest = hashlib.file_digest(source, "sha256").hexdigest()
    area = ogr.Open(f"/vsizip/{archive}/KARNATAKA/KARNATAKA.shp")
    layer = area.GetLayer()
    wgs84 = osr.SpatialReference()
    wgs84.ImportFromEPSG(4326)
    wgs84.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    project = osr.CoordinateTransformation(layer.GetSpatialRef(), wgs84)
    osm = ElementTree.parse(osm_file).getroot()
    nodes = {obj.get("id"): (float(obj.get("lon")), float(obj.get("lat"))) for obj in osm.iterfind("node")}
    objects = {f"{obj.tag}/{obj.get('id')}": obj for obj in osm if obj.tag in ("node", "way")}
    output = {
        "schemaVersion": 1,
        "osmRetrievedOn": "2026-11-27",
        "osmSnapshotSha256": digest,
        "osmSource": "https://api.openstreetmap.org/api/0.6/map?bbox=77.644,13.190,77.688,13.251",
        "license": "https://opendatacommons.org/licenses/odbl/1-0/",
        "boundarySource": "https://surveyofindia.gov.in/pages/village-boundary-data-base-of-entire-india",
        "villages": {},
    }
    for village, (code, categories) in VILLAGES.items():
        layer.SetAttributeFilter(f"Vill_LGD = '{code}'")
        assert layer.GetFeatureCount() == 1
        feature = layer.GetNextFeature()
        boundary = feature.GetGeometryRef().Clone()
        boundary.Transform(project)
        assert boundary.IsValid()
        records = [
            mapped_record(ref, category, objects[ref], nodes, boundary)
            for category, refs in categories.items() for ref in refs
        ]
        output["villages"][village] = {"censusCode": code, "records": records + document_records(village)}
    target = Path(__file__).resolve().parents[1] / "frontend/data/nearby-village-assets.json"
    target.write_text(json.dumps(output, ensure_ascii=False, indent=2) + "\n")


if __name__ == "__main__":
    main()
