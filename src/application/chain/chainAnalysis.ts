/**
 * Chain pre-flight analysis.
 *
 * - analyzeChain:   explains, before running, which steps will (or may) fail and why
 * - autoFixChain:   applies the suggested fixes (add the "create" step, link ids,
 *                   reorder steps, move deletes to the end) until the chain is clean
 * - pickOperations: chooses a small, self-contained set of endpoints automatically
 *                   (rule-based, or with AI and a rule-based fallback)
 */
import { Operation } from '../../domain/models/Operation';
import { NormalizedSpec } from '../../domain/models/NormalizedSpec';
import { EnvironmentConfig } from '../../domain/models/EnvironmentConfig';
import {
  ChainStep,
  ChainExtract,
  pathParamNames,
  resourceGroup,
  topLevelProps,
  successSchema,
  referencedVars,
  planChainHeuristic,
  stepId,
} from './apiChain.usecase';
import logger from '../../infrastructure/logging/Logger';

export type IssueSeverity = 'error' | 'warning' | 'info';

export type ChainFix =
  | { kind: 'addProducer'; producerOperationId: string; param: string; beforeStepId: string }
  | { kind: 'linkVar'; stepId: string; param: string; var: string }
  | { kind: 'linkBody'; stepId: string; field: string; var: string }
  | { kind: 'moveAfter'; stepId: string; afterStepId: string }
  | { kind: 'moveToEnd'; stepId: string };

export interface ChainIssue {
  stepId?: string;
  stepIndex?: number; // 0-based
  operationId?: string;
  severity: IssueSeverity;
  message: string;
  fix?: ChainFix;
  /** Short human description of the fix, shown on the button */
  fixLabel?: string;
}

export interface ChainAnalysis {
  ready: boolean; // no errors
  errors: number;
  warnings: number;
  issues: ChainIssue[];
}

const VAR_ONLY = /^\s*\{\{\s*([A-Za-z_][\w.-]*)\s*\}\}\s*$/;

function opLabel(op: Operation) {
  return `${op.method} ${op.path}`;
}

function isEmpty(v: any) {
  return v === undefined || v === null || (typeof v === 'string' && v.trim() === '');
}

/** Can `op` produce a value for path param `param` (by creating the resource)? */
export function producerExtract(op: Operation, param: string): ChainExtract | undefined {
  if (op.method !== 'POST' || pathParamNames(op.path).length > 0 || !op.requestBody) return undefined;
  const resp = topLevelProps(successSchema(op));
  const req = topLevelProps(op.requestBody.schema);
  const idLike = /id$/i.test(param);
  if (resp.includes(param)) return { var: param, from: 'response.body', path: param };
  if (idLike && resp.includes('id')) return { var: param, from: 'response.body', path: 'id' };
  if (req.includes(param)) return { var: param, from: 'request.body', path: param };
  if (idLike && req.includes('id')) return { var: param, from: 'request.body', path: 'id' };
  if (idLike && resp.length === 0) return { var: param, from: 'response.body', path: 'id' };
  return undefined;
}

/** Best spec operation that creates the resource a path param refers to. */
export function findProducer(spec: NormalizedSpec, consumer: Operation, param: string): Operation | undefined {
  const group = resourceGroup(consumer.path);
  const candidates = spec.operations
    .filter((o) => resourceGroup(o.path) === group && producerExtract(o, param))
    .sort((a, b) => {
      // Prefer ones that return/accept the field directly, then the shortest path (/pet over /pet/createWithList)
      const direct = (o: Operation) =>
        topLevelProps(successSchema(o)).includes(param) || topLevelProps(o.requestBody?.schema).includes(param) ? 0 : 1;
      return direct(a) - direct(b) || a.path.length - b.path.length;
    });
  return candidates[0];
}

function envHasAuth(env?: EnvironmentConfig | null): boolean {
  const t = env?.authConfig?.type;
  return !!t && t !== 'none';
}

function stepHasAuthHeader(step: ChainStep): boolean {
  return Object.keys(step.headers || {}).some((k) => /authorization|api[-_]?key|x-auth/i.test(k));
}

export function analyzeChain(
  spec: NormalizedSpec,
  steps: ChainStep[],
  env?: EnvironmentConfig | null
): ChainAnalysis {
  const byId = new Map(spec.operations.map((o) => [o.operationId, o]));
  const issues: ChainIssue[] = [];

  // var -> index of the first step that saves it
  const savedAt = new Map<string, number>();
  steps.forEach((s, i) => (s.extract || []).forEach((e) => e.var && !savedAt.has(e.var) && savedAt.set(e.var, i)));

  const deleted = new Map<string, number>(); // "group|token" -> index of deleting step

  if (steps.length === 0) {
    return { ready: false, errors: 1, warnings: 0, issues: [{ severity: 'error', message: 'The chain has no steps.' }] };
  }

  steps.forEach((step, i) => {
    const add = (severity: IssueSeverity, message: string, fix?: ChainFix, fixLabel?: string) =>
      issues.push({ stepId: step.id, stepIndex: i, operationId: step.operationId, severity, message, fix, fixLabel });

    const op = byId.get(step.operationId);
    if (!op) {
      add('error', `Operation "${step.operationId}" does not exist in this spec.`);
      return;
    }
    const group = resourceGroup(op.path);
    const definedBefore = (v: string) => savedAt.has(v) && savedAt.get(v)! < i;

    // --- Variable references anywhere in the request -----------------------
    const refs = referencedVars([step.pathParams, step.queryParams, step.headers, step.body]);
    for (const v of refs) {
      if (definedBefore(v)) continue;
      const later = savedAt.get(v);
      if (later !== undefined && later >= i) {
        add(
          'error',
          later === i
            ? `Uses {{${v}}}, but this same step is the one that saves it – the value doesn't exist yet when the request is sent.`
            : `Uses {{${v}}} before step ${later + 1} saves it, so the value will be missing.`,
          later > i ? { kind: 'moveAfter', stepId: step.id, afterStepId: steps[later].id } : undefined,
          later > i ? `Move after step ${later + 1}` : undefined
        );
      } else {
        const producer = pathParamNames(op.path).includes(v) ? findProducer(spec, op, v) : undefined;
        add(
          'error',
          `Uses {{${v}}}, but no step saves a variable called "${v}".`,
          producer ? { kind: 'addProducer', producerOperationId: producer.operationId, param: v, beforeStepId: step.id } : undefined,
          producer ? `Add "${opLabel(producer)}" first` : undefined
        );
      }
    }

    // --- Path params --------------------------------------------------------
    for (const p of pathParamNames(op.path)) {
      const value = step.pathParams?.[p];
      const varMatch = typeof value === 'string' ? value.match(VAR_ONLY) : null;
      const token = varMatch ? `{{${varMatch[1]}}}` : String(value);

      if (isEmpty(value)) {
        if (definedBefore(p)) {
          add('error', `Path param "${p}" is empty.`, { kind: 'linkVar', stepId: step.id, param: p, var: p }, `Use {{${p}}}`);
        } else {
          const producer = findProducer(spec, op, p);
          add(
            'error',
            `Path param "${p}" is empty, so the URL will be invalid.`,
            producer ? { kind: 'addProducer', producerOperationId: producer.operationId, param: p, beforeStepId: step.id } : undefined,
            producer ? `Add "${opLabel(producer)}" first` : undefined
          );
        }
      } else if (!varMatch && op.method !== 'POST') {
        // A fixed value: it only works if that record already exists on the server
        if (definedBefore(p)) {
          add(
            'warning',
            `Path param "${p}" is the fixed value ${JSON.stringify(value)}, but step ${savedAt.get(p)! + 1} saves {{${p}}} – this step probably should use it.`,
            { kind: 'linkVar', stepId: step.id, param: p, var: p },
            `Use {{${p}}}`
          );
        } else {
          const producer = findProducer(spec, op, p);
          if (producer) {
            add(
              'warning',
              `Uses the fixed ${p} ${JSON.stringify(value)}. Nothing in the chain creates that record, so the server will likely answer 404.`,
              { kind: 'addProducer', producerOperationId: producer.operationId, param: p, beforeStepId: step.id },
              `Add "${opLabel(producer)}" first`
            );
          } else {
            add('info', `Uses the fixed ${p} ${JSON.stringify(value)} – it must already exist on the server.`);
          }
        }
      }

      // Using a record after an earlier step deleted it
      const key = `${group}|${token}`;
      if (deleted.has(key) && !(step.expectStatus || []).includes(404)) {
        const d = deleted.get(key)!;
        add(
          'error',
          `Step ${d + 1} already deleted this ${group}, so this call will get 404.`,
          { kind: 'moveToEnd', stepId: steps[d].id },
          `Move step ${d + 1} (delete) to the end`
        );
      }
    }
    if (op.method === 'DELETE') {
      for (const p of pathParamNames(op.path)) {
        const value = step.pathParams?.[p];
        const m = typeof value === 'string' ? value.match(VAR_ONLY) : null;
        deleted.set(`${group}|${m ? `{{${m[1]}}}` : String(value)}`, i);
      }
    }

    // --- Update-by-body (PUT /pet with "id" in the body) --------------------
    if (pathParamNames(op.path).length === 0 && step.body && typeof step.body === 'object' && !Array.isArray(step.body)) {
      for (const [v, at] of savedAt) {
        if (at >= i || !/id$/i.test(v)) continue;
        const producer = steps[at] && byId.get(steps[at].operationId);
        if (!producer || resourceGroup(producer.path) !== group || op.method === 'POST') continue;
        const field = v in step.body ? v : 'id' in step.body ? 'id' : undefined;
        if (field && !(typeof step.body[field] === 'string' && VAR_ONLY.test(step.body[field]))) {
          add(
            'warning',
            `Body field "${field}" is the fixed value ${JSON.stringify(step.body[field])}, not the ${group} created in step ${at + 1} – this will likely update a record that doesn't exist (404).`,
            { kind: 'linkBody', stepId: step.id, field, var: v },
            `Use {{${v}}} for "${field}"`
          );
        }
      }
    }

    // --- Required body fields / query params ---------------------------------
    const required: string[] = op.requestBody?.schema?.required || [];
    if (step.body && typeof step.body === 'object' && !Array.isArray(step.body) && required.length) {
      const missing = required.filter((f) => isEmpty(step.body[f]));
      if (missing.length) {
        add('error', `Body is missing required field(s): ${missing.join(', ')} – the server will reject it (usually 400/405/422).`);
      }
    }
    for (const p of op.parameters || []) {
      if (p.in === 'query' && p.required && isEmpty(step.queryParams?.[p.name])) {
        add('error', `Required query param "${p.name}" is missing – the server will likely answer 400.`);
      }
    }

    // --- Auth -----------------------------------------------------------------
    const needsAuth = (op.security || []).some((r) => r && Object.keys(r).length > 0);
    if (needsAuth && !envHasAuth(env) && !stepHasAuthHeader(step)) {
      const schemes = (op.security || []).flatMap((r) => Object.keys(r)).join(', ');
      add(
        'warning',
        `The spec says this endpoint needs authentication (${schemes}), but environment "${env?.name || '?'}" has no credentials – it may return 401/403. Add auth to the environment or an Authorization header here.`
      );
    }

    // --- File uploads -------------------------------------------------------------
    const ct = (op.requestBody?.contentType || '').toLowerCase();
    if (ct.includes('multipart') || ct.includes('octet-stream')) {
      add('warning', `This endpoint uploads a file (${ct}); generated text data may be rejected (415/400).`);
    }

    // --- Saved variables that the response doesn't contain ------------------------
    const respProps = topLevelProps(successSchema(op));
    for (const e of step.extract || []) {
      if (!e.var) add('error', 'A saved variable has no name.');
      if (e.from === 'response.body' && e.path && respProps.length) {
        const first = e.path.replace(/^\$\.?/, '').split(/[.[]/)[0];
        if (first && !respProps.includes(first)) {
          add('warning', `Saves {{${e.var}}} from "${e.path}", but the documented response has no "${first}" field.`);
        }
      }
    }
    if (op.method === 'DELETE' && (step.extract || []).some((e) => e.from === 'response.body')) {
      add('info', 'DELETE responses are often empty – saving values from them may fail.');
    }

    // --- Expected status -------------------------------------------------------------
    const declared = (op.responses || []).map((r) => r.statusCode);
    const declaresSuccess = declared.some((c) => c >= 200 && c < 300);
    // Many specs only document error codes – only flag when the spec does list success codes
    if (step.expectStatus?.length && declaresSuccess && !step.expectStatus.some((c) => declared.includes(c))) {
      add('info', `Expected status ${step.expectStatus.join('/')} is not documented for this endpoint (documented: ${declared.join(', ')}).`);
    }
  });

  const errors = issues.filter((x) => x.severity === 'error').length;
  const warnings = issues.filter((x) => x.severity === 'warning').length;
  return { ready: errors === 0, errors, warnings, issues };
}

/** Apply a single fix. Returns the new steps (or null if the fix no longer applies). */
export function applyFix(spec: NormalizedSpec, steps: ChainStep[], fix: ChainFix): ChainStep[] | null {
  const idx = (id: string) => steps.findIndex((s) => s.id === id);
  const copy: ChainStep[] = steps.map((s) => ({ ...s, pathParams: s.pathParams ? { ...s.pathParams } : undefined }));

  switch (fix.kind) {
    case 'linkVar': {
      const i = idx(fix.stepId);
      if (i < 0) return null;
      copy[i].pathParams = { ...(copy[i].pathParams || {}), [fix.param]: `{{${fix.var}}}` };
      return copy;
    }
    case 'linkBody': {
      const i = idx(fix.stepId);
      if (i < 0 || !copy[i].body || typeof copy[i].body !== 'object') return null;
      copy[i].body = { ...copy[i].body, [fix.field]: `{{${fix.var}}}` };
      return copy;
    }
    case 'moveAfter': {
      const i = idx(fix.stepId);
      const j = idx(fix.afterStepId);
      if (i < 0 || j < 0 || j <= i) return null;
      const [moved] = copy.splice(i, 1);
      copy.splice(j, 0, moved); // j shifted left by one after removal → lands right after
      return copy;
    }
    case 'moveToEnd': {
      const i = idx(fix.stepId);
      if (i < 0 || i === copy.length - 1) return null;
      const [moved] = copy.splice(i, 1);
      copy.push(moved);
      return copy;
    }
    case 'addProducer': {
      const target = idx(fix.beforeStepId);
      const producerOp = spec.operations.find((o) => o.operationId === fix.producerOperationId);
      const ex = producerOp && producerExtract(producerOp, fix.param);
      if (target < 0 || !producerOp || !ex) return null;

      // Reuse an existing earlier producer step if there is one – just make it save the value
      const existing = copy.findIndex((s, k) => k < target && s.operationId === producerOp.operationId);
      if (existing >= 0) {
        const extract = [...(copy[existing].extract || [])];
        if (!extract.some((e) => e.var === ex.var)) extract.push(ex);
        copy[existing] = { ...copy[existing], extract };
      } else {
        const base = planChainHeuristic(spec, [producerOp.operationId]).steps[0];
        copy.splice(target, 0, { ...base, id: stepId(copy.length), extract: [ex] });
      }
      // And make the consumer use it
      const consumer = copy.findIndex((s) => s.id === fix.beforeStepId);
      if (consumer >= 0) {
        const op = spec.operations.find((o) => o.operationId === copy[consumer].operationId);
        if (op && pathParamNames(op.path).includes(fix.param)) {
          copy[consumer].pathParams = { ...(copy[consumer].pathParams || {}), [fix.param]: `{{${ex.var}}}` };
        }
      }
      return copy;
    }
  }
  return null;
}

/** Apply fixes for errors and warnings until none are left (or nothing more can be fixed). */
export function autoFixChain(
  spec: NormalizedSpec,
  steps: ChainStep[],
  env?: EnvironmentConfig | null
): { steps: ChainStep[]; applied: string[]; analysis: ChainAnalysis } {
  let current = steps;
  const applied: string[] = [];
  for (let round = 0; round < 25; round++) {
    const analysis = analyzeChain(spec, current, env);
    const fixable = analysis.issues.filter((x) => x.fix && x.severity !== 'info');
    // errors first
    fixable.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'error' ? -1 : 1));
    let changed = false;
    for (const issue of fixable) {
      const next = applyFix(spec, current, issue.fix!);
      if (next) {
        applied.push(
          `Step ${(issue.stepIndex ?? 0) + 1}: ${issue.fixLabel || issue.fix!.kind}`
        );
        current = next;
        changed = true;
        break; // re-analyse after every change – indexes shift
      }
    }
    if (!changed) return { steps: current, applied, analysis };
  }
  return { steps: current, applied, analysis: analyzeChain(spec, current, env) };
}

/**
 * How likely a chain is to run cleanly and how useful it is. Higher is better.
 * Errors dominate, then warnings; among clean chains, longer flows that pass
 * values between steps win over a lone call.
 */
export function chainScore(steps: ChainStep[], analysis: ChainAnalysis): number {
  const links = steps.filter((s) => (s.extract || []).length > 0).length;
  const len = Math.min(steps.length, 6);
  return -100 * analysis.errors - 15 * analysis.warnings + 4 * len + 3 * links - (steps.length < 2 ? 10 : 0);
}

// ---------------------------------------------------------------------------
// Automatic endpoint selection
// ---------------------------------------------------------------------------

function isFileUpload(op: Operation) {
  const ct = (op.requestBody?.contentType || '').toLowerCase();
  return ct.includes('multipart') || ct.includes('octet-stream');
}

/**
 * Rule-based pick: the resource with the most complete create → read → update → delete
 * cycle that doesn't need file uploads. Returns a handful of endpoints.
 */
export function pickOperationsHeuristic(spec: NormalizedSpec, env?: EnvironmentConfig | null): { operationIds: string[]; reason: string } {
  const groups = new Map<string, Operation[]>();
  spec.operations.forEach((o) => {
    const g = resourceGroup(o.path);
    groups.set(g, [...(groups.get(g) || []), o]);
  });

  let best: { score: number; ids: string[]; group: string } | null = null;
  for (const [group, ops] of groups) {
    const usable = ops.filter((o) => !isFileUpload(o));
    const byIdOps = usable.filter((o) => pathParamNames(o.path).length === 1);
    const param = byIdOps.length ? pathParamNames(byIdOps[0].path)[0] : undefined;
    const create = param
      ? usable.find((o) => producerExtract(o, param))
      : usable.find((o) => o.method === 'POST' && pathParamNames(o.path).length === 0);
    if (!create) continue;
    const read = byIdOps.find((o) => o.method === 'GET');
    const update =
      usable.find((o) => (o.method === 'PUT' || o.method === 'PATCH') && pathParamNames(o.path).length === 0) ||
      byIdOps.find((o) => o.method === 'PUT' || o.method === 'PATCH');
    const del = byIdOps.find((o) => o.method === 'DELETE');
    const ids = [create, read, update, del].filter(Boolean).map((o) => o!.operationId);
    const needsAuth = ids.some((id) => (ops.find((o) => o.operationId === id)?.security || []).some((r) => Object.keys(r).length));
    const score = ids.length * 10 + (read ? 5 : 0) - (needsAuth && !envHasAuth(env) ? 3 : 0);
    if (!best || score > best.score) best = { score, ids, group };
  }

  if (!best) {
    // No create endpoint anywhere – fall back to safe read-only calls without path params
    const reads = spec.operations.filter((o) => o.method === 'GET' && pathParamNames(o.path).length === 0).slice(0, 3);
    return {
      operationIds: reads.map((o) => o.operationId),
      reason: 'No endpoint creates data, so only read-only endpoints that need no ids were picked.',
    };
  }
  return {
    operationIds: best.ids,
    reason: `Picked a full lifecycle for "${best.group}": create → read → update → delete, so every id comes from an earlier step.`,
  };
}

interface LlmLike {
  isLlmAvailable(): boolean;
  generateJson<T = any>(prompt: string, systemPrompt?: string): Promise<T>;
}

export async function pickOperationsWithAi(
  spec: NormalizedSpec,
  llm: LlmLike,
  env?: EnvironmentConfig | null,
  goal?: string
): Promise<{ operationIds: string[]; reason: string; source: 'ai' | 'heuristic' }> {
  const fallback = pickOperationsHeuristic(spec, env);
  if (!llm.isLlmAvailable()) return { ...fallback, source: 'heuristic' };

  const catalog = spec.operations.map((o) => ({
    operationId: o.operationId,
    method: o.method,
    path: o.path,
    summary: o.summary,
    fileUpload: isFileUpload(o) || undefined,
    needsAuth: (o.security || []).some((r) => Object.keys(r).length) || undefined,
  }));

  const system = `You choose API endpoints for a test chain that must run successfully end to end.
Return ONLY JSON: {"operationIds":["..."],"reason":"one sentence"}.
Rules: pick 3-6 endpoints that form ONE self-contained flow (create something, then use its id, delete it last).
Never return fewer than 3 unless the API has fewer usable endpoints.
Every endpoint that needs an id in its path must come after an endpoint that creates that resource.
Avoid file uploads (fileUpload: true). ${
    envHasAuth(env)
      ? ''
      : 'The environment has NO credentials: endpoints with needsAuth: true will likely fail – choose a flow whose endpoints do not have needsAuth when one exists.'
  }`;
  const prompt = `API: ${spec.title}\n${goal ? `User goal: ${goal}\n` : ''}Endpoints:\n${JSON.stringify(catalog)}`;

  try {
    const raw: any = await llm.generateJson(prompt, system);
    const valid = new Set(spec.operations.map((o) => o.operationId));
    const ids: string[] = Array.from(
      new Set(((raw?.operationIds || []) as any[]).map(String).filter((id: string) => valid.has(id)))
    ) as string[];
    if (ids.length === 0) return { ...fallback, reason: `AI picked nothing usable – ${fallback.reason}`, source: 'heuristic' };
    return {
      operationIds: ids.slice(0, 10),
      reason: typeof raw?.reason === 'string' ? raw.reason : 'Picked by AI.',
      source: 'ai',
    };
  } catch (err: any) {
    logger.warn('AI endpoint picking failed', { error: err?.message });
    return { ...fallback, reason: `AI unavailable (${err?.message || 'error'}) – ${fallback.reason}`, source: 'heuristic' };
  }
}
