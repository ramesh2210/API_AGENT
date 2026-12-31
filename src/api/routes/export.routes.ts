/**
 * Export Routes.
 * Defines API endpoints for exporting collections and CI configurations.
 */
import { Router } from 'express';
import {
    exportPostman,
    exportCIConfig,
    exportTestPackage,
    listPlatforms,
} from '../controllers/export.controller';

const router = Router();

/**
 * POST /export/postman
 * Export spec as Postman collection.
 * 
 * Body:
 * {
 *   "specId": "spec-123",
 *   "baseUrl": "https://api.example.com",
 *   "collectionName": "My API",
 *   "authType": "bearer",  // none | bearer | basic | apikey
 *   "authToken": "..."
 * }
 * 
 * Query: ?download=true to get file download
 */
router.post('/postman', exportPostman);

/**
 * POST /export/ci-config
 * Generate CI/CD configuration.
 * 
 * Body:
 * {
 *   "platform": "github-actions",  // github-actions | gitlab-ci | jenkins
 *   "projectName": "my-api-tests",
 *   "testCommand": "npm test",
 *   "nodeVersion": "18",
 *   "branches": ["main", "develop"],
 *   "includeSecurityTests": true,
 *   "includeLinting": true
 * }
 */
router.post('/ci-config', exportCIConfig);

/**
 * POST /export/test-package
 * Generate CI-ready test package.
 * 
 * Body:
 * {
 *   "specId": "spec-123",
 *   "testCode": "...",  // Generated test code
 *   "packageName": "my-api-tests"
 * }
 */
router.post('/test-package', exportTestPackage);

/**
 * GET /export/platforms
 * List available CI platforms.
 */
router.get('/platforms', listPlatforms);

export default router;
