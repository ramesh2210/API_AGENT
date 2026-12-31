/**
 * API Chaining
 *
 * A chain is an ordered list of steps. Each step calls one operation and may
 * save values from its request/response into variables; later steps use
 * them via {{variableName}} anywhere in path params, query params, headers
 * or body. Example: POST /pet saves `petId` from response `id`, then
 * GET /pet/{petId} uses pathParams: { petId: "{{petId}}" }.
 *
 * Planning:
 *  - planChainHeuristic: no AI – orders CRUD steps and links ids by naming rules
 *  - planChainWithAi:   asks the LLM for a plan, validates it, falls back to heuristic
 */
import { Operation } from '../../domain/models/Operation';
import { NormalizedSpec } from '../../domain/models/NormalizedSpec';
import { EnvironmentConfig } from '../../domain/models/EnvironmentConfig';
import { executeOperation } from '../../infrastructure/http/AxiosExecutionAdapter';
import { generatePlaceholder } from '../../utils/schemaUtils';
import logger from '../../infrastructure/logging/Logger';

export type ExtractSource = 'response.body' | 'response.header' | 'response.status' | 'request.body';

export interface ChainExtract {
  /** Variable name, used later as {{var}} */
  var: string;
  from: ExtractSource;
  /** Dot path such as "id", "data.items[0].id" (ignored for response.status) */
  path?: string;
}

export interface ChainStep {
  id: string;
  operationId: string;
  /** Optional label shown in the UI */
  name?: string;
  pathParams?: Record<string, any>;
  queryParams?: Record<string, any>;
  headers?: Record<string, string>;
  body?: any;
  extract?: ChainExtract[];
  /** Pass if the response status is one of these (defaults to the spec's 2xx codes) */
  expectStatus?: number[];
}

export interface ChainPlan {
  steps: ChainStep[];
  source: 'heuristic' | 'ai';
  warnings: string[];
}

export interface ChainStepResult {
  stepId: string;
  operationId: string;
  name?: string;
  status: 'passed' | 'failed' | 'error' | 'skipped';
  statusCode?: number;
  expectedStatus: number[];
  durationMs?: number;
  request?: { method: string; url: string; params?: any; headers?: any; body?: any };
  response?: { status: number; statusText: string; headers?: any; body: any };
  extracted: Record<string, any>;
  error?: string;
  /** Values this step took from earlier steps, and where each came from */
  usedVariables?: VariableUse[];
  /** Each pass/fail check that was evaluated, in plain words */
  checks?: StepCheck[];
  /** The request as written in the step, before {{variables}} were filled in */
  template?: { pathParams?: any; queryParams?: any; headers?: any; body?: any };
}

export interface VariableUse {
  name: string;
  value: any;
  /** 0-based index of the step that saved it (undefined = initial variable) */
  fromStepIndex?: number;
  fromStepName?: string;
  fromOperationId?: string;
  source?: ExtractSource;
  path?: string;
  /** Where in this request it was used, e.g. "pathParams.petId" */
  usedIn: string[];
}

export interface StepCheck {
  label: string;
  passed: boolean;
  expected?: any;
  actual?: any;
}

export interface ChainRunResult {
  specId: string;
  envName: string;
  startedAt: string;
  finishedAt: string;
  passed: number;
  failed: number;
  errors: number;
  skipped: number;
  variables: Record<string, any>;
  results: ChainStepResult[];
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const VAR_RE = /\{\{\s*([A-Za-z_][\w.-]*)\s*\}\}/g;

export function stepId(i: number): string {
  return `step_${i + 1}_${Math.random().toString(36).slice(2, 7)}`;
}

export function pathParamNames(path: string): string[] {
  return (path.match(/\{([^}]+)\}/g) || []).map((m) => m.slice(1, -1));
}

export function successCodes(op: Operation): number[] {
  const codes = (op.responses || []).map((r) => r.statusCode).filter((c) => c >= 200 && c < 300);
  return codes.length ? Array.from(new Set(codes)) : [200, 201, 202, 204];
}

export function successSchema(op: Operation): any {
  const ok = (op.responses || []).find((r) => r.statusCode >= 200 && r.statusCode < 300 && r.schema);
  return ok?.schema;
}

export function topLevelProps(schema: any): string[] {
  if (!schema) return [];
  if (schema.properties) return Object.keys(schema.properties);
  if (Array.isArray(schema.allOf)) return schema.allOf.flatMap((s: any) => topLevelProps(s));
  return [];
}

/** First static path segment – used to group related operations (pet, store, user…) */
export function resourceGroup(path: string): string {
  return path.split('/').filter(Boolean)[0] || '/';
}

function crudRank(op: Operation): number {
  const hasParams = pathParamNames(op.path).length > 0;
  switch (op.method) {
    case 'POST':
      return hasParams ? 3 : 0; // create first; sub-actions (uploadImage…) after reads
    case 'GET':
      return hasParams ? 2 : 1;
    case 'PUT':
    case 'PATCH':
      return 4;
    case 'DELETE':
      return 9; // always last in its group
    default:
      return 5;
  }
}

export function defaultBody(op: Operation): any {
  if (!op.requestBody) return undefined;
  if (op.requestBody.example !== undefined) return op.requestBody.example;
  return generatePlaceholder(op.requestBody.schema);
}

export function sampleParam(op: Operation, name: string): any {
  const p = (op.parameters || []).find((x) => x.name === name);
  if (!p) return 'sample';
  if (p.example !== undefined) return p.example;
  const schema: any = p.schema || { type: 'string' };
  if (schema.type === 'array') return [generatePlaceholder(schema.items || { type: 'string' }, name)];
  return generatePlaceholder(schema.type ? schema : { type: 'string' }, name);
}

/** Read "a.b[0].c" (optionally prefixed with "$.") from an object. */
export function readPath(obj: any, path?: string): any {
  if (!path || path === '$') return obj;
  const parts = path
    .replace(/^\$\.?/, '')
    .replace(/\[(\d+)\]/g, '.$1')
    .split('.')
    .filter(Boolean);
  let cur = obj;
  for (const part of parts) {
    if (cur === null || cur === undefined) return undefined;
    cur = cur[part];
  }
  return cur;
}

/**
 * Replace {{var}} references. A string that is exactly "{{var}}" becomes the
 * raw value (keeps numbers/objects); embedded references are stringified.
 */
export function resolveTemplates(value: any, vars: Record<string, any>, missing: Set<string>): any {
  if (typeof value === 'string') {
    const whole = value.match(/^\s*\{\{\s*([A-Za-z_][\w.-]*)\s*\}\}\s*$/);
    if (whole) {
      const name = whole[1];
      if (name in vars) return vars[name];
      missing.add(name);
      return value;
    }
    return value.replace(VAR_RE, (m, name) => {
      if (name in vars) {
        const v = vars[name];
        return typeof v === 'object' ? JSON.stringify(v) : String(v);
      }
      missing.add(name);
      return m;
    });
  }
  if (Array.isArray(value)) return value.map((v) => resolveTemplates(v, vars, missing));
  if (value && typeof value === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value)) out[k] = resolveTemplates(v, vars, missing);
    return out;
  }
  return value;
}

export function referencedVars(value: any, acc = new Set<string>()): Set<string> {
  if (typeof value === 'string') {
    for (const m of value.matchAll(VAR_RE)) acc.add(m[1]);
  } else if (Array.isArray(value)) {
    value.forEach((v) => referencedVars(v, acc));
  } else if (value && typeof value === 'object') {
    Object.values(value).forEach((v) => referencedVars(v, acc));
  }
  return acc;
}

// ---------------------------------------------------------------------------
// Heuristic (no AI) planning
// ---------------------------------------------------------------------------

export function planChainHeuristic(spec: NormalizedSpec, operationIds: string[]): ChainPlan {
  const warnings: string[] = [];
  const byId = new Map(spec.operations.map((o) => [o.operationId, o]));
  const ops = operationIds.map((id) => byId.get(id)).filter((o): o is Operation => !!o);
  operationIds.filter((id) => !byId.has(id)).forEach((id) => warnings.push(`Unknown operation "${id}" skipped`));

  // Keep groups in the order the user picked them, CRUD order inside each group
  const groupOrder: string[] = [];
  ops.forEach((o) => {
    const g = resourceGroup(o.path);
    if (!groupOrder.includes(g)) groupOrder.push(g);
  });
  const ordered = [...ops].sort((a, b) => {
    const ga = groupOrder.indexOf(resourceGroup(a.path));
    const gb = groupOrder.indexOf(resourceGroup(b.path));
    if (ga !== gb) return ga - gb;
    return crudRank(a) - crudRank(b);
  });

  // Which variables will later steps need? (their path param names)
  const needed = new Set<string>();
  ordered.forEach((o) => pathParamNames(o.path).forEach((p) => needed.add(p)));

  const defined = new Map<string, string>(); // var -> group it belongs to
  const steps: ChainStep[] = [];

  ordered.forEach((op, i) => {
    const group = resourceGroup(op.path);
    const step: ChainStep = {
      id: stepId(i),
      operationId: op.operationId,
      name: op.summary || `${op.method} ${op.path}`,
      expectStatus: successCodes(op),
      extract: [],
    };

    // Path params: use a variable from an earlier step if one exists, else a sample value
    const pp: Record<string, any> = {};
    for (const name of pathParamNames(op.path)) {
      pp[name] = defined.has(name) ? `{{${name}}}` : sampleParam(op, name);
      if (!defined.has(name)) {
        warnings.push(`${op.operationId}: no earlier step provides "${name}", using sample value ${JSON.stringify(pp[name])}`);
      }
    }
    if (Object.keys(pp).length) step.pathParams = pp;

    // Required query params
    const qp: Record<string, any> = {};
    for (const p of op.parameters || []) {
      if (p.in !== 'query' || !p.required) continue;
      qp[p.name] = defined.has(p.name) ? `{{${p.name}}}` : sampleParam(op, p.name);
    }
    if (Object.keys(qp).length) step.queryParams = qp;

    // Body: schema placeholder, with id-like fields linked to known variables
    const body = defaultBody(op);
    if (body && typeof body === 'object' && !Array.isArray(body)) {
      for (const [v, g] of defined) {
        if (g !== group) continue;
        if (v in body) body[v] = `{{${v}}}`;
        else if ('id' in body && /id$/i.test(v) && pathParamNames(op.path).length === 0) body.id = `{{${v}}}`;
      }
    }
    if (body !== undefined) step.body = body;

    // Extraction: if a later step needs a param this resource can provide, save it
    const respProps = topLevelProps(successSchema(op));
    const reqProps = topLevelProps(op.requestBody?.schema);
    const groupParams = ordered
      .slice(i + 1)
      .filter((o) => resourceGroup(o.path) === group)
      .flatMap((o) => pathParamNames(o.path));
    for (const name of Array.from(new Set(groupParams))) {
      if (defined.has(name) || !needed.has(name)) continue;
      if (op.method === 'DELETE' || (op.method === 'GET' && pathParamNames(op.path).length > 0)) continue;
      let ex: ChainExtract | undefined;
      if (respProps.includes(name)) ex = { var: name, from: 'response.body', path: name };
      else if (/id$/i.test(name) && respProps.includes('id')) ex = { var: name, from: 'response.body', path: 'id' };
      else if (reqProps.includes(name)) ex = { var: name, from: 'request.body', path: name };
      else if (/id$/i.test(name) && reqProps.includes('id')) ex = { var: name, from: 'request.body', path: 'id' };
      else if (op.method === 'POST' && pathParamNames(op.path).length === 0 && /id$/i.test(name)) {
        ex = { var: name, from: 'response.body', path: 'id' }; // common convention, no schema to confirm
      }
      if (ex) {
        step.extract!.push(ex);
        defined.set(name, group);
      }
    }

    steps.push(step);
  });

  return { steps, source: 'heuristic', warnings };
}

// ---------------------------------------------------------------------------
// AI planning
// ---------------------------------------------------------------------------

interface LlmLike {
  isLlmAvailable(): boolean;
  generateJson<T = any>(prompt: string, systemPrompt?: string): Promise<T>;
}

function describeOp(op: Operation) {
  return {
    operationId: op.operationId,
    method: op.method,
    path: op.path,
    summary: op.summary,
    params: (op.parameters || [])
      .filter((p) => p.in === 'path' || p.in === 'query')
      .map((p) => ({ name: p.name, in: p.in, required: p.required, type: (p.schema as any)?.type || 'string' })),
    requestBodyFields: topLevelProps(op.requestBody?.schema),
    requiredBodyFields: op.requestBody?.schema?.required || [],
    responseFields: topLevelProps(successSchema(op)),
    successCodes: successCodes(op),
  };
}

export async function planChainWithAi(
  spec: NormalizedSpec,
  operationIds: string[],
  llm: LlmLike,
  goal?: string
): Promise<ChainPlan> {
  const fallback = planChainHeuristic(spec, operationIds);
  if (!llm.isLlmAvailable()) {
    return { ...fallback, warnings: ['AI is not configured – used Auto-link instead', ...fallback.warnings] };
  }

  const byId = new Map(spec.operations.map((o) => [o.operationId, o]));
  const ops = operationIds.map((id) => byId.get(id)).filter((o): o is Operation => !!o);

  const system = `You design API test chains. A chain runs steps in order; a step can save values into variables
and later steps reference them as "{{variableName}}" (inside pathParams, queryParams, headers or body).
Return ONLY JSON: {"steps":[{"operationId":"...","name":"short label","pathParams":{},"queryParams":{},"body":<object or null>,
"extract":[{"var":"petId","from":"response.body","path":"id"}],"expectStatus":[200]}]}
Rules:
- Use only the given operationIds. Include every given operation at least once; you may repeat a GET to verify an update.
- Order logically: create before read/update, delete last.
- "from" must be one of: response.body, response.header, response.status, request.body. "path" is a dot path like "id" or "items[0].id".
- Only reference variables extracted by an EARLIER step.
- Path/query values must match the declared types (integers as numbers).
- Bodies: realistic values, include all required fields. Reuse variables (e.g. the same id) where the API needs consistency.`;

  const prompt = `API: ${spec.title}
${goal ? `Goal from the user: ${goal}\n` : ''}Operations:
${JSON.stringify(ops.map(describeOp), null, 2)}`;

  let raw: any;
  try {
    raw = await llm.generateJson(prompt, system);
  } catch (err: any) {
    logger.warn('Chain AI planning failed, using heuristic', { error: err?.message });
    return { ...fallback, warnings: [`AI planning failed (${err?.message || 'unknown error'}) – used Auto-link instead`, ...fallback.warnings] };
  }

  const rawSteps: any[] = Array.isArray(raw?.steps) ? raw.steps : Array.isArray(raw) ? raw : [];
  const warnings: string[] = [];
  const defined = new Set<string>();
  const steps: ChainStep[] = [];
  const validSources: ExtractSource[] = ['response.body', 'response.header', 'response.status', 'request.body'];

  rawSteps.forEach((s, i) => {
    const op = byId.get(String(s?.operationId || ''));
    if (!op || !operationIds.includes(op.operationId)) {
      warnings.push(`AI suggested unknown operation "${s?.operationId}" – skipped`);
      return;
    }
    const heuristicStep = fallback.steps.find((h) => h.operationId === op.operationId);
    const step: ChainStep = {
      id: stepId(i),
      operationId: op.operationId,
      name: typeof s.name === 'string' && s.name.trim() ? s.name.trim() : op.summary || `${op.method} ${op.path}`,
      pathParams: s.pathParams && typeof s.pathParams === 'object' ? s.pathParams : undefined,
      queryParams: s.queryParams && typeof s.queryParams === 'object' ? s.queryParams : undefined,
      headers: s.headers && typeof s.headers === 'object' ? s.headers : undefined,
      body: s.body === null ? undefined : s.body,
      expectStatus:
        Array.isArray(s.expectStatus) && s.expectStatus.every((c: any) => Number.isInteger(c))
          ? s.expectStatus
          : successCodes(op),
      extract: [],
    };

    // Every path param must be filled
    for (const name of pathParamNames(op.path)) {
      if (step.pathParams?.[name] === undefined || step.pathParams?.[name] === '') {
        step.pathParams = { ...(step.pathParams || {}), [name]: heuristicStep?.pathParams?.[name] ?? sampleParam(op, name) };
      }
    }
    // Bodies are required for operations that take one
    if (op.requestBody && (step.body === undefined || typeof step.body !== 'object')) {
      step.body = heuristicStep?.body ?? defaultBody(op);
    }

    // References must point at variables defined earlier
    const refs = referencedVars([step.pathParams, step.queryParams, step.headers, step.body]);
    for (const ref of refs) {
      if (!defined.has(ref)) warnings.push(`Step ${steps.length + 1} (${op.operationId}) uses {{${ref}}} before any step saves it`);
    }

    for (const e of Array.isArray(s.extract) ? s.extract : []) {
      if (!e || typeof e.var !== 'string' || !/^[A-Za-z_][\w.-]*$/.test(e.var)) continue;
      const from: ExtractSource = validSources.includes(e.from) ? e.from : 'response.body';
      step.extract!.push({ var: e.var, from, path: typeof e.path === 'string' ? e.path : undefined });
      defined.add(e.var);
    }
    steps.push(step);
  });

  if (steps.length === 0) {
    return { ...fallback, warnings: ['AI returned no usable steps – used Auto-link instead', ...fallback.warnings] };
  }
  const missingOps = operationIds.filter((id) => byId.has(id) && !steps.some((s) => s.operationId === id));
  if (missingOps.length) warnings.push(`AI left out: ${missingOps.join(', ')} (add them manually if needed)`);

  return { steps, source: 'ai', warnings };
}

// ---------------------------------------------------------------------------
// Running a chain
// ---------------------------------------------------------------------------

export interface RunChainOptions {
  stopOnFailure?: boolean;
  timeoutMs?: number;
  /** Initial variables, e.g. { "baseId": 1 } */
  variables?: Record<string, any>;
}

export async function runChain(
  spec: NormalizedSpec,
  env: EnvironmentConfig,
  steps: ChainStep[],
  options: RunChainOptions = {}
): Promise<ChainRunResult> {
  const byId = new Map(spec.operations.map((o) => [o.operationId, o]));
  const vars: Record<string, any> = { ...(options.variables || {}) };
  // Where each variable's current value came from
  const origin: Record<string, { stepIndex: number; stepName?: string; operationId: string; source: ExtractSource; path?: string }> = {};
  const results: ChainStepResult[] = [];
  const startedAt = new Date().toISOString();
  let halted = false;

  /** Every {{var}} in the step, with the field it appears in */
  const findUses = (step: ChainStep): Map<string, string[]> => {
    const uses = new Map<string, string[]>();
    const walk = (v: any, where: string) => {
      if (typeof v === 'string') {
        for (const m of v.matchAll(VAR_RE)) uses.set(m[1], [...(uses.get(m[1]) || []), where]);
      } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${where}[${i}]`));
      else if (v && typeof v === 'object') Object.entries(v).forEach(([k, x]) => walk(x, where ? `${where}.${k}` : k));
    };
    walk(step.pathParams, 'pathParams');
    walk(step.queryParams, 'queryParams');
    walk(step.headers, 'headers');
    walk(step.body, 'body');
    return uses;
  };

  const describeUses = (step: ChainStep): VariableUse[] =>
    Array.from(findUses(step).entries()).map(([name, usedIn]) => {
      const o = origin[name];
      return {
        name,
        value: vars[name],
        fromStepIndex: o?.stepIndex,
        fromStepName: o?.stepName,
        fromOperationId: o?.operationId,
        source: o?.source,
        path: o?.path,
        usedIn,
      };
    });

  for (const [stepIndex, step] of steps.entries()) {
    const op = byId.get(step.operationId);
    const expected = step.expectStatus && step.expectStatus.length ? step.expectStatus : op ? successCodes(op) : [200];
    const base: ChainStepResult = {
      stepId: step.id,
      operationId: step.operationId,
      name: step.name,
      status: 'skipped',
      expectedStatus: expected,
      extracted: {},
      template: { pathParams: step.pathParams, queryParams: step.queryParams, headers: step.headers, body: step.body },
    };

    if (halted) {
      results.push({ ...base, error: 'Skipped because an earlier step failed' });
      continue;
    }
    if (!op) {
      results.push({ ...base, status: 'error', error: `Operation ${step.operationId} not found in spec` });
      if (options.stopOnFailure !== false) halted = true;
      continue;
    }

    const missing = new Set<string>();
    const usedVariables = describeUses(step);
    base.usedVariables = usedVariables;
    const pathParams = resolveTemplates(step.pathParams || {}, vars, missing);
    const queryParams = resolveTemplates(step.queryParams || {}, vars, missing);
    const headers = resolveTemplates(step.headers || {}, vars, missing);
    const body = step.body === undefined ? defaultBody(op) : resolveTemplates(step.body, vars, missing);

    if (missing.size > 0) {
      results.push({
        ...base,
        status: 'error',
        error: `Unresolved variable(s): ${Array.from(missing).map((m) => `{{${m}}}`).join(', ')}. Make sure an earlier step saves them.`,
      });
      if (options.stopOnFailure !== false) halted = true;
      continue;
    }

    try {
      const exec = await executeOperation(
        op,
        env,
        { pathParams, queryParams, headers, body, timeoutMs: options.timeoutMs, retries: 0 },
        spec.servers || []
      );
      const passed = expected.includes(exec.status);

      const checks: StepCheck[] = [
        {
          label: `Response status ${exec.status} is one of the expected codes (${expected.join(', ')})`,
          passed,
          expected,
          actual: exec.status,
        },
      ];

      // Save variables
      const extracted: Record<string, any> = {};
      const extractErrors: string[] = [];
      for (const ex of step.extract || []) {
        let value: any;
        if (ex.from === 'response.status') value = exec.status;
        else if (ex.from === 'response.header') {
          const key = Object.keys(exec.headers || {}).find((k) => k.toLowerCase() === String(ex.path || '').toLowerCase());
          value = key ? exec.headers[key] : undefined;
        } else if (ex.from === 'request.body') value = readPath(body, ex.path);
        else {
          let respBody = exec.body;
          if (typeof respBody === 'string') {
            try {
              respBody = JSON.parse(respBody);
            } catch {
              /* not JSON */
            }
          }
          value = readPath(respBody, ex.path);
        }
        const where = ex.from === 'response.status' ? 'response status' : `${ex.from}${ex.path ? `.${ex.path}` : ''}`;
        if (value === undefined) {
          extractErrors.push(`could not read "${ex.path}" from ${ex.from} for {{${ex.var}}}`);
          checks.push({ label: `Save {{${ex.var}}} from ${where} – field not found`, passed: false });
        } else {
          vars[ex.var] = value;
          extracted[ex.var] = value;
          origin[ex.var] = { stepIndex, stepName: step.name, operationId: step.operationId, source: ex.from, path: ex.path };
          checks.push({ label: `Saved {{${ex.var}}} from ${where}`, passed: true, actual: value });
        }
      }

      const failedExtraction = passed && extractErrors.length > 0;
      results.push({
        ...base,
        status: passed && !failedExtraction ? 'passed' : 'failed',
        statusCode: exec.status,
        durationMs: exec.durationMs,
        request: exec.request,
        response: { status: exec.status, statusText: exec.statusText, headers: exec.headers, body: exec.body },
        extracted,
        checks,
        error: !passed
          ? `Expected status ${expected.join(' / ')}, got ${exec.status}`
          : failedExtraction
            ? `Saved variables failed: ${extractErrors.join('; ')}`
            : undefined,
      });
      if ((!passed || failedExtraction) && options.stopOnFailure !== false) halted = true;
    } catch (err: any) {
      results.push({ ...base, status: 'error', error: err?.message || String(err) });
      if (options.stopOnFailure !== false) halted = true;
    }
  }

  return {
    specId: spec.id,
    envName: env.name,
    startedAt,
    finishedAt: new Date().toISOString(),
    passed: results.filter((r) => r.status === 'passed').length,
    failed: results.filter((r) => r.status === 'failed').length,
    errors: results.filter((r) => r.status === 'error').length,
    skipped: results.filter((r) => r.status === 'skipped').length,
    variables: vars,
    results,
  };
}
