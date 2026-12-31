export default {
  logging: {
    level: 'debug',
    filePath: './logs',
  },
  swagger: {
    maxSizeBytes: 10 * 1024 * 1024, // 10MB for dev
    timeoutMs: 15000,
  },
};
