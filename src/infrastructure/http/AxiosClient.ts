import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse, AxiosError } from 'axios';
import { ExternalServiceError } from '../../core/errors/ExternalServiceError';
import logger from '../logging/Logger';

/**
 * Phase 12: Enhanced AxiosClient with timeouts, retries, and error mapping
 */

export interface HttpRequestOptions {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'OPTIONS' | 'HEAD';
  url: string;
  headers?: Record<string, string>;
  params?: Record<string, any>;
  data?: any;
  timeoutMs?: number;
  retries?: number;
  retryDelay?: number;
}

export interface HttpResponse<T = any> {
  status: number;
  statusText: string;
  headers: Record<string, any>;
  data: T;
  duration?: number;
}

export interface RetryConfig {
  maxRetries: number;
  initialDelayMs: number;
  maxDelayMs: number;
  backoffMultiplier: number;
  retryableStatusCodes: number[];
  retryableErrors: string[];
}

const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxRetries: 3,
  initialDelayMs: 1000,
  maxDelayMs: 10000,
  backoffMultiplier: 2,
  retryableStatusCodes: [408, 429, 500, 502, 503, 504],
  retryableErrors: ['ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'ECONNREFUSED'],
};

export class AxiosClient {
  private readonly client: AxiosInstance;
  private readonly retryConfig: RetryConfig;

  constructor(
    defaults?: AxiosRequestConfig,
    retryConfig: Partial<RetryConfig> = {}
  ) {
    this.client = axios.create({
      timeout: 30000, // Default 30s timeout
      ...defaults,
    });
    this.retryConfig = { ...DEFAULT_RETRY_CONFIG, ...retryConfig };
  }

  async request<T = any>(opts: HttpRequestOptions): Promise<HttpResponse<T>> {
    const maxRetries = opts.retries ?? this.retryConfig.maxRetries;
    let lastError: any;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const startTime = Date.now();
        const response = await this.executeRequest<T>(opts);
        const duration = Date.now() - startTime;

        // Log successful request
        logger.info('HTTP request completed', {
          method: opts.method,
          url: opts.url,
          status: response.status,
          duration,
          attempt: attempt + 1,
        });

        // Check if status code should trigger retry
        if (
          attempt < maxRetries &&
          this.shouldRetryStatus(response.status)
        ) {
          logger.warn('Retryable status code received', {
            status: response.status,
            attempt: attempt + 1,
            maxRetries,
          });
          await this.delay(this.calculateBackoff(attempt));
          continue;
        }

        return { ...response, duration };
      } catch (err: any) {
        lastError = err;

        // Check if error is retryable
        if (attempt < maxRetries && this.isRetryableError(err)) {
          const delay = this.calculateBackoff(attempt);
          logger.warn('Retryable error occurred, retrying', {
            error: err.code || err.message,
            attempt: attempt + 1,
            maxRetries,
            delayMs: delay,
          });
          await this.delay(delay);
          continue;
        }

        // Not retryable or max retries reached
        logger.error('HTTP request failed', {
          method: opts.method,
          url: opts.url,
          error: err.message,
          code: err.code,
          attempt: attempt + 1,
        });

        throw this.mapError(err, opts);
      }
    }

    // Should not reach here, but throw last error if we do
    throw this.mapError(lastError, opts);
  }

  private async executeRequest<T>(opts: HttpRequestOptions): Promise<HttpResponse<T>> {
    const cfg: AxiosRequestConfig = {
      method: opts.method,
      url: opts.url,
      headers: opts.headers,
      params: opts.params,
      // OpenAPI default for arrays is repeated keys: ?tags=a&tags=b (not tags[]=a)
      paramsSerializer: { indexes: null },
      data: opts.data,
      timeout: opts.timeoutMs || this.client.defaults.timeout,
      validateStatus: () => true, // Let caller handle status assertions
    };

    const resp: AxiosResponse<T> = await this.client.request<T>(cfg);

    return {
      status: resp.status,
      statusText: resp.statusText,
      headers: resp.headers as Record<string, any>,
      data: resp.data,
    };
  }

  private shouldRetryStatus(status: number): boolean {
    return this.retryConfig.retryableStatusCodes.includes(status);
  }

  private isRetryableError(err: any): boolean {
    if (axios.isAxiosError(err)) {
      const axiosError = err as AxiosError;

      // Network errors
      if (!axiosError.response && axiosError.code) {
        return this.retryConfig.retryableErrors.includes(axiosError.code);
      }

      // Timeout errors
      if (axiosError.code === 'ECONNABORTED') {
        return true;
      }
    }

    return false;
  }

  private calculateBackoff(attempt: number): number {
    const delay =
      this.retryConfig.initialDelayMs *
      Math.pow(this.retryConfig.backoffMultiplier, attempt);
    return Math.min(delay, this.retryConfig.maxDelayMs);
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private mapError(err: any, opts: HttpRequestOptions): Error {
    if (axios.isAxiosError(err)) {
      const axiosError = err as AxiosError;

      // Timeout error
      if (axiosError.code === 'ECONNABORTED' || axiosError.code === 'ETIMEDOUT') {
        return new ExternalServiceError(
          `Request timeout after ${opts.timeoutMs || this.client.defaults.timeout}ms: ${opts.url}`,
          axiosError.code
        );
      }

      // Network errors
      if (!axiosError.response) {
        const code = axiosError.code || (axiosError as any).cause?.code;
        const hints: Record<string, string> = {
          ECONNREFUSED: 'connection refused – is the server running and is the environment base URL correct?',
          ENOTFOUND: 'host not found – check the environment base URL',
          ECONNRESET: 'connection reset by the server',
          ETIMEDOUT: 'connection timed out',
          CERT_HAS_EXPIRED: 'the server TLS certificate has expired',
        };
        const detail =
          (code && hints[code]) ||
          (axiosError.message && axiosError.message !== 'Error' ? axiosError.message : code || 'unknown network error');
        return new ExternalServiceError(
          `Network error calling ${opts.method} ${opts.url}: ${detail}${code && hints[code] ? ` (${code})` : ''}`,
          axiosError.code || 'NETWORK_ERROR'
        );
      }

      // HTTP errors with response
      return new ExternalServiceError(
        `HTTP ${axiosError.response.status} calling ${opts.method} ${opts.url}: ${axiosError.response.statusText}`,
        `HTTP_${axiosError.response.status}`
      );
    }

    // Unknown error
    return new ExternalServiceError(
      `Unexpected error calling ${opts.method} ${opts.url}: ${err.message}`,
      'UNKNOWN_ERROR'
    );
  }
}

export default new AxiosClient({ timeout: 30000 });
