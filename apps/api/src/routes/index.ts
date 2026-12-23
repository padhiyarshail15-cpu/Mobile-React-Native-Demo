import { Router } from 'express';

import {
  createAssistantRouter,
  type AssistantAvailability,
} from '../modules/assistant/assistant.routes';
import { createClimateRouter } from '../modules/climate-analysis/climate-analysis.routes';
import type { ClimateAnalysisService } from '../modules/climate-analysis/climate-analysis.service';
import { createLocationsRouter } from '../modules/locations/locations.routes';
import type { LocationsService } from '../modules/locations/locations.service';

export interface ApiDependencies {
  locations: LocationsService;
  climate: ClimateAnalysisService;
  assistant?: AssistantAvailability;
}

export function createApiRouter({
  locations,
  climate,
  assistant = { kind: 'not_configured' },
}: ApiDependencies): Router {
  const router = Router();

  router.get('/health', (_req, res) => {
    res.json({
      data: { status: 'ok' },
      meta: { timestamp: new Date().toISOString() },
    });
  });

  router.use('/locations', createLocationsRouter(locations));
  router.use('/climate', createClimateRouter(climate));

  router.use('/assistant', createAssistantRouter({ availability: assistant }));

  return router;
}
