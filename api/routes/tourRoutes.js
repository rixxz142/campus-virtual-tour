import { Router } from 'express';
import { getFloors, getLocations, getLocation, getPois, getTour } from '../db/repository.js';

const router = Router();
const ID = /^[A-Za-z0-9_-]{1,40}$/;

router.get('/tour', async (_req, res, next) => {
  try { res.json(await getTour()); } catch (e) { next(e); }
});

router.get('/floors', async (_req, res, next) => {
  try { res.json(await getFloors()); } catch (e) { next(e); }
});

router.get('/locations', async (req, res, next) => {
  const { floor_id: floorId } = req.query;
  if (floorId !== undefined && !ID.test(floorId)) return res.status(400).json({ error: 'invalid floor_id' });
  try { res.json(await getLocations(floorId)); } catch (e) { next(e); }
});

router.get('/locations/:id', async (req, res, next) => {
  if (!ID.test(req.params.id)) return res.status(400).json({ error: 'invalid id' });
  try {
    const loc = await getLocation(req.params.id);
    if (!loc) return res.status(404).json({ error: 'location not found' });
    res.json(loc);
  } catch (e) { next(e); }
});

router.get('/pois', async (req, res, next) => {
  const { location_id: locationId } = req.query;
  if (locationId !== undefined && !ID.test(locationId)) return res.status(400).json({ error: 'invalid location_id' });
  try { res.json(await getPois(locationId)); } catch (e) { next(e); }
});

export default router;
