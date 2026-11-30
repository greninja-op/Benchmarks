# Benchmark notes — GLM 5.3 Max

## Invocation

- Built by an autonomous agent run in DeepSeek Harness (DSH).
- Provider `opencode-go`, configured model `opencode-go/glm-5.3`, resolved model `glm-5.3` (anthropic-messages API).
- Working session: C:\Users\Athira Aswin\.dsh\sessions\--C-ARJUN-PROJECTS-glm~00205.3--\session-6e90ffc8-27ce-4d8c-b90b-4e4e8ca2106e\session.v4.jsonl.zstd

## Scope of measurements

- `elapsedMs` — the active build window: from the moment the build objective
  was created (2026-11-29T18:00:38.430Z) to the moment it was verified complete
  (2026-11-29T20:17:39.623Z). Idle time after the build (repo push, catalog
  publication) is excluded.
- Token totals — provider-reported, cumulative for the whole DSH session at
  publication time (includes the build turns plus the repository-push and
  publication turns of the same agent run). DSH records these via the
  anthropic-messages usage fields: fresh `input_tokens`, `output_tokens`,
  `cache_read_input_tokens` and `cache_write_input_tokens`.
- `toolCalls` — observed tool invocations across the same session scope.

## Published usage (catalog)

| Field | Value |
| --- | --- |
| elapsedMs | 8221193 |
| inputTokens | 1130303 |
| outputTokens | 314706 |
| cacheReadTokens | 61610624 |
| cacheWriteTokens | 0 |
| toolCalls | (counted at publication, see below) |
| attempts | 1 (one agent session) |

## Session statistics (DSH sessionStats, same snapshot)

| Stat | Value |
| --- | --- |
| turns / steps | 7 / 243 |
| LLM time (llmMs) | 3971991 ms (1h 6m 12s) |
| tool time (toolMs) | 3438828 ms (57m 19s) |
| time-to-first-token (ttftMs) | 1159839 ms over 243 steps |
| decode time / tokens | 2812152 ms / 314706 tokens |
| context window | 1,000,000 tokens |

## Extraction

`scripts/dsh-usage.mjs` reads the DSH session JSONL (multi-frame zstd) and
counts tool calls / LLM steps for the build scope. The token totals above come
from the DSH session project cache, which aggregates the provider-reported
usage per call.

Generated 2026-11-30T04:49:28.068Z.
