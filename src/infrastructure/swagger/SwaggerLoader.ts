import * as fs from 'fs';
import * as http from 'http';
import * as https from 'https';
import { URL } from 'url';

export type LoadOptions = {
  timeoutMs?: number; // request timeout in milliseconds
  maxBytes?: number; // maximum bytes to read
};
export type RemoteAuth = {
  type: 'basic';
  username: string;
  password: string;
};

export type RemoteLoadOptions = LoadOptions & {
  headers?: Record<string, string>;
  auth?: RemoteAuth;
};

const DEFAULT_TIMEOUT = 10_000; // 10s
const DEFAULT_MAX_BYTES = 5 * 1024 * 1024; // 5MB

export class SwaggerLoader {
  /**
   * Load a spec from a remote URL with timeout and size limit.
   * Returns raw text (JSON or YAML) for parser consumption.
   */
  static async loadFromUrl(urlStr: string, opts?: RemoteLoadOptions): Promise<string> {
    const timeoutMs = opts?.timeoutMs ?? DEFAULT_TIMEOUT;
    const maxBytes = opts?.maxBytes ?? DEFAULT_MAX_BYTES;
    const headers = opts?.headers ?? {};
    const auth = opts?.auth;

    const url = new URL(urlStr);

    return new Promise<string>((resolve, reject) => {
      const client = url.protocol === 'https:' ? https : http;

      // prepare headers and auth
      const reqHeaders: Record<string, string> = Object.assign({}, headers);
      if (auth && auth.type === 'basic') {
        const token = Buffer.from(`${auth.username}:${auth.password}`).toString('base64');
        reqHeaders['Authorization'] = `Basic ${token}`;
      }

      const requestOptions: http.RequestOptions = {
        method: 'GET',
        headers: reqHeaders,
        hostname: url.hostname,
        port: url.port ? Number(url.port) : undefined,
        path: `${url.pathname}${url.search}`,
      };

      const req = client.request(requestOptions, (res) => {
        const { statusCode = 0 } = res as http.IncomingMessage;
        if (statusCode >= 400) {
          // attach statusCode to error so callers can map responses
          const err: any = new Error(`Failed to fetch ${urlStr} - status ${statusCode}`);
          err.statusCode = statusCode;
          req.destroy();
          return reject(err);
        }

        let received = 0;
        const chunks: Buffer[] = [];

        res.on('data', (chunk: Buffer) => {
          received += chunk.length;
          if (received > maxBytes) {
            req.destroy();
            return reject(new Error(`Spec exceeded max size of ${maxBytes} bytes`));
          }
          chunks.push(chunk);
        });

        res.on('end', () => {
          const buf = Buffer.concat(chunks);
          const text = buf.toString('utf8');
          resolve(text);
        });

        res.on('error', (err) => reject(err));
      });

      req.on('error', (err) => reject(err));

      // timeout handling
      req.setTimeout(timeoutMs, () => {
        req.destroy();
        reject(new Error(`Request to ${urlStr} timed out after ${timeoutMs}ms`));
      });

      req.end();
    });
  }

  /**
   * Load a spec from the local filesystem. Returns raw text (JSON or YAML).
   */
  static async loadFromFile(path: string, opts?: LoadOptions): Promise<string> {
    const maxBytes = opts?.maxBytes ?? DEFAULT_MAX_BYTES;

    const stat = await fs.promises.stat(path).catch((err) => {
      throw new Error(`Cannot access file ${path}: ${err.message}`);
    });

    if (stat.size > maxBytes) {
      throw new Error(`File ${path} exceeds max size of ${maxBytes} bytes`);
    }

    const buf = await fs.promises.readFile(path);
    return buf.toString('utf8');
  }

  /**
   * Stub: load spec from Git repository (clone or direct raw fetch).
   * Not implemented yet — placeholder to be implemented when Git strategy is chosen.
   */
  static async loadFromGit(repo: string, ref?: string, filePath?: string): Promise<string> {
    throw new Error('Not implemented: loadFromGit. Implement with simple-git or by fetching raw file from provider.');
  }
}

export default SwaggerLoader;
