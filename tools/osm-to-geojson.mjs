import { readFile, writeFile } from 'node:fs/promises';

// Converts a manually downloaded Overpass JSON response to a traceable candidate
// GeoJSON file. No village membership, current condition, or ownership is inferred.
const [input, output] = process.argv.slice(2);
if (!input || !output) {
  console.error('Usage: node tools/osm-to-geojson.mjs overpass.json candidates.geojson');
  process.exit(1);
}

const raw = JSON.parse(await readFile(input, 'utf8'));
if (!Array.isArray(raw.elements)) throw new Error('Input is not an Overpass JSON response');
const categoryOf = tags => {
  if (['school', 'college', 'kindergarten'].includes(tags.amenity)) return 'school';
  if (['hospital', 'clinic', 'doctors'].includes(tags.amenity) || tags.healthcare) return 'health';
  if (tags.amenity === 'drinking_water' || ['water_tower', 'water_well', 'water_tap', 'reservoir_covered'].includes(tags.man_made)) return 'water';
  if (tags.highway && !['footway', 'path', 'steps', 'cycleway', 'proposed', 'construction'].includes(tags.highway)) return 'road';
  return null;
};
const features = [];
for (const element of raw.elements) {
  const tags = element.tags || {};
  const category = categoryOf(tags);
  if (!category) continue;
  let geometry;
  if (element.type === 'node' && Number.isFinite(element.lat) && Number.isFinite(element.lon)) {
    geometry = { type: 'Point', coordinates: [element.lon, element.lat] };
  } else if (Array.isArray(element.geometry) && element.geometry.length >= 2 && element.geometry.every(p => Number.isFinite(p.lat) && Number.isFinite(p.lon))) {
    const coords = element.geometry.map(p => [p.lon, p.lat]);
    const closed = coords.length >= 4 && coords[0][0] === coords.at(-1)[0] && coords[0][1] === coords.at(-1)[1];
    geometry = closed && category !== 'road' ? { type: 'Polygon', coordinates: [coords] } : { type: 'LineString', coordinates: coords };
  }
  if (!geometry) continue;
  features.push({
    type: 'Feature',
    id: `osm-${element.type}-${element.id}`,
    geometry,
    properties: {
      category,
      name: tags.name || null,
      asset_type: tags.amenity || tags.man_made || tags.healthcare || tags.highway || null,
      source: 'OpenStreetMap',
      source_id: `${element.type}/${element.id}`,
      source_url: `https://www.openstreetmap.org/${element.type}/${element.id}`,
      retrieved_at: new Date().toISOString(),
      village_membership: 'unverified',
      condition: null,
      ownership: null,
      verification_status: 'unverified',
    },
  });
}
const result = { type: 'FeatureCollection', features, metadata: {
  scope: 'Candidate features in a 1500m radius of Sadahalli PHC; not confirmed Sadahalli village assets',
  categories: ['road', 'water', 'school', 'health'],
  source: 'OpenStreetMap via Overpass',
  source_license: 'ODbL 1.0',
} };
await writeFile(output, `${JSON.stringify(result, null, 2)}\n`);
const counts = Object.fromEntries(['road', 'water', 'school', 'health'].map(category => [category, features.filter(f => f.properties.category === category).length]));
console.log(JSON.stringify({ output, total: features.length, counts }, null, 2));
