import SwaggerLoader, { RemoteLoadOptions } from '../../infrastructure/swagger/SwaggerLoader';
import SwaggerParserAdapter from '../../infrastructure/swagger/SwaggerParserAdapter';
import OpenApiNormalizer from '../../infrastructure/swagger/OpenApiNormalizer';
import SpecRepository from '../../domain/repositories/SpecRepository';
import { NormalizedSpec } from '../../domain/models/NormalizedSpec';
import logger from '../../infrastructure/logging/Logger';

export interface SpecSource {
  type: 'url' | 'file' | 'git' | 'content';
  url?: string;
  path?: string;
  repo?: string;
  ref?: string;
  filePath?: string;
  headers?: Record<string, string>;
  content?: string; // Raw YAML/JSON content for direct ingestion
  name?: string; // Optional display name (defaults to the spec's info.title)
  fileName?: string; // Original uploaded file name, kept for reference
}

/**
 * Make a display name unique among existing specs: 'Petstore' → 'Petstore (2)'.
 */
export function uniqueSpecName(desired: string, existing: string[]): string {
  const taken = new Set(existing.map((t) => t.trim().toLowerCase()));
  const base = desired.trim().replace(/\s\(\d+\)$/, '') || 'Unnamed API';
  if (!taken.has(desired.trim().toLowerCase())) return desired.trim();
  let i = 2;
  while (taken.has(`${base} (${i})`.toLowerCase())) i++;
  return `${base} (${i})`;
}

/**
 * IngestSwaggerUseCase
 * 
 * Orchestrates the ingestion of a Swagger/OpenAPI spec:
 * 1. Load raw content (from URL, file, git, or inline content)
 * 2. Parse (JSON/YAML → object)
 * 3. Normalize (to domain NormalizedSpec)
 * 4. Persist to repository
 */
export class IngestSwaggerUseCase {
  constructor(private readonly specRepository: SpecRepository) { }

  async execute(source: SpecSource, options?: RemoteLoadOptions): Promise<NormalizedSpec> {
    logger.info('Starting spec ingestion', { sourceType: source.type });

    // Step 1: Load raw spec content
    let rawContent: string;
    try {
      if (source.type === 'url') {
        if (!source.url) throw new Error('URL is required for url source type');
        rawContent = await SwaggerLoader.loadFromUrl(source.url, options);
      } else if (source.type === 'file') {
        if (!source.path) throw new Error('Path is required for file source type');
        rawContent = await SwaggerLoader.loadFromFile(source.path);
      } else if (source.type === 'git') {
        if (!source.repo) throw new Error('Repo is required for git source type');
        rawContent = await SwaggerLoader.loadFromGit(
          source.repo,
          source.ref,
          source.filePath
        );
      } else if (source.type === 'content') {
        if (!source.content) throw new Error('Content is required for content source type');
        rawContent = source.content;
      } else {
        throw new Error(`Unknown source type: ${source.type}`);
      }
    } catch (err: any) {
      logger.error('Failed to load spec', { error: err.message, source });
      throw err;
    }

    // Step 2: Parse raw content (JSON/YAML → object)
    let parsedSpec: any;
    try {
      parsedSpec = await SwaggerParserAdapter.parse(rawContent);
      logger.info('Spec parsed successfully');
    } catch (err: any) {
      logger.error('Failed to parse spec', { error: err.message });
      throw err;
    }

    // Step 3: Normalize to domain model
    let normalizedSpec: NormalizedSpec;
    try {
      const sourceLabel = source.url || source.path || source.repo || source.fileName || 'unknown';
      normalizedSpec = OpenApiNormalizer.normalize(parsedSpec, { source: sourceLabel, name: source.name });

      // Never create two specs with the same display name
      const existing = await this.specRepository.list();
      normalizedSpec.title = uniqueSpecName(normalizedSpec.title, existing.map((sp) => sp.title));
      if (source.fileName) normalizedSpec.metadata = { ...(normalizedSpec.metadata || {}), fileName: source.fileName };
      logger.info('Spec normalized', {
        specId: normalizedSpec.id,
        title: normalizedSpec.title,
        operationCount: normalizedSpec.operations.length,
      });
    } catch (err: any) {
      logger.error('Failed to normalize spec', { error: err.message });
      throw err;
    }

    // Step 4: Persist to repository
    try {
      const saved = await this.specRepository.save(normalizedSpec);
      logger.info('Spec saved to repository', { specId: saved.id });
      return saved;
    } catch (err: any) {
      logger.error('Failed to save spec', { error: err.message });
      throw err;
    }
  }
}

export default IngestSwaggerUseCase;
