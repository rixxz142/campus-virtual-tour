// Campus data access. Everything lives in PostgreSQL (settings in api/.env);
// edit it in pgAdmin. api/db/seed.sql holds the initial data for a new database.
import { query } from '../config/database.js';
import { explainDbError } from '../config/dbError.js';

export async function dataSource() {
  try {
    await query('SELECT 1 FROM floors LIMIT 1');
    return 'postgres';
  } catch (err) {
    return `unavailable: ${explainDbError(err) || err.message || err.code}`;
  }
}

const mapFloor = (r) => ({
  id: r.id, code: r.code, name: r.name, short: r.short_label, sortOrder: r.sort_order,
  plan: r.plan_image, planSize: [r.plan_width, r.plan_height], entryLocation: r.entry_location_id,
});
const mapLocation = (r) => ({
  id: r.id, code: r.code, floorId: r.floor_id, name: r.name, summary: r.summary,
  media: r.media, plan: { x: Number(r.plan_x), y: Number(r.plan_y) },
  initialView: r.initial_view, hotspots: r.hotspots,
  ...(r.plan_up === null ? {} : { planUp: Number(r.plan_up) }),
});
const mapPoi = (r) => ({
  id: r.id, locationId: r.location_id, name: r.name, category: r.category, description: r.description,
});

export async function getCampus() {
  const { rows } = await query('SELECT name, site FROM campus WHERE id = 1');
  return rows[0] ?? { name: '', site: '' };
}

export async function getFloors() {
  const { rows } = await query('SELECT * FROM floors ORDER BY sort_order');
  return rows.map(mapFloor);
}

export async function getLocations(floorId) {
  const { rows } = floorId
    ? await query('SELECT * FROM locations WHERE floor_id = $1 ORDER BY id', [floorId])
    : await query('SELECT * FROM locations ORDER BY id');
  return rows.map(mapLocation);
}

export async function getLocation(id) {
  const { rows } = await query('SELECT * FROM locations WHERE id = $1', [id]);
  return rows[0] ? mapLocation(rows[0]) : null;
}

export async function getPois(locationId) {
  const { rows } = locationId
    ? await query('SELECT * FROM pois WHERE location_id = $1 ORDER BY id', [locationId])
    : await query('SELECT * FROM pois ORDER BY id');
  return rows.map(mapPoi);
}

export async function getKnowledge(locationId) {
  const { rows } = await query(
    'SELECT topic, content, location_id FROM campus_knowledge WHERE location_id = $1 OR location_id IS NULL ORDER BY location_id NULLS LAST, id',
    [locationId],
  );
  return rows.map((r) => ({ topic: r.topic, content: r.content, locationId: r.location_id }));
}

export async function getTour() {
  const [campus, floors, locations, pois] = await Promise.all([getCampus(), getFloors(), getLocations(), getPois()]);
  return { campus, floors, locations, pois };
}
