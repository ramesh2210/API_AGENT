import { Operation } from '../../domain/models/Operation';
import { EnvironmentConfig } from '../../domain/models/EnvironmentConfig';
import axiosClient, { HttpResponse } from './AxiosClient';

export interface ExecutionOverrides {
  pathParams?: Record<string, any>;
  query?: Record<string, any>;
  /** Alias of `query` – the web UI and payload generator use this name */
  queryParams?: Record<string, any>;
  headers?: Record<string, string>;
  body?: any;
  timeoutMs?: number;
  retries?: number;
  /** When true, no Authorization/API-key credentials are sent (auth tests) */
  skipAuth?: boolean;
  auth?: {
    username?: string;
    password?: string;
    token?: string;
  };
  [key: string]: any;
}

export interface ExecutionResult {
  status: number;
  statusText: string;
  headers: Record<string, any>;
  body: any;
  durationMs: number;
  request: {
    url: string;
    method: string;
    headers?: Record<string, string>;
    params?: Record<string, any>;
    body?: any;
  };
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildUrl(base: string, path: string, pathParams?: Record<string, any>): string {
  let p = path;
  if (pathParams) {
    for (const [k, v] of Object.entries(pathParams)) {
      if (v === undefined || v === null) continue;
      const value = encodeURIComponent(String(v));
      const key = escapeRegExp(k);
      p = p.replace(new RegExp(`\\{${key}\\}`, 'g'), value);
      p = p.replace(new RegExp(`:${key}(?=/|$)`, 'g'), value);
    }
  }
  return `${base.replace(/\/+$/, '')}/${p.replace(/^\/+/, '')}`;
}

/**
 * Work out the effective base URL.
 *
 * Users commonly enter just the host (e.g. "https://petstore.swagger.io")
 * while the spec declares a base path ("https://petstore.swagger.io/v2").
 * Without the base path every request 404s, so when the environment URL has
 * no path of its own we borrow the path from a spec server on the same host
 * (or from a relative server URL like "/api/v3").
 */
export function resolveBaseUrl(envBaseUrl: string, specServers: string[] = []): string {
  const base = (envBaseUrl || '').trim().replace(/\/+$/, '');
  let envUrl: URL;
  try {
    envUrl = new URL(base);
  } catch {
    return base;
  }
  if (envUrl.pathname && envUrl.pathname !== '/') return base; // user gave a path – trust it

  for (const server of specServers) {
    if (!server) continue;
    if (server.startsWith('/')) {
      const path = server.replace(/\/+$/, '');
      if (path) return `${base}${path}`;
      continue;
    }
    try {
      const s = new URL(server);
      if (s.host === envUrl.host && s.pathname && s.pathname !== '/') {
        return `${base}${s.pathname.replace(/\/+$/, '')}`;
      }
    } catch {
      /* server URL with variables etc. – ignore */
    }
  }

  // Petstore v3 hosts its API under /api/v3 but its spec may list only "/api/v3"
  if (envUrl.host === 'petstore3.swagger.io') return `${base}/api/v3`;
  return base;
}

function encodeBody(data: any, contentType: string): any {
  if (data === undefined || data === null) return data;
  const ct = contentType.toLowerCase();
  if (ct.includes('x-www-form-urlencoded') && typeof data === 'object') {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(data)) {
      if (v === undefined || v === null) continue;
      params.append(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
    }
    return params.toString();
  }
  if (ct.includes('multipart/form-data') && typeof data === 'object') {
    const form = new FormData();
    for (const [k, v] of Object.entries(data)) {
      if (v === undefined || v === null) continue;
      form.append(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
    }
    return form;
  }
  if (ct.includes('octet-stream') && typeof data !== 'string' && !Buffer.isBuffer(data)) {
    return typeof data === 'object' ? JSON.stringify(data) : String(data);
  }
  return data;
}

export async function executeOperation(
  operation: Operation,
  env: EnvironmentConfig,
  overrides?: ExecutionOverrides,
  specServers: string[] = []
): Promise<ExecutionResult> {
  const baseUrl = resolveBaseUrl(env.baseUrl, specServers);
  const url = buildUrl(baseUrl, operation.path, overrides?.pathParams);
  const method = operation.method;
  const headers: Record<string, string> = { ...(env.defaultHeaders || {}), ...(overrides?.headers || {}) };

  const authConfig: any = env.authConfig || {};
  const creds: any = authConfig.credentials || {};
  let authType: string = authConfig.type || 'none';
  let username: string | undefined = creds.username;
  let password: string | undefined = creds.password;
  let token: string = creds.token || '';

  // Explicit override credentials win, but only when they are complete
  const oa: any = overrides?.auth;
  if (oa?.username && oa?.password) {
    authType = 'basic';
    username = oa.username;
    password = oa.password;
  } else if (oa?.token) {
    authType = 'bearer';
    token = oa.token;
  }

  const params: Record<string, any> = { ...(overrides?.query || {}), ...(overrides?.queryParams || {}) };

  if (overrides?.skipAuth) {
    // Auth tests: strip anything that could authenticate the request
    for (const k of Object.keys(headers)) {
      const lk = k.toLowerCase();
      if (lk === 'authorization' || lk.includes('api-key') || lk.includes('apikey') || lk === 'x-auth-token') {
        delete headers[k];
      }
    }
  } else if (authType === 'basic' && username && password) {
    headers['Authorization'] = `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`;
  } else if (authType === 'bearer' && token) {
    headers['Authorization'] = `Bearer ${token}`;
  } else if (authType === 'apiKey' || authType === 'apikey' || authType === 'api_key') {
    const keyName = creds.headerName || creds.apiKeyName || creds.keyName || 'X-API-Key';
    const keyValue = creds.headerValue || creds.apiKey || creds.apiKeyValue || creds.value;
    if (keyValue) {
      if ((creds.apiKeyLocation || creds.in) === 'query') params[keyName] = keyValue;
      else headers[keyName] = keyValue;
    }
  }

  const rawBody = overrides?.body ?? operation.requestBody?.example ?? undefined;
  const hasBody = rawBody !== undefined && rawBody !== null && !['GET', 'HEAD'].includes(method);

  const contentTypeKey = Object.keys(headers).find((k) => k.toLowerCase() === 'content-type');
  let contentType = contentTypeKey ? headers[contentTypeKey] : operation.requestBody?.contentType || 'application/json';
  if (!contentTypeKey && hasBody) {
    // multipart boundaries are set by the runtime – don't hardcode the header
    if (!contentType.toLowerCase().includes('multipart')) headers['Content-Type'] = contentType;
  } else if (!contentTypeKey) {
    contentType = 'application/json';
  }
  if (!Object.keys(headers).some((k) => k.toLowerCase() === 'accept')) {
    headers['Accept'] = 'application/json';
  }

  const data = hasBody ? encodeBody(rawBody, contentType) : undefined;

  const start = Date.now();
  const resp: HttpResponse = await axiosClient.request({
    method: method as any,
    url,
    headers,
    params,
    data,
    timeoutMs: overrides?.timeoutMs,
    retries: overrides?.retries ?? 0,
  });
  const duration = Date.now() - start;

  return {
    status: resp.status,
    statusText: resp.statusText,
    headers: resp.headers,
    body: resp.data,
    durationMs: duration,
    request: {
      url,
      method,
      headers,
      params,
      body: hasBody ? rawBody : undefined,
    },
  };
}

export default executeOperation;
