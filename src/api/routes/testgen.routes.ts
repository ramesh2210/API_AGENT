import { Router } from 'express';
import {
  generateAxiosTestsHandler,
  generateRestAssuredTestsHandler,
  generateJavaHttpTestsHandler,
  generateFeatureFilesHandler,
  generateStepDefinitionsHandler,
  generateTypeScriptTypesHandler
} from '../controllers/testgen.controller';

const router = Router();

/**
 * POST /testgen/generate-axios-tests
 * Generate Jest+Axios test code for selected operations
 */
router.post('/generate-axios-tests', generateAxiosTestsHandler);

/**
 * POST /testgen/generate-restassured-tests
 * Generate RestAssured (Java) test POJOs for selected operations
 */
router.post('/generate-restassured-tests', generateRestAssuredTestsHandler);

/**
 * POST /testgen/generate-java-http-tests
 * Generate Java HttpClient test POJOs for selected operations
 */
router.post('/generate-java-http-tests', generateJavaHttpTestsHandler);

/**
 * POST /testgen/generate-feature-files
 * Generate Gherkin feature files from spec
 */
router.post('/generate-feature-files', generateFeatureFilesHandler);

/**
 * POST /testgen/generate-step-definitions
 * Generate Cucumber step definitions from spec
 */
router.post('/generate-step-definitions', generateStepDefinitionsHandler);

/**
 * POST /testgen/generate-typescript-types
 * Generate TypeScript interfaces/types from spec schemas
 */
router.post('/generate-typescript-types', generateTypeScriptTypesHandler);

export default router;


