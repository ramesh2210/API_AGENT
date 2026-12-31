import { NormalizedSpec } from '../../domain/models/NormalizedSpec';
import { Operation as DomainOperation } from '../../domain/models/Operation';

function generateId(prefix = 'spec') {
  return `${prefix}_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
}

function toMethod(m: string) {
  return m.toUpperCase() as DomainOperation['method'];
}

/**
 * Resolve a local JSON pointer like "#/components/schemas/Pet".
 */
function resolvePointer(root: any, ref: string): any {
  if (!ref.startsWith('#/')) return undefined;
  return ref
    .slice(2)
    .split('/')
    .map((p) => p.replace(/~1/g, '/').replace(/~0/g, '~'))
    .reduce((acc: any, key: string) => (acc == null ? undefined : acc[key]), root);
}

/**
 * Recursively inline local $refs. Circular references are cut off after the
 * first repetition (replaced by a plain object/array type) so payload
 * generation never loops forever.
 */
function deref(node: any, root: any, seen: string[] = []): any {
  if (Array.isArray(node)) return node.map((n) => deref(n, root, seen));
  if (!node || typeof node !== 'object') return node;

  if (typeof node.$ref === 'string') {
    const ref = node.$ref;
    if (seen.includes(ref)) {
      const target = resolvePointer(root, ref);
      return { type: target?.type || 'object' };
    }
    const target = resolvePointer(root, ref);
    if (target === undefined) return node; // external/unknown ref – leave as is
    const { $ref, ...siblings } = node;
    return deref({ ...target, ...siblings }, root, [...seen, ref]);
  }

  const out: any = {};
  for (const [k, v] of Object.entries(node)) {
    // Examples are literal values – never try to resolve inside them
    out[k] = k === 'example' || k === 'examples' ? v : deref(v, root, seen);
  }
  return out;
}

/** Pick the first example value from an OAS3 `examples` map. */
function firstExample(media: any): any {
  if (!media) return undefined;
  if (media.example !== undefined) return media.example;
  if (media.examples && typeof media.examples === 'object') {
    const first: any = Object.values(media.examples)[0];
    return first && typeof first === 'object' && 'value' in first ? first.value : undefined;
  }
  return undefined;
}

/** Prefer JSON content when an operation offers several media types. */
function pickContentType(types: string[]): string | undefined {
  return (
    types.find((t) => t.toLowerCase().includes('json')) ||
    types.find((t) => t.toLowerCase().includes('x-www-form-urlencoded')) ||
    types[0]
  );
}

function paramSchema(p: any): any {
  if (p.schema) return p.schema;
  if (!p.type) return undefined;
  // Swagger 2.0 keeps type info directly on the parameter
  const { name, in: _in, required, description, ...rest } = p;
  return rest;
}

export class OpenApiNormalizer {
  /**
   * Normalize a parsed OpenAPI/Swagger document into the domain NormalizedSpec.
   * Extracts title/version/servers/tags and operation metadata
   * (operationId, method, path, parameters, requestBody, responses) with
   * local $refs inlined so downstream payload builders get real schemas.
   */
  static normalize(parsedSpec: any, opts?: { source?: string; name?: string }): NormalizedSpec {
    if (!parsedSpec || typeof parsedSpec !== 'object') {
      throw new Error('parsedSpec must be an object');
    }

    const isOAS3 = !!parsedSpec.openapi;
    const isSwagger2 = !!parsedSpec.swagger;

    const info = parsedSpec.info || {};
    const title = (opts?.name && opts.name.trim()) || info.title || 'Unnamed API';
    const version = info.version || (isSwagger2 ? parsedSpec.swagger : parsedSpec.openapi);

    const servers: string[] = [];
    if (isOAS3 && Array.isArray(parsedSpec.servers)) {
      for (const s of parsedSpec.servers) {
        if (s && s.url) servers.push(String(s.url));
      }
    }
    if (isSwagger2) {
      const basePath = parsedSpec.basePath || '';
      if (parsedSpec.host) {
        const schemes: string[] = parsedSpec.schemes || ['https'];
        const scheme = schemes.includes('https') ? 'https' : schemes[0];
        servers.push(`${scheme}://${parsedSpec.host}${basePath}`);
      } else if (basePath) {
        servers.push(basePath);
      }
    }

    const tags: string[] = (parsedSpec.tags || []).map((t: any) => t.name).filter(Boolean);

    const operations: DomainOperation[] = [];
    const globalConsumes: string[] = parsedSpec.consumes || [];

    const paths = parsedSpec.paths || {};
    for (const pathKey of Object.keys(paths)) {
      const pathItem = deref(paths[pathKey] || {}, parsedSpec);
      const pathParams = pathItem.parameters || [];

      for (const methodKey of Object.keys(pathItem)) {
        const methodLower = methodKey.toLowerCase();
        const allowedMethods = ['get', 'post', 'put', 'patch', 'delete', 'options', 'head'];
        if (!allowedMethods.includes(methodLower)) continue;

        const op = pathItem[methodKey] || {};
        const operationId = op.operationId || `${methodLower}_${pathKey}`;
        const method = toMethod(methodLower);
        const opTags = Array.isArray(op.tags) ? op.tags : [];

        // Operation-level params override path-level params with the same name+in
        const rawParams: any[] = [...pathParams];
        for (const p of op.parameters || []) {
          const idx = rawParams.findIndex((x) => x.name === p.name && x.in === p.in);
          if (idx >= 0) rawParams[idx] = p;
          else rawParams.push(p);
        }

        const params = [] as DomainOperation['parameters'];
        let requestBody: DomainOperation['requestBody'] | null = null;
        const formProps: Record<string, any> = {};
        const formRequired: string[] = [];

        for (const p of rawParams) {
          if (p.in === 'body') {
            // Swagger 2.0 body parameter → requestBody
            const consumes: string[] = op.consumes || globalConsumes;
            requestBody = {
              contentType: pickContentType(consumes) || 'application/json',
              schema: p.schema,
              example: p.schema?.example ?? p['x-example'],
            };
            continue;
          }
          if (p.in === 'formData') {
            formProps[p.name] = paramSchema(p) || { type: 'string' };
            if (p.required) formRequired.push(p.name);
            continue;
          }
          params.push({
            name: p.name,
            in: p.in,
            required: !!p.required || p.in === 'path',
            description: p.description,
            schema: paramSchema(p),
            example: p.example ?? p['x-example'],
          } as any);
        }

        if (!requestBody && Object.keys(formProps).length > 0) {
          const consumes: string[] = op.consumes || globalConsumes;
          const hasFile = Object.values(formProps).some((s: any) => s?.type === 'file');
          requestBody = {
            contentType: hasFile
              ? 'multipart/form-data'
              : consumes.find((c) => c.includes('form')) || 'application/x-www-form-urlencoded',
            schema: { type: 'object', properties: formProps, required: formRequired },
          };
        }

        // requestBody (OAS3)
        if (isOAS3 && op.requestBody && op.requestBody.content) {
          const content = op.requestBody.content;
          const chosen = pickContentType(Object.keys(content));
          if (chosen) {
            requestBody = {
              contentType: chosen,
              schema: content[chosen].schema,
              example: firstExample(content[chosen]),
            };
          }
        }

        // responses
        const responses: DomainOperation['responses'] = [];
        const respObj = op.responses || {};
        for (const statusCode of Object.keys(respObj)) {
          const code = Number(statusCode);
          if (!Number.isFinite(code)) continue; // skip "default", "2XX" etc.
          const r = respObj[statusCode] || {};
          let schema: any = undefined;
          let example: any = undefined;
          if (isOAS3 && r.content) {
            const first = pickContentType(Object.keys(r.content));
            if (first) {
              schema = r.content[first].schema;
              example = firstExample(r.content[first]);
            }
          } else if (r.schema) {
            schema = r.schema;
          }
          responses.push({ statusCode: code, description: r.description, schema, example });
        }

        operations.push({
          operationId: String(operationId),
          method,
          path: pathKey,
          summary: op.summary,
          description: op.description,
          tags: opTags,
          parameters: params,
          requestBody,
          responses,
          security: op.security || parsedSpec.security || [],
        });
      }
    }

    const normalized: NormalizedSpec = {
      id: generateId('spec'),
      title: title,
      version: String(version || ''),
      description: info.description,
      servers,
      tags,
      operations,
      metadata: { source: opts?.source, originalTitle: info.title },
      raw: parsedSpec,
      createdAt: new Date().toISOString(),
    };

    return normalized;
  }
}

export default OpenApiNormalizer;
