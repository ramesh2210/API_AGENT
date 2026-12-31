/**
 * Pending Parameters Store
 * 
 * In-memory store for parameter requests during execution.
 * Allows backend to pause and wait for frontend to provide missing parameters.
 */

import { ParamsRequiredEvent, ParamsProvidedPayload } from '../../domain/models/ExecutionEvents';

interface PendingParamRequest {
  event: ParamsRequiredEvent;
  resolver: (params: Record<string, string>) => void;
  rejecter: (error: Error) => void;
  timeout: NodeJS.Timeout;
}

class PendingParametersStore {
  private requests = new Map<string, PendingParamRequest>();

  /**
   * Create a parameter request and wait for user input
   */
  async requestParameters(event: ParamsRequiredEvent, timeoutMs: number = 300000): Promise<Record<string, string>> {
    const key = `${event.runId}_${event.data.testCaseId}`;

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.requests.delete(key);
        reject(new Error('Parameter input timeout - user did not respond'));
      }, timeoutMs);

      this.requests.set(key, {
        event,
        resolver: resolve,
        rejecter: reject,
        timeout,
      });
    });
  }

  /**
   * Provide parameters for a pending request
   */
  provideParameters(payload: ParamsProvidedPayload): boolean {
    const key = `${payload.runId}_${payload.testCaseId}`;
    const request = this.requests.get(key);

    if (!request) {
      return false; // No pending request found
    }

    clearTimeout(request.timeout);
    request.resolver(payload.pathParams);
    this.requests.delete(key);
    return true;
  }

  /**
   * Get all pending parameter requests (for polling)
   */
  getPendingRequests(): ParamsRequiredEvent[] {
    return Array.from(this.requests.values()).map(req => req.event);
  }

  /**
   * Get pending request for specific run
   */
  getPendingRequestForRun(runId: string): ParamsRequiredEvent | null {
    for (const [key, request] of this.requests.entries()) {
      if (request.event.runId === runId) {
        return request.event;
      }
    }
    return null;
  }

  /**
   * Cancel a parameter request
   */
  cancelRequest(runId: string, testCaseId: string): boolean {
    const key = `${runId}_${testCaseId}`;
    const request = this.requests.get(key);

    if (!request) {
      return false;
    }

    clearTimeout(request.timeout);
    request.rejecter(new Error('Parameter request cancelled by user'));
    this.requests.delete(key);
    return true;
  }
}

export const pendingParametersStore = new PendingParametersStore();
