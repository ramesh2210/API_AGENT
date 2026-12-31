/**
 * Export Controller.
 * Handles HTTP requests for exporting collections and CI configs.
 * 
 * API layer - thin controller, delegates to use cases.
 */
import { Request, Response, NextFunction } from 'express';
import { exportPostmanCollection } from '../../application/export/exportPostmanCollection.usecase';
import { generateCIConfig, CIPlatform } from '../../application/export/generateCIConfig.usecase';
import { packageTestsForCI } from '../../application/export/packageTestsForCI.usecase';
import { InMemorySpecRepository } from '../../infrastructure/persistence/InMemorySpecRepository';
import { ValidationError } from '../../core/errors/ValidationError';
import { NotFoundError } from '../../core/errors/NotFoundError';

const specRepository = new InMemorySpecRepository();

/**
 * POST /api/export/postman
 * Export spec as Postman collection.
 */
export async function exportPostman(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    try {
        const { specId, baseUrl, collectionName, authType, authToken } = req.body;

        if (!specId) {
            throw new ValidationError('specId is required');
        }

        const spec = await specRepository.getById(specId);
        if (!spec) {
            throw new NotFoundError(`Spec not found: ${specId}`);
        }

        const result = exportPostmanCollection({
            spec,
            baseUrl,
            collectionName,
            authType,
            authToken,
        });

        // Option to download as file
        if (req.query.download === 'true') {
            res.setHeader('Content-Type', 'application/json');
            res.setHeader(
                'Content-Disposition',
                `attachment; filename="${spec.title.replace(/\s+/g, '_')}.postman_collection.json"`
            );
            res.send(result.json);
            return;
        }

        res.json({
            success: true,
            data: {
                collection: result.collection,
                itemCount: result.itemCount,
            },
        });
    } catch (error) {
        next(error);
    }
}

/**
 * POST /api/export/ci-config
 * Generate CI/CD configuration.
 */
export async function exportCIConfig(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    try {
        const {
            platform,
            projectName,
            testCommand,
            nodeVersion,
            branches,
            includeSecurityTests,
            includeLinting,
        } = req.body;

        if (!platform) {
            throw new ValidationError('platform is required (github-actions, gitlab-ci, jenkins)');
        }

        if (!projectName) {
            throw new ValidationError('projectName is required');
        }

        const validPlatforms: CIPlatform[] = ['github-actions', 'gitlab-ci', 'jenkins'];
        if (!validPlatforms.includes(platform)) {
            throw new ValidationError(`platform must be one of: ${validPlatforms.join(', ')}`);
        }

        const result = generateCIConfig({
            platform,
            projectName,
            testCommand,
            nodeVersion,
            branches,
            includeSecurityTests,
            includeLinting,
        });

        res.json({
            success: true,
            data: result,
        });
    } catch (error) {
        next(error);
    }
}

/**
 * POST /api/export/test-package
 * Generate CI-ready test package.
 */
export async function exportTestPackage(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    try {
        const { specId, testCode, packageName } = req.body;

        if (!specId) {
            throw new ValidationError('specId is required');
        }
        if (!testCode) {
            throw new ValidationError('testCode is required');
        }

        const spec = await specRepository.getById(specId);
        if (!spec) {
            throw new NotFoundError(`Spec not found: ${specId}`);
        }

        const result = packageTestsForCI({
            spec,
            testCode,
            packageName,
        });

        res.json({
            success: true,
            data: result,
        });
    } catch (error) {
        next(error);
    }
}

/**
 * GET /api/export/platforms
 * List available CI platforms.
 */
export async function listPlatforms(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    try {
        const platforms = [
            {
                id: 'github-actions',
                name: 'GitHub Actions',
                filename: '.github/workflows/api-tests.yml',
            },
            {
                id: 'gitlab-ci',
                name: 'GitLab CI',
                filename: '.gitlab-ci.yml',
            },
            {
                id: 'jenkins',
                name: 'Jenkins Pipeline',
                filename: 'Jenkinsfile',
            },
        ];

        res.json({
            success: true,
            data: platforms,
        });
    } catch (error) {
        next(error);
    }
}

export default {
    exportPostman,
    exportCIConfig,
    exportTestPackage,
    listPlatforms,
};
