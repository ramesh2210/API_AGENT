import * as fs from 'fs';
import * as path from 'path';
import * as dotenv from 'dotenv';

// Use process.cwd() to resolve project root reliably in dev/prod
const root = process.cwd();

function loadEnvFile(filePath: string) {
  if (fs.existsSync(filePath)) {
    const result = dotenv.config({ path: filePath });
    if (result.error) {
      // fail silently or log error
      console.error(`Error loading ${filePath}:`, result.error);
    }
  }
}

const NODE_ENV = process.env.NODE_ENV || 'development';

// Load base .env then environment specific
loadEnvFile(path.join(root, '.env'));
loadEnvFile(path.join(root, `.env.${NODE_ENV}`));

export const env = {
  nodeEnv: NODE_ENV as 'development' | 'test' | 'production' | string,
  port: process.env.PORT ? Number(process.env.PORT) : 3000,
  logLevel: process.env.LOG_LEVEL || 'info',
  // Add more env-derived values as needed
};

export default env;
