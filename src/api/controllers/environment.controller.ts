import { Request, Response, NextFunction } from 'express';
import { validateCreateEnvironment, validateUpdateEnvironment } from '../validators/environment.validator';
import { CreateEnvironmentDto, UpdateEnvironmentDto, EnvironmentResponseDto, EnvironmentListItemDto } from '../dto/environment.dto';
import { createEnvironment } from '../../application/environment/createEnvironment.usecase';
import { listEnvironments } from '../../application/environment/listEnvironments.usecase';
import { updateEnvironment } from '../../application/environment/updateEnvironment.usecase';
import { deleteEnvironment } from '../../application/environment/deleteEnvironment.usecase';
import { environmentRepository, specRepository } from '../../infrastructure/persistence';
import { EnvironmentConfig } from '../../domain/models/EnvironmentConfig';
import logger from '../../infrastructure/logging/Logger';

// Repository instances (shared in-memory instances)
const envRepo = environmentRepository;
const specRepo = specRepository;

/**
 * Map EnvironmentConfig to EnvironmentResponseDto
 */
function toResponseDto(env: EnvironmentConfig): EnvironmentResponseDto {
  return {
    id: env.id,
    specId: env.specId,
    name: env.name,
    baseUrl: env.baseUrl,
    defaultHeaders: env.defaultHeaders,
    // Expose only the auth type in list responses to avoid leaking credentials
    authConfig: env.authConfig ? { type: env.authConfig.type, credentials: undefined } : env.authConfig,
    description: env.description,
    createdAt: env.createdAt,
    updatedAt: env.updatedAt
  };
}

/**
 * Map EnvironmentConfig to EnvironmentListItemDto
 */
function toListItemDto(env: EnvironmentConfig): EnvironmentListItemDto {
  return {
    id: env.id,
    specId: env.specId,
    name: env.name,
    baseUrl: env.baseUrl,
    description: env.description,
    authConfig: env.authConfig ? { type: env.authConfig.type, credentials: undefined } : env.authConfig,
    createdAt: env.createdAt,
    updatedAt: env.updatedAt
  };
}

/**
 * POST /environment
 * Create a new environment configuration
 */
export async function createEnvironmentHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    validateCreateEnvironment(req.body);
    const dto: CreateEnvironmentDto = req.body;

    const env = await createEnvironment(
      {
        specId: dto.specId,
        name: dto.name,
        baseUrl: dto.baseUrl,
        defaultHeaders: dto.defaultHeaders,
        authConfig: dto.authConfig,
        description: dto.description
      },
      envRepo,
      specRepo
    );

    logger.info('Environment created successfully', { envId: env.id });
    res.status(201).json(toResponseDto(env));
  } catch (error) {
    next(error);
  }
}

/**
 * GET /spec/:specId/environments
 * List all environments for a specific spec
 */
export async function listEnvironmentsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { specId } = req.params;

    if (!specId || typeof specId !== 'string' || specId.trim() === '') {
      res.status(400).json({ error: 'specId is required' });
      return;
    }

    const environments = await listEnvironments(specId, envRepo);

    logger.info('Environments listed successfully', { specId, count: environments.length });
    res.status(200).json(environments.map(toListItemDto));
  } catch (error) {
    next(error);
  }
}

/**
 * GET /environment/:envId
 * Get details of a specific environment
 */
export async function getEnvironmentHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { envId } = req.params;

    if (!envId || typeof envId !== 'string' || envId.trim() === '') {
      res.status(400).json({ error: 'envId is required' });
      return;
    }

    const env = await envRepo.getById(envId);
    if (!env) {
      res.status(404).json({ error: `Environment with id ${envId} not found` });
      return;
    }

    logger.info('Environment retrieved successfully', { envId });
    res.status(200).json(toResponseDto(env));
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /environment/:envId
 * Update an existing environment configuration
 */
export async function updateEnvironmentHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { envId } = req.params;

    if (!envId || typeof envId !== 'string' || envId.trim() === '') {
      res.status(400).json({ error: 'envId is required' });
      return;
    }

    validateUpdateEnvironment(req.body);
    const dto: UpdateEnvironmentDto = req.body;

    const env = await updateEnvironment(
      envId,
      {
        name: dto.name,
        baseUrl: dto.baseUrl,
        defaultHeaders: dto.defaultHeaders,
        authConfig: dto.authConfig,
        description: dto.description
      },
      envRepo
    );

    logger.info('Environment updated successfully', { envId });
    res.status(200).json(toResponseDto(env));
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /environment/:envId
 * Delete (logical) an environment configuration
 */
export async function deleteEnvironmentHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { envId } = req.params;

    if (!envId || typeof envId !== 'string' || envId.trim() === '') {
      res.status(400).json({ error: 'envId is required' });
      return;
    }

    await deleteEnvironment(envId, envRepo);

    logger.info('Environment deleted successfully', { envId });
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}
