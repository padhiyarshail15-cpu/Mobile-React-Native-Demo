import { Router, type RequestHandler } from 'express';

import { AppError } from '../../middleware/AppError';
import { parseInput } from '../../middleware/validate';

import { askBodySchema, registerBodySchema } from './assistant.schemas';
import type { AssistantService } from './assistant.service';

export const DEVICE_TOKEN_HEADER = 'x-device-token';

export type AssistantAvailability =
  | { kind: 'ready'; service: AssistantService }
  | { kind: 'disabled' } // ASSISTANT_ENABLED=false
  | { kind: 'not_configured' }; // no API key or no device secret

interface AssistantRouterOptions {
  availability: AssistantAvailability;
}

export function createAssistantRouter({
  availability,
}: AssistantRouterOptions): Router {
  const router = Router();

  if (availability.kind !== 'ready') {
    router.use(() => {
      throw availability.kind === 'disabled'
        ? new AppError(
            501,
            'ASSISTANT_DISABLED',
            'Ask AI is turned off for now'
          )
        : new AppError(
            501,
            'ASSISTANT_NOT_CONFIGURED',
            'The assistant is not set up on this server'
          );
    });
    return router;
  }

  const { service } = availability;
  const schema = askBodySchema(service.maxQuestionLength);

  // Checks the X-Device-Token header and passes the device id on.
  const requireDevice: RequestHandler = async (req, res, next) => {
    res.locals.deviceId = await service.verifyDevice(
      req.get(DEVICE_TOKEN_HEADER)
    );
    next();
  };

  const deviceId = (locals: Record<string, unknown>): string => {
    const id = locals.deviceId;
    if (typeof id !== 'string') throw new Error('requireDevice did not run');
    return id;
  };

  // The app calls this once and keeps the token. The same phone always gets the same device.
  router.post('/device', async (req, res) => {
    const token = await service.registerDevice(
      parseInput(registerBodySchema, req.body)
    );
    res.status(201).json({ data: { token }, meta: {} });
  });

  router.get('/quota', requireDevice, async (_req, res) => {
    const data = await service.quota(deviceId(res.locals));
    res.json({ data, meta: {} });
  });

  router.post('/ask', requireDevice, async (req, res) => {
    const body = parseInput(schema, req.body);
    const result = await service.ask(deviceId(res.locals), body);
    res.json({
      data: result.answer,
      meta: {
        model: service.model,
        quota: result.quota,
      },
    });
  });

  return router;
}
