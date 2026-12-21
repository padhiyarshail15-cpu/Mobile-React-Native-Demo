import { Router } from 'express';

import { parseInput } from '../../middleware/validate';

import {
  climateQuerySchema,
  compareBodySchema,
  timeseriesQuerySchema,
} from './climate-analysis.schemas';
import type { ClimateAnalysisService } from './climate-analysis.service';
import { historyQuerySchema } from './history.schemas';

export function createClimateRouter(service: ClimateAnalysisService): Router {
  const router = Router();

  router.get('/summary', async (req, res) => {
    const { locationId } = parseInput(climateQuerySchema, req.query);
    const data = await service.summary(locationId);
    res.json({ data, meta: {} });
  });

  router.get('/indicators', async (req, res) => {
    const { locationId } = parseInput(climateQuerySchema, req.query);
    const data = await service.indicators(locationId);
    res.json({ data, meta: {} });
  });

  router.get('/timeseries', async (req, res) => {
    const query = parseInput(timeseriesQuerySchema, req.query);
    const data = await service.timeseries(query);
    res.json({ data, meta: {} });
  });

  // The whole world against pre-industrial (1850-1900). The same for everyone, so it may be reused for an hour.
  router.get('/global-warming', async (_req, res) => {
    const data = await service.globalWarming();
    res.set('Cache-Control', 'public, max-age=3600');
    res.json({ data, meta: {} });
  });

  // How much warmer this place is than in 1951-1980 (the Home screen's headline).
  router.get('/warming', async (req, res) => {
    const { locationId } = parseInput(climateQuerySchema, req.query);
    const data = await service.warming(locationId);
    res.json({ data, meta: {} });
  });

  // The History tab: yearly values, each compared with 1951-1980. Defaults to the last 10 full years.
  router.get('/history', async (req, res) => {
    const query = parseInput(historyQuerySchema, req.query);
    const data = await service.history(query);
    res.json({ data, meta: {} });
  });

  // A POST because the answer needs a list of two ids, but it only reads data: nothing is
  // created or changed, so repeating the same request is safe.
  router.post('/compare', async (req, res) => {
    const body = parseInput(compareBodySchema, req.body);
    const data = await service.compare(body);
    res.json({ data, meta: {} });
  });

  // One lightweight list for the whole map. Browsers and the app may reuse it for an hour.
  router.get('/map-markers', async (_req, res) => {
    const data = await service.mapMarkers();
    res.set('Cache-Control', 'public, max-age=3600');
    res.json({ data, meta: {} });
  });

  return router;
}
