/**
 * MongoDB configuration settings.
 * Loaded from environment variables.
 */
export interface MongoDbConfig {
    /** MongoDB connection URI */
    uri: string;
    /** Database name */
    databaseName: string;
    /** Connection timeout in ms */
    connectTimeoutMs: number;
    /** Server selection timeout in ms */
    serverSelectionTimeoutMs: number;
    /** Enable connection pooling */
    poolSize: number;
    /** Enable retryable writes */
    retryWrites: boolean;
}

/**
 * Load MongoDB configuration from environment variables.
 * Falls back to defaults for development.
 */
export function loadMongoDbConfig(): MongoDbConfig {
    return {
        uri: process.env.MONGODB_URI || 'mongodb://localhost:27017',
        databaseName: process.env.MONGODB_DATABASE || 'swagger_ai_agent',
        connectTimeoutMs: parseInt(process.env.MONGODB_CONNECT_TIMEOUT_MS || '10000', 10),
        serverSelectionTimeoutMs: parseInt(process.env.MONGODB_SERVER_SELECTION_TIMEOUT_MS || '5000', 10),
        poolSize: parseInt(process.env.MONGODB_POOL_SIZE || '10', 10),
        retryWrites: process.env.MONGODB_RETRY_WRITES !== 'false',
    };
}

export default loadMongoDbConfig;
