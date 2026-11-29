export const tokenFields = ['inputTokens', 'outputTokens', 'cacheReadTokens', 'cacheWriteTokens', 'reasoningTokens'];
export const isCount = value => Number.isSafeInteger(value) && value >= 0;
const counts = fields => Object.fromEntries(Object.entries(fields).filter(([, value]) => isCount(value)));
const modelName = value => typeof value === 'string' && /^[\w][\w .:/+@()-]{0,95}$/.test(value) && !/^(sk-|AIza)/.test(value)
  ? value : undefined;
const reportedCost = value => value && typeof value === 'object' && Number.isFinite(value.amount) &&
  value.amount >= 0 && /^[A-Z]{3}$/.test(value.currency) ? { amount: value.amount, currency: value.currency } : undefined;
const codexTokens = value => counts({
  inputTokens: value?.input_tokens,
  outputTokens: value?.output_tokens,
  cacheReadTokens: value?.cached_input_tokens,
  cacheWriteTokens: value?.cache_write_input_tokens,
  reasoningTokens: value?.reasoning_output_tokens
});
const geminiTokens = value => counts({
  inputTokens: value?.input_tokens ?? value?.prompt,
  outputTokens: value?.output_tokens ?? value?.candidates,
  cacheReadTokens: value?.cached ?? value?.cachedContentTokenCount,
  cacheWriteTokens: value?.cache_write_input_tokens,
  reasoningTokens: value?.thinking_tokens ?? value?.thoughts
});
const codexTools = new Set(['command_execution', 'file_change', 'mcp_tool_call', 'dynamic_tool_call', 'web_search', 'collab_tool_call']);
function totals(rows) {
  return Object.fromEntries(tokenFields.filter(key => rows.length && rows.every(row => key in row))
    .map(key => [key, rows.reduce((sum, row) => sum + row[key], 0)]).filter(([, value]) => isCount(value)));
}
function counterDelta(previous, current) {
  const result = {};
  for (const key of tokenFields) {
    if (!(key in previous) || !(key in current)) continue;
    if (current[key] < previous[key]) throw Error('A cumulative token counter decreased. Split the export at its reset.');
    result[key] = current[key] - previous[key];
  }
  return result;
}

const adapters = {
  codex: {
    session: event => event.type === 'thread.started' ? event.thread_id : undefined,
    accept(event, state) {
      if (event.type === 'turn.started') state.turns++;
      if (event.type === 'turn.completed') {
        state.rows.push(codexTokens(event.usage));
        const model = modelName(event.resolved_model ?? event.model);
        if (model) state.models.add(model);
        state.cost = reportedCost(event.cost);
      }
      if (event.type === 'turn.failed') state.failedTurns++;
      if (['item.started', 'item.completed'].includes(event.type) && codexTools.has(event.item?.type) && event.item.id) {
        state.tools.add(event.item.id);
      }
    },
    summarize(state, { cumulative, baseline }) {
      const usage = cumulative
        ? counterDelta(baseline, state.rows.at(-1) ?? {})
        : totals(state.rows);
      // A failed or incomplete turn can have spent unreported tokens. Explicit
      // cumulative snapshots are publishable only through the last completed turn.
      const complete = state.rows.length > 0 && !state.failedTurns && state.rows.length >= state.turns;
      return { usage: complete ? usage : {}, complete, toolCalls: complete || state.tools.size ? state.tools.size : undefined,
        cost: complete && state.rows.length === 1 ? state.cost : undefined };
    }
  },
  gemini: {
    session: event => event.type === 'init' ? event.session_id : undefined,
    accept(event, state) {
      if (event.type === 'tool_use' && event.tool_id) state.tools.add(event.tool_id);
      if (event.type === 'result' || (!event.type && event.stats)) {
        state.result = event.stats ?? {};
        state.complete = event.status !== 'error' && !event.error;
        state.cost = reportedCost(event.cost ?? event.stats?.cost);
        state.models = new Set(Object.keys(state.result.models ?? {}).map(modelName).filter(Boolean));
      }
    },
    summarize(state, { cumulative, baseline }) {
      const stats = state.result ?? {};
      const models = Object.values(stats.models ?? {});
      const final = Array.isArray(models) && models.length ? totals(models.map(model => geminiTokens(model.tokens ?? model))) : {};
      const usage = { ...final, ...geminiTokens(stats) };
      return {
        usage: state.complete ? (cumulative ? counterDelta(baseline, usage) : usage) : {},
        complete: !!state.complete,
        // A cumulative session summary's duration, requests and tool counts include
        // earlier runs. Only the scoped tool events (and wrapper wall time) apply.
        elapsedMs: cumulative ? undefined : stats.duration_ms,
        toolCalls: (cumulative ? undefined : stats.tool_calls ?? stats.tools?.totalCalls) ?? (state.tools.size || undefined),
        cost: state.complete && !cumulative ? state.cost : undefined
      };
    }
  },
  manual: {
    session: () => undefined,
    accept() {},
    summarize: () => ({ usage: {}, complete: false })
  }
};

export function collector(provider, { cumulative = false, baseline = {} } = {}) {
  const adapter = adapters[provider];
  if (!adapter) throw Error('Unsupported telemetry provider. Use codex, gemini, or manual.');
  const state = { rows: [], turns: 0, failedTurns: 0, models: new Set(), tools: new Set() };
  let session;
  return {
    accept(event) {
      if (!event || typeof event !== 'object') return;
      const id = adapter.session(event);
      if (id && session && id !== session) throw Error('The export contains multiple sessions. Import one run at a time.');
      if (id) session = id;
      adapter.accept(event, state);
    },
    summarize() {
      const { usage, complete, elapsedMs, toolCalls, cost } = adapter.summarize(state, { cumulative, baseline });
      return {
        session,
        usage,
        complete,
        ...counts({ elapsedMs, toolCalls }),
        ...(cost && { cost }),
        ...(state.models.size === 1 && { resolvedModel: [...state.models][0] }),
        ...(state.models.size > 1 && { resolvedModels: [...state.models].sort() })
      };
    }
  };
}

export function summarizeExport(text, provider, options) {
  const data = collector(provider, options);
  let document;
  try { document = JSON.parse(text); } catch { /* JSONL */ }
  if (document) {
    for (const event of Array.isArray(document) ? document : [document]) data.accept(event);
  } else {
    for (const [index, line] of text.split(/\r?\n/).entries()) {
      if (!line.trim()) continue;
      let event;
      try { event = JSON.parse(line); } catch { throw Error('Invalid telemetry JSON on line ' + (index + 1)); }
      data.accept(event);
    }
  }
  return data.summarize();
}

export function aggregate(attempts) {
  if (!attempts.length) return {};
  const usage = totals(attempts.map(row => row.usage ?? {}));
  for (const key of ['elapsedMs', 'toolCalls']) {
    if (attempts.every(row => isCount(row[key]))) {
      const sum = attempts.reduce((total, row) => total + row[key], 0);
      if (isCount(sum)) usage[key] = sum;
    }
  }
  usage.attempts = attempts.length;
  const costs = attempts.map(row => row.cost);
  if (costs.every(cost => cost && cost.currency === costs[0].currency)) {
    usage.cost = { currency: costs[0].currency, amount: costs.reduce((total, cost) => total + cost.amount, 0) };
  }
  const models = [...new Set(attempts.flatMap(row => row.resolvedModels ?? (row.resolvedModel ? [row.resolvedModel] : [])))].sort();
  return {
    usage,
    ...(models.length === 1 && { resolvedModel: models[0] }),
    ...(models.length > 1 && { resolvedModels: models })
  };
}
