import { Router } from 'express';
import {
  createEnvironmentHandler,
  listEnvironmentsHandler,
  getEnvironmentHandler,
  updateEnvironmentHandler,
  deleteEnvironmentHandler
} from '../controllers/environment.controller';

const router = Router();

/**
 * POST /environment
 * Create a new environment configuration
 */
router.post('/', createEnvironmentHandler);

/**
 * GET /spec/:specId/environments
 * List all environments for a specific spec
 */
router.get('/spec/:specId/environments', listEnvironmentsHandler);

/**
 * GET /environment/:envId
 * Get details of a specific environment
 */
router.get('/:envId', getEnvironmentHandler);

/**
 * PUT /environment/:envId
 * Update an existing environment configuration
 */
router.put('/:envId', updateEnvironmentHandler);

/**
 * DELETE /environment/:envId
 * Delete (logical) an environment configuration
 */
router.delete('/:envId', deleteEnvironmentHandler);

export default router;
