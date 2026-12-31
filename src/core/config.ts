import env from './env';

// Dynamically load config based on NODE_ENV
let envConfig: any = {};
try {
  envConfig = require(`../../config/${env.nodeEnv}`).default;
} catch (err) {
  // fallback to default if specific env config doesn't exist
  try {
    envConfig = require('../../config/default').default;
  } catch {
    envConfig = {};
  }
}

export interface AppConfig {
  port: number;
  nodeEnv: string;
  logging: {
    level: string;
    filePath: string;
  };
  swagger: {
    maxSizeBytes: number;
    timeoutMs: number;
  };
}

// Merge env values with config file values
export const config: AppConfig = {
  port: env.port,
  nodeEnv: env.nodeEnv,
  logging: {
    level: env.logLevel,
    filePath: envConfig.logging?.filePath || './logs',
  },
  swagger: {
    maxSizeBytes: envConfig.swagger?.maxSizeBytes || 5 * 1024 * 1024,
    timeoutMs: envConfig.swagger?.timeoutMs || 10000,
  },
};

export default config;
