/**
 * Central route aggregator.
 * Mounts all API route modules under a common prefix.
 */
import { Router } from 'express';
import specRoutes from './spec.routes';
import environmentRoutes from './environment.routes';
import executionRoutes from './execution.routes';
import testgenRoutes from './testgen.routes';
import llmRoutes from './llm.routes';
import mcpRoutes from './mcp.routes';
import securityRoutes from './security.routes';
import graphqlRoutes from './graphql.routes';
import exportRoutes from './export.routes';
import chainRoutes from './chain.routes';

const router = Router();

// Health check at API root
router.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Mount route modules
router.use('/spec', specRoutes);
router.use('/environment', environmentRoutes);
router.use('/execution', executionRoutes);
router.use('/testgen', testgenRoutes);
router.use('/llm', llmRoutes);
router.use('/mcp', mcpRoutes);
router.use('/security', securityRoutes);
router.use('/graphql', graphqlRoutes);
router.use('/export', exportRoutes);
router.use('/chain', chainRoutes);

export default router;
