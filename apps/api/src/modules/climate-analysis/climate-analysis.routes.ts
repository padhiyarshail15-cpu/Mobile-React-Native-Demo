import { Router } from 'express';

import { parseInput } from '../../middleware/validate';

import {
  climateQuerySchema,
  timeseriesQuerySchema,
} from './climate-analysis.schemas';
import type { ClimateAnalysisService } from './climate-analysis.service';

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

  return router;
}
