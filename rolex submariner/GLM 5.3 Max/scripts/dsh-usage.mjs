/**
 * Extract usage telemetry from a DSH session JSONL (multi-frame zstd).
 * Prints a JSON summary: build-scoped (turns 1..3) and whole-session totals.
 */
import fs from 'node:fs'
import zlib from 'node:zlib'

const file = process.argv[2]
const BUILD_END_SEQ = parseInt(process.argv[3] ?? '999999', 10)

const buf = fs.readFileSync(file)
const MAGIC = Buffer.from([0x28, 0xb5, 0x2f, 0xfd])
const offsets = []
let pos = 0
while (true) {
  const i = buf.indexOf(MAGIC, pos)
  if (i < 0) break
  offsets.push(i)
  pos = i + 1
}
const parts = []
for (let i = 0; i < offsets.length; i++) {
  const start = offsets[i]
  const end = i + 1 < offsets.length ? offsets[i + 1] : buf.length
  try {
    parts.push(zlib.zstdDecompressSync(buf.subarray(start, end)))
  } catch {}
}
const lines = Buffer.concat(parts)
  .toString('utf8')
  .split('\n')
  .filter((l) => l.trim())

const events = []
for (const l of lines) {
  try {
    events.push(JSON.parse(l))
  } catch {}
}

/** deep-find the first object with plausible token-usage keys */
function findUsage(obj, depth = 0, path = '') {
  if (!obj || typeof obj !== 'object' || depth > 6) return null
  const keys = Object.keys(obj)
  const hasTokens = keys.some((k) => /tokens?/i.test(k))
  const hasInputOutput =
    keys.some((k) => /input/i.test(k)) && keys.some((k) => /output|completion/i.test(k))
  if (hasTokens && hasInputOutput) return { path, usage: obj }
  for (const k of keys) {
    const found = findUsage(obj[k], depth + 1, path ? `${path}.${k}` : k)
    if (found) return found
  }
  return null
}

const summarize = (scopeFilter) => {
  const sums = {
    calls: 0,
    uncachedInputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    reasoningTokens: 0,
    hasReasoning: false,
    hasCacheWrite: false,
    toolCalls: 0,
    retries: 0,
    firstUsageSample: null,
    minTime: Infinity,
    maxTime: 0,
  }
  for (const e of events) {
    if (!scopeFilter(e)) continue
    if (e.type === 'assistant/message') {
      const found = findUsage(e.data?.message ?? e.data)
      if (found) {
        if (!sums.firstUsageSample) {
          sums.firstUsageSample = { path: found.path, usage: found.usage }
        }
        const u = found.usage
        for (const key of Object.keys(u)) {
          const v = typeof u[key] === 'number' ? u[key] : typeof u[key] === 'string' ? parseInt(u[key], 10) : NaN
          if (!Number.isFinite(v)) continue
          if (/^(input|prompt)_?tokens$/i.test(key) && !/cache/i.test(key)) sums.uncachedInputTokens += v
          else if (/cache.*(read|hit)/i.test(key)) sums.cacheReadTokens += v
          else if (/cache.*write|cache.*creation/i.test(key)) {
            sums.cacheWriteTokens += v
            sums.hasCacheWrite = true
          } else if (/reasoning/i.test(key)) {
            sums.reasoningTokens += v
            sums.hasReasoning = true
          } else if (/^(output|completion)_?tokens$/i.test(key)) sums.outputTokens += v
          else if (/^total_?tokens$/i.test(key)) {
            /* total — verify separately */
          }
        }
        sums.calls++
      }
    }
    if (e.type === 'tool/call') sums.toolCalls++
    if (e.type === 'llm/retry' || e.type === 'llm/retry-started') sums.retries++
    if (typeof e.time === 'number') {
      if (e.time < sums.minTime) sums.minTime = e.time
      if (e.time > sums.maxTime) sums.maxTime = e.time
    }
  }
  return sums
}

const build = summarize((e) => (e.seq ?? 0) < BUILD_END_SEQ)
const all = summarize(() => true)

// goal windows from goal/change events
const goals = events.filter((e) => e.type === 'goal/change')
const goalTimes = goals.map((g) => ({ time: g.time, phase: g.data?.goal?.phase ?? g.data?.phase }))

const out = {
  events: events.length,
  goalTimes,
  build: {
    calls: build.calls,
    uncachedInputTokens: build.uncachedInputTokens,
    outputTokens: build.outputTokens,
    cacheReadTokens: build.cacheReadTokens,
    cacheWriteTokens: build.hasCacheWrite ? build.cacheWriteTokens : null,
    reasoningTokens: build.hasReasoning ? build.reasoningTokens : null,
    toolCalls: build.toolCalls,
    retries: build.retries,
    wallMs: build.maxTime && build.minTime !== Infinity ? build.maxTime - build.minTime : null,
    firstTime: build.minTime === Infinity ? null : new Date(build.minTime).toISOString(),
    lastTime: new Date(build.maxTime).toISOString(),
    usagePath: build.firstUsageSample?.path ?? null,
    firstUsageSample: build.firstUsageSample?.usage ?? null,
  },
  session: {
    calls: all.calls,
    uncachedInputTokens: all.uncachedInputTokens,
    outputTokens: all.outputTokens,
    cacheReadTokens: all.cacheReadTokens,
    cacheWriteTokens: all.hasCacheWrite ? all.cacheWriteTokens : null,
    reasoningTokens: all.hasReasoning ? all.reasoningTokens : null,
    toolCalls: all.toolCalls,
    retries: all.retries,
    wallMs: all.maxTime && all.minTime !== Infinity ? all.maxTime - all.minTime : null,
  },
}
console.log(JSON.stringify(out, null, 2))
