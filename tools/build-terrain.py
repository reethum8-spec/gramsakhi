"""Build the regular north-up WGS84 height grid from Mapzen's published tiles."""
import hashlib
import io
import json
import math
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import tempfile
from urllib.request import urlopen

from osgeo import gdal

ZOOM = 13
WEST, SOUTH, EAST, NORTH = 77.620, 13.180, 77.700, 13.255
COLUMNS, ROWS = 161, 151

def pixel(lat, lon):
    scale = 256 * 2**ZOOM
    return (int((lon + 180) / 360 * scale),
            int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * scale))

def build(destination):
    left, top = pixel(NORTH, WEST)
    right, bottom = pixel(SOUTH, EAST)
    indexes = [(x, y) for y in range(top//256, bottom//256+1)
               for x in range(left//256, right//256+1)]
    def load(index):
        x, y = index
        url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{ZOOM}/{x}/{y}.png"
        content = urlopen(url, timeout=60).read()
        assert content.startswith(b'\x89PNG\r\n\x1a\n'), url
        file = f"/vsimem/{x}-{y}.png"
        gdal.FileFromMemBuffer(file, content)
        raster = gdal.Open(file)
        assert (raster.RasterCount, raster.RasterXSize, raster.RasterYSize) == (3,256,256)
        rgb = raster.ReadAsArray().astype("float64")
        raster = None
        gdal.Unlink(file)
        return index, rgb[0]*256 + rgb[1] + rgb[2]/256 - 32768, hashlib.sha256(content).hexdigest()
    with ThreadPoolExecutor(max_workers=4) as pool:
        sources = list(pool.map(load, indexes))
    tiles = {index:values for index, values, digest in sources}
    heights = []
    for row in range(ROWS):
        lat = NORTH - row*(NORTH-SOUTH)/(ROWS-1)
        for col in range(COLUMNS):
            lon = WEST + col*(EAST-WEST)/(COLUMNS-1)
            x, y = pixel(lat, lon)
            height = tiles[x//256, y//256][y%256, x%256]
            assert math.isfinite(height) and -500 < height < 9000, (lat, lon, height)
            heights.append(round(height))
    data = dict(source="Mapzen Terrain Tiles", sourceUrl="https://registry.opendata.aws/terrain-tiles/",
                attributionUrl="https://github.com/tilezen/joerd/blob/master/docs/attribution.md",
                downloaded="2026-11-30", sourceZoom=ZOOM,
                sampling="Nearest Terrarium pixel at each WGS84 grid node, rounded to metres. Row-major from northwest.",
                west=WEST, south=SOUTH, east=EAST, north=NORTH, cols=COLUMNS, rows=ROWS, heights=heights,
                tileHashes={f"{ZOOM}/{x}/{y}":digest for (x,y), _, digest in sources})
    destination.write_text(json.dumps(data,separators=(",",":"))+"\n")
    print(f"{len(sources)} source tiles; {len(heights)} heights; range {min(heights)}–{max(heights)} m")
if __name__ == "__main__":
    import sys
    build(Path(sys.argv[1]))
