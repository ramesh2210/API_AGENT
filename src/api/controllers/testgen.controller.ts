import { Request, Response, NextFunction } from 'express';
import { validateGenerateTestsRequest } from '../validators/testgen.validator';
import { GenerateTestsRequestDto, GeneratedTestSuiteDto } from '../dto/testgen.dto';
import { generateAxiosTests } from '../../application/testgen/generateAxiosTests.usecase';
import { generateRestAssuredTests } from '../../application/testgen/generateRestAssuredTests.usecase';
import { generateJavaHttpTests } from '../../application/testgen/generateJavaHttpTests.usecase';
import { specRepository } from '../../infrastructure/persistence';
import { InMemoryTestTemplateRepository } from '../../infrastructure/persistence/InMemoryTestTemplateRepository';
import logger from '../../infrastructure/logging/Logger';

const testTemplateRepo = new InMemoryTestTemplateRepository();

/**
 * POST /testgen/generate-axios-tests
 * Generate Jest+Axios test code from spec and selection
 */
export async function generateAxiosTestsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    validateGenerateTestsRequest(req.body);
    const dto: GenerateTestsRequestDto = req.body;

    const testSuite = await generateAxiosTests(
      {
        specId: dto.specId,
        selection: dto.selection,
        options: dto.options,
      },
      specRepository,
      testTemplateRepo
    );

    const response: GeneratedTestSuiteDto = {
      code: testSuite.code,
      metadata: testSuite.metadata,
      testCases: testSuite.testCases,
      specId: testSuite.specId,
    };

    logger.info('Test code generated successfully', {
      specId: dto.specId,
      testCount: testSuite.metadata.testCount,
    });
    res.status(200).json(response);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /testgen/generate-restassured-tests
 * Generate RestAssured (Java) test POJOs from spec
 */
export async function generateRestAssuredTestsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    validateGenerateTestsRequest(req.body);
    const dto: GenerateTestsRequestDto = req.body;

    const result = await generateRestAssuredTests(
      {
        specId: dto.specId,
        selection: dto.selection,
        options: dto.options,
      },
      specRepository
    );

    const response = {
      testCode: result.testCode,
      pojos: result.pojos,
      framework: 'RestAssured',
      language: 'Java',
      instructions: {
        dependencies: [
          'io.rest-assured:rest-assured:5.3.0',
          'org.testng:testng:7.7.1',
          'com.fasterxml.jackson.core:jackson-databind:2.15.0',
          'org.projectlombok:lombok:1.18.30'
        ],
        setup: 'Add dependencies to pom.xml or build.gradle. Place POJOs in models package and test class in tests package.'
      }
    };

    logger.info('RestAssured tests generated', { specId: dto.specId, pojoCount: Object.keys(result.pojos).length });
    res.status(200).json(response);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /testgen/generate-java-http-tests
 * Generate Java HttpClient test POJOs from spec
 */
export async function generateJavaHttpTestsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    validateGenerateTestsRequest(req.body);
    const dto: GenerateTestsRequestDto = req.body;

    const result = await generateJavaHttpTests(
      {
        specId: dto.specId,
        selection: dto.selection,
        options: dto.options,
      },
      specRepository
    );

    const response = {
      testCode: result.testCode,
      pojos: result.pojos,
      baseClient: result.baseClient,
      framework: 'Java HttpClient + TestNG',
      language: 'Java',
      javaVersion: 'Java 11+',
      instructions: {
        dependencies: [
          'org.testng:testng:7.7.1',
          'com.fasterxml.jackson.core:jackson-databind:2.15.0',
          'com.fasterxml.jackson.datatype:jackson-datatype-jsr310:2.15.0',
          'org.projectlombok:lombok:1.18.30'
        ],
        setup: 'Add dependencies to pom.xml or build.gradle. Place ApiClient in utils package, POJOs in models package, and test class in tests package.'
      }
    };

    logger.info('Java HttpClient tests generated', { specId: dto.specId, pojoCount: Object.keys(result.pojos).length });
    res.status(200).json(response);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /testgen/generate-feature-files
 * Generate Gherkin feature files from spec
 */
export async function generateFeatureFilesHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { specId, options } = req.body;

    if (!specId) {
      res.status(400).json({ error: { message: 'specId is required', statusCode: 400 } });
      return;
    }

    // Dynamically import to avoid circular dependencies
    const { generateFeatureFiles } = await import('../../application/testgen/generateFeatureFiles.usecase');

    const features = await generateFeatureFiles(specId, specRepository, options);

    const response = {
      specId,
      features,
      framework: 'Cucumber/Gherkin',
      instructions: {
        setup: 'Place .feature files in src/test/resources/features (Java) or features/ (JavaScript)',
        runner: 'Use cucumber-js or cucumber-jvm to run the tests'
      }
    };

    logger.info('Feature files generated', { specId, featureCount: features.length });
    res.status(200).json(response);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /testgen/generate-step-definitions
 * Generate Cucumber step definitions from spec
 */
export async function generateStepDefinitionsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { specId, options } = req.body;

    if (!specId) {
      res.status(400).json({ error: { message: 'specId is required', statusCode: 400 } });
      return;
    }

    // Dynamically import to avoid circular dependencies
    const { generateStepDefinitions } = await import('../../application/testgen/generateStepDefinitions.usecase');

    const stepDefs = await generateStepDefinitions(specId, specRepository, options);

    const response = {
      specId,
      stepDefinitions: stepDefs,
      instructions: {
        setup: stepDefs.language === 'java'
          ? 'Place in src/test/java/steps package. Add cucumber-java and rest-assured dependencies.'
          : 'Place in step-definitions/ folder. Install @cucumber/cucumber and axios.',
      }
    };

    logger.info('Step definitions generated', { specId, language: stepDefs.language, stepCount: stepDefs.stepCount });
    res.status(200).json(response);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /testgen/generate-typescript-types
 * Generate TypeScript interfaces/types from spec schemas
 */
export async function generateTypeScriptTypesHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { specId, options } = req.body;

    if (!specId) {
      res.status(400).json({ error: { message: 'specId is required', statusCode: 400 } });
      return;
    }

    // Dynamically import to avoid circular dependencies
    const { generateTypeScriptTypes } = await import('../../application/testgen/generateTypeScriptTypes.usecase');

    const result = await generateTypeScriptTypes(specId, specRepository, options);

    const response = {
      specId: result.specId,
      types: result.types,
      indexFile: result.indexFile,
      totalCount: result.totalCount,
      language: 'TypeScript',
      instructions: {
        setup: 'Place the generated file in your src/types/ folder. Import types as needed.',
        usage: 'import { Pet, User, Order } from "./types/api";'
      }
    };

    logger.info('TypeScript types generated', { specId, typeCount: result.totalCount });
    res.status(200).json(response);
  } catch (error) {
    next(error);
  }
}

export default generateAxiosTestsHandler;


