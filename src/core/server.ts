import config from './config'; // MUST be first to load env vars
import { createApp } from './app';
import logger from '../infrastructure/logging/Logger';

const app = createApp();

const server = app.listen(config.port, '0.0.0.0', () => {
  logger.info(`Swagger AI Agent server started on port ${config.port} (${config.nodeEnv})`);
  logger.info(`Network: http://192.168.0.208:${config.port}`);
});

// Increase default timeout to 5 minutes for long execution runs
server.setTimeout(300000);

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, closing server gracefully...');
  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
});

export default server;
