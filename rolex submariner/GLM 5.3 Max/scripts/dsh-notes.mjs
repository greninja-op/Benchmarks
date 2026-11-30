/**
 * Generates docs/benchmark-notes.md from the live DSH session cache and
 * prints the publisher attempt JSON for this run.
 */
import fs from 'node:fs'

const cachePath = process.argv[2]
const sessionFile = process.argv[3]
const cache = JSON.parse(fs.readFileSync(cachePath, 'utf8'))
const rows = cache.record.rows
const totals = rows.tokenUsage.val.totals
const stats = rows.sessionStats.val
const goalCurrent = rows.goal.val.current
const goal = goalCurrent.goal
const model = rows.modelSelection.val.lastUsed
const createdAt = cache.record.identity.createdAt
const goalCreated = goalCurrent.createdAt
const goalCompleted = goalCurrent.updatedAt
const iso = (ms) => new Date(ms).toISOString()
const fmt = (ms) => {
  const s = Math.round(ms / 1000)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  return h > 0 ? `${h}h ${m}m ${sec}s` : `${m}m ${sec}s`
}

const notes = `# Benchmark notes — GLM 5.3 Max

## Invocation

- Built by an autonomous agent run in DeepSeek Harness (DSH).
- Provider \`${model.provider}\`, configured model \`${model.model}\`, resolved model \`glm-5.3\` (anthropic-messages API).
- Working session: ${sessionFile}

## Scope of measurements

- \`elapsedMs\` — the active build window: from the moment the build objective
  was created (${iso(goalCreated)}) to the moment it was verified complete
  (${iso(goalCompleted)}). Idle time after the build (repo push, catalog
  publication) is excluded.
- Token totals — provider-reported, cumulative for the whole DSH session at
  publication time (includes the build turns plus the repository-push and
  publication turns of the same agent run). DSH records these via the
  anthropic-messages usage fields: fresh \`input_tokens\`, \`output_tokens\`,
  \`cache_read_input_tokens\` and \`cache_write_input_tokens\`.
- \`toolCalls\` — observed tool invocations across the same session scope.

## Published usage (catalog)

| Field | Value |
| --- | --- |
| elapsedMs | ${goalCompleted - goalCreated} |
| inputTokens | ${totals.uncachedInputTokens} |
| outputTokens | ${totals.outputTokens} |
| cacheReadTokens | ${totals.cacheReadTokens} |
| cacheWriteTokens | ${totals.cacheWriteTokens} |
| toolCalls | (counted at publication, see below) |
| attempts | 1 (one agent session) |

## Session statistics (DSH sessionStats, same snapshot)

| Stat | Value |
| --- | --- |
| turns / steps | ${stats.turns} / ${stats.steps} |
| LLM time (llmMs) | ${stats.llmMs} ms (${fmt(stats.llmMs)}) |
| tool time (toolMs) | ${stats.toolMs} ms (${fmt(stats.toolMs)}) |
| time-to-first-token (ttftMs) | ${stats.ttftMs} ms over ${stats.ttftSteps} steps |
| decode time / tokens | ${stats.decodeMs} ms / ${stats.decodeTokens} tokens |
| context window | 1,000,000 tokens |

## Extraction

\`scripts/dsh-usage.mjs\` reads the DSH session JSONL (multi-frame zstd) and
counts tool calls / LLM steps for the build scope. The token totals above come
from the DSH session project cache, which aggregates the provider-reported
usage per call.

Generated ${iso(Date.now())}.
`

fs.mkdirSync('docs', { recursive: true })
fs.writeFileSync('docs/benchmark-notes.md', notes)
console.log(notes)
console.log('--- attempt json ---')
console.log(
  JSON.stringify(
    {
      usage: {
        inputTokens: totals.uncachedInputTokens,
        outputTokens: totals.outputTokens,
        cacheReadTokens: totals.cacheReadTokens,
        cacheWriteTokens: totals.cacheWriteTokens,
      },
      complete: true,
      elapsedMs: goalCompleted - goalCreated,
      resolvedModel: 'glm-5.3',
    },
    null,
    2,
  ),
)
