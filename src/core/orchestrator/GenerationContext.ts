/**
 * Generation Context.
 * Core context object passed through the generation pipeline.
 * 
 * Domain layer - pure types for orchestration.
 */
import { NormalizedSpec } from '../../domain/models/NormalizedSpec';
import { EnvironmentConfig } from '../../domain/models/EnvironmentConfig';
import { CoverageLevel, PojoMode } from '../../strategies/Strategy';

/**
 * Agent configuration for generation.
 */
export interface AgentConfig {
    /** Coverage level for test generation */
    coverageLevel: CoverageLevel;
    /** POJO generation mode */
    pojoMode: PojoMode;
    /** Languages to generate for */
    languages: ('java' | 'typescript' | 'kotlin')[];
    /** Generation toggles */
    generation: {
        features: boolean;
        steps: boolean;
        tests: boolean;
        pojos: boolean;
        security: boolean;
    };
    /** Output directory */
    outputDir: string;
    /** Additional options */
    options?: Record<string, any>;
}

/**
 * Generation context passed through pipeline.
 */
export interface GenerationContext {
    /** Normalized API specification */
    spec: NormalizedSpec;
    /** Environment configuration */
    environment?: EnvironmentConfig;
    /** Agent configuration */
    config: AgentConfig;
    /** Timestamp */
    timestamp: string;
    /** Unique run ID */
    runId: string;
}

/**
 * Generated artifact from a generator.
 */
export interface GeneratedArtifact {
    /** Artifact type */
    type: 'test' | 'pojo' | 'feature' | 'step' | 'config' | 'report';
    /** Output filename */
    filename: string;
    /** File content */
    content: string;
    /** Language */
    language: 'java' | 'typescript' | 'kotlin' | 'gherkin' | 'json' | 'yaml';
    /** Metadata */
    metadata: {
        generator: string;
        operationId?: string;
        tags?: string[];
    };
}

/**
 * Result of generation pipeline.
 */
export interface GenerationResult {
    /** Whether generation succeeded */
    success: boolean;
    /** Run ID */
    runId: string;
    /** Generated artifacts */
    artifacts: GeneratedArtifact[];
    /** Errors if any */
    errors: { generator: string; message: string }[];
    /** Summary */
    summary: {
        totalArtifacts: number;
        byType: Record<string, number>;
        duration: number;
    };
}

export default GenerationContext;
