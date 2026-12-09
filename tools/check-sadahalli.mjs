import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const readJson = async path => JSON.parse(await readFile(path, 'utf8'));
const base = new URL('../frontend/data/', import.meta.url);
const validation = await readJson(new URL('sadahalli-validation.json', base));
const features = await readJson(new URL('sadahalli-facilities.geojson', base));

assert.equal(validation.schemaVersion, 1);
assert.equal(validation.village.name, 'Sadahalli');
assert.equal(validation.village.census2011Code, '625397');
assert.match(validation.village.officialBoundaryStatus, /checked locally.*permission pending/);
const boundary = validation.sources.find(source => source.id === 'soi');
assert.match(boundary.supports, /OBJECTID 6002/);
assert.match(boundary.supports, /school footprint lies outside/);
assert.equal(validation.village.mapStudyRadiusMetres, 1500);

const sourceIds = new Set(validation.sources.map(source => source.id));
assert.equal(sourceIds.size, validation.sources.length, 'Source IDs must be unique');
for (const source of validation.sources) {
  assert.match(source.url, /^https:\/\//);
  assert.ok(source.supports && source.limitations, `Source ${source.id} missing qualification`);
}

const taskIds = new Set();
for (const task of validation.tasks) {
  assert.match(task.id, /^VAL-\d{3}$/);
  assert.ok(!taskIds.has(task.id), `Duplicate task ${task.id}`);
  assert.ok(sourceIds.has(task.sourceId), `Unknown source for ${task.id}`);
  assert.match(task.status, /pending|needed|blocked/i, `Task ${task.id} should not claim completion without evidence`);
  if (task.sourceUrl) assert.match(task.sourceUrl, /^https:\/\//);
  taskIds.add(task.id);
}

assert.equal(features.type, 'FeatureCollection');
assert.equal(features.features.length, 2, 'Focused query snapshot has exactly 2 facilities');
const byId = new Map(features.features.map(feature => [feature.id, feature]));
assert.equal(byId.size, features.features.length, 'Feature IDs must be unique');
assert.equal(byId.get('node/7202935873').geometry.type, 'Point');
assert.equal(byId.get('way/1279687976').geometry.type, 'Polygon');
for (const feature of features.features) {
  assert.equal(feature.properties.verified_in_field, false, 'No surveyed feature may be implicitly verified');
  const rings = feature.geometry.type === 'Point' ? [[feature.geometry.coordinates]] : feature.geometry.coordinates;
  for (const ring of rings) for (const [lon, lat] of ring) {
    assert.ok(lon >= -180 && lon <= 180 && lat >= -90 && lat <= 90, 'Coordinate outside geographic limits');
  }
  if (feature.geometry.type === 'Polygon') {
    const ring = feature.geometry.coordinates[0];
    assert.deepEqual(ring[0], ring.at(-1), 'Polygon ring must close');
  }
}

console.log(`Sadahalli data checks passed: ${validation.sources.length} sources, ${validation.tasks.length} review tasks, ${features.features.length} OSM facility features.`);

const roads = await readJson(new URL('sadahalli-road-candidates.geojson', base));
assert.equal(roads.type, 'FeatureCollection');
assert.deepEqual(roads.features.map(road => road.id).sort(), ['way/36993366', 'way/779544368']);
for (const road of roads.features) {
  assert.equal(road.geometry.type, 'LineString');
  assert.ok(road.geometry.coordinates.length > 1);
  assert.equal(road.properties.boundaryRelation, 'crosses');
  assert.equal(road.properties.fieldVerified, false);
  assert.equal(road.properties.sourceUrl, 'https://www.openstreetmap.org/' + road.id);
}
