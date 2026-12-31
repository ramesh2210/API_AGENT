/**
 * Utility functions for generating unique IDs.
 * Keeps ID generation isolated and easy to swap (e.g., UUID library later).
 */

/**
 * Generate a unique ID with an optional prefix.
 * Format: <prefix>_<timestamp>_<random>
 */
export function generateId(prefix = 'id'): string {
  const timestamp = Date.now();
  const random = Math.floor(Math.random() * 100000);
  return `${prefix}_${timestamp}_${random}`;
}

/**
 * Generate a spec ID.
 */
export function generateSpecId(): string {
  return generateId('spec');
}

/**
 * Generate a run ID.
 */
export function generateRunId(): string {
  return generateId('run');
}

/**
 * Generate an environment ID.
 */
export function generateEnvId(): string {
  return generateId('env');
}

/**
 * Generate a test case ID.
 */
export function generateTestCaseId(): string {
  return generateId('tc');
}

export default {
  generateId,
  generateSpecId,
  generateRunId,
  generateEnvId,
  generateTestCaseId,
};
