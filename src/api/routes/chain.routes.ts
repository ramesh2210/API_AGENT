import { Router, Request, Response } from 'express';
import { specRepository, environmentRepository } from '../../infrastructure/persistence';
import llmClient from '../../infrastructure/llm/PayloadBuilderLlmClient';
import {
  planChainHeuristic,
  planChainWithAi,
  runChain,
  ChainStep,
} from '../../application/chain/apiChain.usecase';
import {
  analyzeChain,
  autoFixChain,
  applyFix,
  pickOperationsHeuristic,
  pickOperationsWithAi,
  chainScore,
  ChainFix,
} from '../../application/chain/chainAnalysis';
import logger from '../../infrastructure/logging/Logger';

const router = Router();

async function loadSpecAndEnv(specId: string, envName?: string) {
  const spec = await specRepository.getById(specId);
  const env = spec && envName ? await environmentRepository.findBySpecAndName(specId, envName) : null;
  return { spec, env };
}

function validSteps(steps: any): steps is ChainStep[] {
  return Array.isArray(steps) && steps.length <= 100 && steps.every((s) => s && typeof s.operationId === 'string');
}

/**
 * POST /api/chain/plan
 * Body: { specId, envName?, operationIds?: string[], mode: 'auto' | 'ai', goal?: string }
 * - operationIds given  → builds a chain from exactly those and reports problems (no silent changes)
 * - operationIds empty  → picks endpoints automatically, then auto-fixes so it is ready to run
 */
router.post('/plan', async (req: Request, res: Response) => {
  const { specId, envName, operationIds, mode, goal } = req.body || {};
  if (!specId) return res.status(400).json({ error: 'specId is required' });
  if (operationIds !== undefined && !Array.isArray(operationIds)) {
    return res.status(400).json({ error: 'operationIds must be an array' });
  }
  if ((operationIds || []).length > 50) return res.status(400).json({ error: 'A chain can contain at most 50 operations' });

  const { spec, env } = await loadSpecAndEnv(specId, envName);
  if (!spec) return res.status(404).json({ error: 'Spec not found' });
  const goalText = typeof goal === 'string' && goal.trim() ? goal.trim().slice(0, 500) : undefined;

  let ids: string[] = (operationIds || []).map(String);
  let autoPicked = false;
  let pickReason: string | undefined;
  let pickSource: 'ai' | 'heuristic' | undefined;

  if (ids.length === 0) {
    const pick =
      mode === 'ai'
        ? await pickOperationsWithAi(spec, llmClient, env, goalText)
        : { ...pickOperationsHeuristic(spec, env), source: 'heuristic' as const };
    ids = pick.operationIds;
    pickReason = pick.reason;
    pickSource = pick.source;
    autoPicked = true;
    if (ids.length === 0) return res.status(422).json({ error: 'Could not find endpoints that can be chained in this spec' });
  }

  let plan = mode === 'ai' ? await planChainWithAi(spec, ids, llmClient, goalText) : planChainHeuristic(spec, ids);

  // Auto-picked chains are made ready to run; user-picked ones are only analysed
  let steps = plan.steps;
  let applied: string[] = [];
  let analysis;
  if (autoPicked) {
    const fixed = autoFixChain(spec, steps, env);
    steps = fixed.steps;
    applied = fixed.applied;
    analysis = fixed.analysis;

    // Guardrail: only overrule the AI when its pick is riskier than the rule-based one
    // (more likely failures/warnings) or is a lone call while a real flow exists.
    if (pickSource === 'ai') {
      const rulePick = pickOperationsHeuristic(spec, env);
      if (rulePick.operationIds.length) {
        const rulePlan = planChainHeuristic(spec, rulePick.operationIds);
        const ruleFixed = autoFixChain(spec, rulePlan.steps, env);
        const ai = analysis;
        const rule = ruleFixed.analysis;
        const aiRiskier =
          ai.errors > rule.errors ||
          (ai.errors === rule.errors && ai.warnings > rule.warnings) ||
          (steps.length < 2 && ruleFixed.steps.length >= 2 && chainScore(ruleFixed.steps, rule) > chainScore(steps, ai));
        if (aiRiskier) {
          logger.info('AI chain pick replaced by rule-based pick', { ai: [ai.errors, ai.warnings], rule: [rule.errors, rule.warnings] });
          const why =
            ai.errors > rule.errors
              ? `${ai.errors} step(s) that would fail`
              : ai.warnings > rule.warnings
                ? `${ai.warnings} step(s) that may fail (e.g. need authentication)`
                : 'only a single call with nothing to chain';
          pickReason = `The AI's pick had ${why}, so the safer rule-based pick was used: ${rulePick.reason}`;
          pickSource = 'heuristic';
          plan = rulePlan;
          steps = ruleFixed.steps;
          applied = ruleFixed.applied;
          analysis = ruleFixed.analysis;
        }
      }
    }
  } else {
    analysis = analyzeChain(spec, steps, env);
  }

  logger.info('Chain planned', { specId, mode, autoPicked, steps: steps.length, errors: analysis.errors });
  return res.json({
    steps,
    source: plan.source,
    warnings: plan.warnings,
    autoPicked,
    pickedOperationIds: autoPicked ? Array.from(new Set(steps.map((s) => s.operationId))) : undefined,
    pickReason,
    pickSource,
    applied,
    analysis,
  });
});

/** POST /api/chain/analyze  { specId, envName?, steps } → why steps will/may fail */
router.post('/analyze', async (req: Request, res: Response) => {
  const { specId, envName, steps } = req.body || {};
  if (!specId || !validSteps(steps)) return res.status(400).json({ error: 'specId and a steps array are required' });
  const { spec, env } = await loadSpecAndEnv(specId, envName);
  if (!spec) return res.status(404).json({ error: 'Spec not found' });
  return res.json(analyzeChain(spec, steps, env));
});

/**
 * POST /api/chain/fix  { specId, envName?, steps, fix? }
 * With `fix`: applies that single fix. Without: applies every fix it can.
 */
router.post('/fix', async (req: Request, res: Response) => {
  const { specId, envName, steps, fix } = req.body || {};
  if (!specId || !validSteps(steps)) return res.status(400).json({ error: 'specId and a steps array are required' });
  const { spec, env } = await loadSpecAndEnv(specId, envName);
  if (!spec) return res.status(404).json({ error: 'Spec not found' });

  if (fix) {
    const next = applyFix(spec, steps, fix as ChainFix);
    if (!next) return res.status(409).json({ error: 'That fix no longer applies – the chain has changed' });
    return res.json({ steps: next, applied: [fix.kind], analysis: analyzeChain(spec, next, env) });
  }
  return res.json(autoFixChain(spec, steps, env));
});

/**
 * POST /api/chain/check-selection  { specId, envName?, operationIds }
 * Quick feedback while ticking endpoints: what's missing for them to work.
 */
router.post('/check-selection', async (req: Request, res: Response) => {
  const { specId, envName, operationIds } = req.body || {};
  if (!specId || !Array.isArray(operationIds)) return res.status(400).json({ error: 'specId and operationIds are required' });
  const { spec, env } = await loadSpecAndEnv(specId, envName);
  if (!spec) return res.status(404).json({ error: 'Spec not found' });
  if (operationIds.length === 0) return res.json({ ready: true, errors: 0, warnings: 0, issues: [] });
  const plan = planChainHeuristic(spec, operationIds.map(String).slice(0, 50));
  return res.json(analyzeChain(spec, plan.steps, env));
});

/**
 * POST /api/chain/run
 * Body: { specId, envName, steps: ChainStep[], stopOnFailure?: boolean, timeoutMs?: number, variables?: {} }
 */
router.post('/run', async (req: Request, res: Response) => {
  const { specId, envName, steps, stopOnFailure, timeoutMs, variables } = req.body || {};
  if (!specId || !envName || !Array.isArray(steps) || steps.length === 0) {
    return res.status(400).json({ error: 'specId, envName and a non-empty steps array are required' });
  }
  if (!validSteps(steps)) return res.status(400).json({ error: 'Each step needs an operationId (max 100 steps)' });

  const { spec, env } = await loadSpecAndEnv(specId, envName);
  if (!spec) return res.status(404).json({ error: 'Spec not found' });
  if (!env) return res.status(404).json({ error: `Environment "${envName}" not found for this spec` });

  const normalizedSteps: ChainStep[] = steps.map((s: any, i: number) => ({
    ...s,
    id: typeof s.id === 'string' && s.id ? s.id : `step_${i + 1}`,
  }));

  const result = await runChain(spec, env, normalizedSteps, {
    stopOnFailure: stopOnFailure !== false,
    timeoutMs: typeof timeoutMs === 'number' && timeoutMs > 0 ? Math.min(timeoutMs, 600000) : undefined,
    variables: variables && typeof variables === 'object' ? variables : undefined,
  });

  logger.info('Chain run completed', { specId, envName, passed: result.passed, failed: result.failed, errors: result.errors });
  return res.json(result);
});

export default router;
