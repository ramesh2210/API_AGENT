import { Request, Response } from 'express';
import { specRepository } from '../../infrastructure/persistence';
import IngestSwaggerUseCase, { uniqueSpecName } from '../../application/spec/ingestSwagger.usecase';
import ValidateSpecUseCase from '../../application/spec/validateSpec.usecase';
import ListOperationsUseCase from '../../application/spec/listOperations.usecase';
import GetSpecByIdUseCase from '../../application/spec/getSpecById.usecase';
import {
  validateImportSpecRequest,
  validateValidateSpecRequest,
  validateSpecId,
} from '../validators/spec.validator';
import * as dto from '../dto/spec.dto';

// Use shared repository instances
const specRepo = specRepository;
const ingestUseCase = new IngestSwaggerUseCase(specRepo);
const validateUseCase = new ValidateSpecUseCase(specRepo);
const listOperationsUseCase = new ListOperationsUseCase(specRepo);
const getSpecByIdUseCase = new GetSpecByIdUseCase(specRepo);

/**
 * POST /api/spec/import
 * Import a Swagger/OpenAPI spec from URL, file, or git
 */
export async function importSpec(req: Request, res: Response) {
  try {
    // Validate request
    const validation = validateImportSpecRequest(req.body);
    if (!validation.valid) {
      return res.status(400).json({ error: 'Validation failed', details: validation.errors });
    }

    const { source } = req.body;

    // Prepare options (forward Authorization header and custom headers)
    const opts: any = {};
    const incomingAuth = (req.headers && (req.headers['authorization'] || req.headers['Authorization'])) as
      | string
      | undefined;

    if (source.headers || incomingAuth) {
      opts.headers = Object.assign({}, source.headers || {});
      if (incomingAuth) {
        opts.headers['Authorization'] = incomingAuth;
      }
    }

    // Execute use case
    const spec = await ingestUseCase.execute(source, opts);

    const response: dto.ImportSpecResponseDto = {
      specId: spec.id,
      title: spec.title,
      version: spec.version,
      operationCount: spec.operations.length,
    };

    return res.status(201).json(response);
  } catch (err: any) {
    // Map upstream status codes
    const statusCode = err && (err.statusCode || err.status);
    if (statusCode && statusCode >= 400 && statusCode < 500) {
      return res.status(statusCode).json({ error: err.message || 'upstream error' });
    }

    return res.status(500).json({ error: err.message || 'import failed' });
  }
}

/**
 * POST /api/spec/validate
 * Validate a spec by specId or raw content
 */
export async function validateSpec(req: Request, res: Response) {
  try {
    const validation = validateValidateSpecRequest(req.body);
    if (!validation.valid) {
      return res.status(400).json({ error: 'Validation failed', details: validation.errors });
    }

    const { specId, content } = req.body;

    let result;
    if (specId) {
      result = await validateUseCase.executeById(specId);
    } else {
      result = await validateUseCase.executeByContent(content);
    }

    const response: dto.ValidateSpecResponseDto = {
      valid: result.valid,
      issues: result.issues,
    };

    return res.status(200).json(response);
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'validation failed' });
  }
}

/**
 * GET /api/spec/:specId
 * Get spec metadata
 */
export async function getSpec(req: Request, res: Response) {
  try {
    const { specId } = req.params;

    const validation = validateSpecId(specId);
    if (!validation.valid) {
      return res.status(400).json({ error: 'Invalid specId', details: validation.errors });
    }

    const metadata = await getSpecByIdUseCase.execute(specId);

    const response: dto.SpecMetadataDto = metadata;

    return res.status(200).json(response);
  } catch (err: any) {
    if (err.message && err.message.includes('not found')) {
      return res.status(404).json({ error: err.message });
    }
    return res.status(500).json({ error: err.message || 'failed to get spec' });
  }
}

/**
 * GET /api/spec/:specId/operations
 * List all operations for a spec
 */
export async function getOperations(req: Request, res: Response) {
  try {
    const { specId } = req.params;

    const validation = validateSpecId(specId);
    if (!validation.valid) {
      return res.status(400).json({ error: 'Invalid specId', details: validation.errors });
    }

    const operations = await listOperationsUseCase.execute(specId);

    const response: dto.ListOperationsResponseDto = {
      specId,
      operations,
    };

    return res.status(200).json(response);
  } catch (err: any) {
    if (err.message && err.message.includes('not found')) {
      return res.status(404).json({ error: err.message });
    }
    return res.status(500).json({ error: err.message || 'failed to get operations' });
  }
}

/**
 * GET /api/spec/:specId/tags
 * Get tag summaries with operation counts
 */
export async function getTags(req: Request, res: Response) {
  try {
    const { specId } = req.params;

    const validation = validateSpecId(specId);
    if (!validation.valid) {
      return res.status(400).json({ error: 'Invalid specId', details: validation.errors });
    }

    const tags = await getSpecByIdUseCase.getTagSummaries(specId);

    const response: dto.ListTagsResponseDto = {
      specId,
      tags,
    };

    return res.status(200).json(response);
  } catch (err: any) {
    if (err.message && err.message.includes('not found')) {
      return res.status(404).json({ error: err.message });
    }
    return res.status(500).json({ error: err.message || 'failed to get tags' });
  }
}

/**
 * GET /api/spec
 * List all specs
 */
export async function listSpecs(req: Request, res: Response) {
  try {
    const specs = await specRepo.list();

    const response = specs.map(spec => ({
      specId: spec.id,
      title: spec.title,
      version: spec.version,
      operationCount: spec.operations.length,
      createdAt: spec.createdAt,
    }));

    return res.status(200).json(response);
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'failed to list specs' });
  }
}

/**
 * DELETE /api/spec/:specId
 * Delete a spec
 */
export async function deleteSpec(req: Request, res: Response) {
  try {
    const { specId } = req.params;

    const validation = validateSpecId(specId);
    if (!validation.valid) {
      return res.status(400).json({ error: 'Invalid specId', details: validation.errors });
    }

    // Check if spec exists
    const existing = await specRepo.getById(specId);
    if (!existing) {
      return res.status(404).json({ error: `Spec with id ${specId} not found` });
    }

    await specRepo.delete(specId);

    return res.status(204).send();
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'failed to delete spec' });
  }
}

/**
 * PATCH /api/spec/:specId
 * Rename a spec. Body: { "title": "New name" } – names are kept unique.
 */
export async function renameSpec(req: Request, res: Response) {
  const { specId } = req.params;
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  if (!title) {
    return res.status(400).json({ error: 'title is required' });
  }
  if (title.length > 200) {
    return res.status(400).json({ error: 'title cannot exceed 200 characters' });
  }

  const spec = await specRepo.getById(specId);
  if (!spec) {
    return res.status(404).json({ error: 'Spec not found' });
  }

  const others = (await specRepo.list()).filter((s) => s.id !== specId).map((s) => s.title);
  spec.title = uniqueSpecName(title, others);
  const saved = await specRepo.save(spec);
  return res.json({ specId: saved.id, title: saved.title });
}

export default { importSpec, validateSpec, getSpec, getOperations, getTags, listSpecs, deleteSpec, renameSpec };
