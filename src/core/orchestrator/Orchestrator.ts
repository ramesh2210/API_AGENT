/**
 * Orchestrator.
 * Coordinates the generation pipeline by invoking strategies and generators.
 * 
 * Core layer - central coordination, no direct generation logic.
 */
import {
    GenerationContext,
    GenerationResult,
    GeneratedArtifact,
    AgentConfig,
} from './GenerationContext';
import { NormalizedSpec } from '../../domain/models/NormalizedSpec';
import { EnvironmentConfig } from '../../domain/models/EnvironmentConfig';
import { getCoverageStrategy, getPojoStrategy } from '../../strategies';
import { generateId } from '../../utils/idGenerator';
import logger from '../../infrastructure/logging/Logger';

/**
 * Generator interface for plugin registration.
 */
export interface Generator {
    /** Generator name */
    readonly name: string;
    /** Generator type */
    readonly type: 'test' | 'pojo' | 'feature' | 'step' | 'security' | 'config';
    /** Whether this generator is enabled */
    isEnabled(context: GenerationContext): boolean;
    /** Generate artifacts */
    generate(context: GenerationContext): Promise<GeneratedArtifact[]>;
}

/**
 * Orchestrator class.
 * Manages the generation pipeline.
 */
export class Orchestrator {
    private generators: Map<string, Generator> = new Map();

    /**
     * Register a generator.
     */
    registerGenerator(generator: Generator): void {
        logger.info(`Registering generator: ${generator.name}`);
        this.generators.set(generator.name, generator);
    }

    /**
     * Unregister a generator.
     */
    unregisterGenerator(name: string): void {
        this.generators.delete(name);
    }

    /**
     * List registered generators.
     */
    listGenerators(): { name: string; type: string }[] {
        return Array.from(this.generators.values()).map(g => ({
            name: g.name,
            type: g.type,
        }));
    }

    /**
     * Create generation context from spec and config.
     */
    createContext(
        spec: NormalizedSpec,
        config: AgentConfig,
        environment?: EnvironmentConfig
    ): GenerationContext {
        return {
            spec,
            config,
            environment,
            timestamp: new Date().toISOString(),
            runId: generateId(),
        };
    }

    /**
     * Execute the generation pipeline.
     */
    async generateFromSwagger(
        spec: NormalizedSpec,
        config: AgentConfig,
        environment?: EnvironmentConfig
    ): Promise<GenerationResult> {
        const startTime = Date.now();
        const context = this.createContext(spec, config, environment);

        logger.info('Starting generation pipeline', {
            runId: context.runId,
            specId: spec.id,
            coverageLevel: config.coverageLevel,
        });

        const artifacts: GeneratedArtifact[] = [];
        const errors: { generator: string; message: string }[] = [];

        // Apply coverage strategy to determine test scope
        const coverageStrategy = getCoverageStrategy(config.coverageLevel);
        const coverageDecision = coverageStrategy.apply({
            operations: spec.operations,
        });

        logger.info('Coverage strategy applied', {
            strategy: coverageStrategy.name,
            operationsToTest: coverageDecision.operationsToTest.length,
            testTypes: coverageDecision.testTypes,
        });

        // Apply POJO strategy if POJOs are enabled
        if (config.generation.pojos) {
            const pojoStrategy = getPojoStrategy(config.pojoMode);
            logger.info('POJO strategy applied', { strategy: pojoStrategy.name });
        }

        // Execute each enabled generator
        for (const generator of this.generators.values()) {
            if (!generator.isEnabled(context)) {
                logger.debug(`Generator ${generator.name} is disabled, skipping`);
                continue;
            }

            try {
                logger.info(`Executing generator: ${generator.name}`);
                const generatorArtifacts = await generator.generate(context);
                artifacts.push(...generatorArtifacts);
                logger.info(`Generator ${generator.name} produced ${generatorArtifacts.length} artifacts`);
            } catch (error) {
                const message = error instanceof Error ? error.message : String(error);
                logger.error(`Generator ${generator.name} failed`, { error: message });
                errors.push({ generator: generator.name, message });
            }
        }

        // Build summary
        const byType: Record<string, number> = {};
        for (const artifact of artifacts) {
            byType[artifact.type] = (byType[artifact.type] || 0) + 1;
        }

        const duration = Date.now() - startTime;

        const result: GenerationResult = {
            success: errors.length === 0,
            runId: context.runId,
            artifacts,
            errors,
            summary: {
                totalArtifacts: artifacts.length,
                byType,
                duration,
            },
        };

        logger.info('Generation pipeline complete', {
            runId: context.runId,
            success: result.success,
            artifacts: artifacts.length,
            errors: errors.length,
            duration,
        });

        return result;
    }
}

// Singleton instance
let orchestratorInstance: Orchestrator | null = null;

/**
 * Get the orchestrator singleton.
 */
export function getOrchestrator(): Orchestrator {
    if (!orchestratorInstance) {
        orchestratorInstance = new Orchestrator();
    }
    return orchestratorInstance;
}

export default Orchestrator;
