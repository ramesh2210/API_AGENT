/**
 * Repository Factory.
 * Provides singleton instances of repositories based on configuration.
 * Allows switching between in-memory and MongoDB implementations.
 * 
 * Infrastructure layer - dependency injection container.
 */
import { SpecRepository } from '../../domain/repositories/SpecRepository';
import { EnvironmentRepository } from '../../domain/repositories/EnvironmentRepository';
import { RunPlanRepository } from '../../domain/repositories/RunPlanRepository';
import { RunReportRepository } from '../../domain/repositories/RunReportRepository';

// In-memory implementations
import { InMemorySpecRepository } from './InMemorySpecRepository';
import { InMemoryEnvironmentRepository } from './InMemoryEnvironmentRepository';
import { InMemoryRunPlanRepository } from './InMemoryRunPlanRepository';
import { InMemoryRunReportRepository } from './InMemoryRunReportRepository';

// MongoDB implementations
import { MongoSpecRepository } from './mongodb/MongoSpecRepository';
import { MongoEnvironmentRepository } from './mongodb/MongoEnvironmentRepository';
import { MongoRunPlanRepository } from './mongodb/MongoRunPlanRepository';
import { MongoRunReportRepository } from './mongodb/MongoRunReportRepository';

import logger from '../logging/Logger';

// Using winston logger from infrastructure/logging/Logger.ts

/**
 * Repository type configuration.
 */
export type RepositoryType = 'memory' | 'mongodb';

/**
 * Repository factory configuration.
 */
export interface RepositoryFactoryConfig {
    type: RepositoryType;
}

/**
 * Load repository configuration from environment.
 */
function loadConfig(): RepositoryFactoryConfig {
    const type = process.env.REPOSITORY_TYPE as RepositoryType || 'memory';

    if (!['memory', 'mongodb'].includes(type)) {
        logger.warn(`Invalid REPOSITORY_TYPE "${type}", defaulting to "memory"`);
        return { type: 'memory' };
    }

    return { type };
}

/**
 * Repository factory singleton.
 * Creates and caches repository instances.
 */
class RepositoryFactory {
    private config: RepositoryFactoryConfig;

    // Cached instances
    private specRepository: SpecRepository | null = null;
    private environmentRepository: EnvironmentRepository | null = null;
    private runPlanRepository: RunPlanRepository | null = null;
    private runReportRepository: RunReportRepository | null = null;

    constructor() {
        this.config = loadConfig();
        logger.info(`Repository factory initialized`, { type: this.config.type });
    }

    /**
     * Get the current repository type.
     */
    getType(): RepositoryType {
        return this.config.type;
    }

    /**
     * Get SpecRepository instance.
     */
    getSpecRepository(): SpecRepository {
        if (!this.specRepository) {
            this.specRepository = this.config.type === 'mongodb'
                ? new MongoSpecRepository()
                : new InMemorySpecRepository();

            logger.debug('Created SpecRepository', { type: this.config.type });
        }
        return this.specRepository;
    }

    /**
     * Get EnvironmentRepository instance.
     */
    getEnvironmentRepository(): EnvironmentRepository {
        if (!this.environmentRepository) {
            this.environmentRepository = this.config.type === 'mongodb'
                ? new MongoEnvironmentRepository()
                : new InMemoryEnvironmentRepository();

            logger.debug('Created EnvironmentRepository', { type: this.config.type });
        }
        return this.environmentRepository;
    }

    /**
     * Get RunPlanRepository instance.
     */
    getRunPlanRepository(): RunPlanRepository {
        if (!this.runPlanRepository) {
            this.runPlanRepository = this.config.type === 'mongodb'
                ? new MongoRunPlanRepository()
                : new InMemoryRunPlanRepository();

            logger.debug('Created RunPlanRepository', { type: this.config.type });
        }
        return this.runPlanRepository;
    }

    /**
     * Get RunReportRepository instance.
     */
    getRunReportRepository(): RunReportRepository {
        if (!this.runReportRepository) {
            this.runReportRepository = this.config.type === 'mongodb'
                ? new MongoRunReportRepository()
                : new InMemoryRunReportRepository();

            logger.debug('Created RunReportRepository', { type: this.config.type });
        }
        return this.runReportRepository;
    }

    /**
     * Reset all cached repositories.
     * Useful for testing or configuration changes.
     */
    reset(): void {
        this.specRepository = null;
        this.environmentRepository = null;
        this.runPlanRepository = null;
        this.runReportRepository = null;
        this.config = loadConfig();
        logger.info('Repository factory reset', { type: this.config.type });
    }
}

// Singleton instance
export const repositoryFactory = new RepositoryFactory();

export default repositoryFactory;
