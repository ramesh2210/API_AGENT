import { Router } from 'express';
import {
  importSpec,
  validateSpec,
  getSpec,
  getOperations,
  getTags,
  listSpecs,
  deleteSpec,
  renameSpec,
} from '../controllers/spec.controller';
import { listEnvironmentsHandler } from '../controllers/environment.controller';

const router = Router();

// List all specs
router.get('/', listSpecs);

// Import spec
router.post('/import', importSpec);

// Validate spec
router.post('/validate', validateSpec);

// Get spec metadata
router.get('/:specId', getSpec);

// Get operations
router.get('/:specId/operations', getOperations);

// Get tags
router.get('/:specId/tags', getTags);

// List environments for a spec (Phase 5)
router.get('/:specId/environments', listEnvironmentsHandler);

// Delete spec
router.delete('/:specId', deleteSpec);

// Rename a spec
router.patch('/:specId', renameSpec);

export default router;
