import { SwaggerLoader } from '../../../../src/infrastructure/swagger/SwaggerLoader';

describe('SwaggerLoader', () => {
  describe('loadFromFile', () => {
    it('should throw error for non-existent file', async () => {
      await expect(SwaggerLoader.loadFromFile('/non/existent/path.yaml')).rejects.toThrow();
    });
  });

  describe('loadFromGit', () => {
    it('should throw not implemented error', async () => {
      await expect(SwaggerLoader.loadFromGit('repo', 'main', 'spec.yaml')).rejects.toThrow(
        'Not implemented'
      );
    });
  });

  describe('loadFromUrl', () => {
    it('should reject invalid URLs', async () => {
      await expect(SwaggerLoader.loadFromUrl('not-a-url')).rejects.toThrow();
    });
  });
});
