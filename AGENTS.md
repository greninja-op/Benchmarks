# Benchmark source repository

Keep submissions directly under their category folder. Benchmark Studio consumes the root `benchmark.json`. Preserve its other entries, brief metadata, and unknown fields. The preview deployment is maintained separately by `.benchmark/previews`.

## Benchmark builds and publishing

When the build request contains `Benchmark: <key>`, keep that exact line in the prompt file passed to the publisher. Use a separate submission directory for each build, with a local Git checkout if the agent requires one. From the Benchmarks checkout, start the run before the agent builds so its usage and timing can be collected. Keep the printed run ID and use it for "publish this benchmark." If the caller is already running a model in an IDE or chat platform, record the real provider configuration with `start` or import its supported session export. Leave usage unreported if that platform cannot expose it.

One-time setup on Windows, macOS, or Linux with Git and Node.js 22 or later:

```text
git clone https://github.com/greninja-op/Benchmarks.git
cd Benchmarks
npm ci --prefix .benchmark/publisher
npm exec --prefix .benchmark/publisher -- playwright install chromium
```

Sign in separately to Git with your normal credential helper and to the provider CLI. Use an existing system Chromium with `--browser` or `BENCHMARK_BROWSER` if needed. The commands below work in PowerShell and other shells. Replace the quoted paths, model identifiers, and run ID with the real values.

```text
node .benchmark/publisher/publish.mjs run --source "../watch-build" --prompt "../watch-prompt.md" --provider codex --model YOUR_CODEX_MODEL --effort high --mobile
node .benchmark/publisher/publish.mjs publish --run-id YOUR_RUN_ID --dry-run
node .benchmark/publisher/publish.mjs publish --run-id YOUR_RUN_ID
```

For Gemini, use `--provider gemini --model YOUR_GEMINI_MODEL_OR_ALIAS`. Set the intended thinking configuration using Gemini CLI's documented model aliases or overrides before starting. The publisher records the declared Gemini effort and uses the configured model or alias. Codex applies the requested reasoning effort through its CLI configuration flag. A failed provider invocation is recorded as an attempt and exits nonzero. Review the project before publishing.

A publish request can omit `--run-id` when invoked from the submission directory with exactly one tracked run. From the Benchmarks checkout, `publish --source "../watch-build"` does the same lookup. Supply the saved ID when there is more than one run. Repeating `publish --run-id ...` retains the destination and does not call the agent again. If you deliberately rerun the agent within the same benchmark run, repeat the original `run` arguments with `--run-id YOUR_RUN_ID --retry`. Create a fresh run ID for a distinct build, even when it uses the same model.

For an independently run agent with no usage export, use this before the build, or when registering an already completed build:

```text
node .benchmark/publisher/publish.mjs start --source "../watch-build" --key rolex-submariner --provider manual --model YOUR_MODEL --effort high
```

For a previous run with an export:

```text
node .benchmark/publisher/publish.mjs import --source "../watch-build" --key rolex-submariner --provider gemini --model YOUR_GEMINI_MODEL_OR_ALIAS --effort high --export "../private-session.jsonl"
```

Supported exports are Codex CLI `exec --json` events and Gemini CLI headless `--output-format stream-json` or `json`. Use one run per export. For cumulative or resumed exports, provide only the current run's events, plus `--cumulative --baseline "../before-run.json"`. The baseline contains normalized token keys measured before the run in the same session. A missing counter stays unreported. The publisher rejects decreasing counters and exports that identify multiple sessions. Importing the same export on a retry with the same run ID does not add another attempt. Keep transcripts and prompt files outside the submission directory. Run state lives under local Git administration files and records sanitized measurements. Keep credentials, logs, and private tool output out of submission files.

### Destination and screenshots

- `rolex-submariner` maps to `rolex submariner` and `airpods-max` maps to `airpods max`. A new key uses a root folder with that key. If there is no explicit key or multiple keys disagree, the publisher prints a proposed path and does not register the run. Keep confirmed destination paths stable across retries.
- The default destination is the Benchmarks checkout's `origin` on `main`. Pass `--remote` and `--branch` during setup to use an existing alternate branch or remote. Named remotes, HTTPS/SSH URLs, and local Git remotes are supported. Use `--existing "rolex submariner/Existing submission"` to adopt a legacy entry deliberately. That folder must already exist in the destination branch. A different run cannot claim it afterward.
- The publisher detects an npm, pnpm, or Yarn build and serves its generated static output from a disposable copy. It also accepts a static `index.html`. Use `--static-dir dist` to capture an intentionally prebuilt output or specify a custom static directory. Review the source and run build scripts only for projects you intend to execute.
- Set `--page /intro`, `--ready-selector "#hero"`, or `--loading-selector "#splash"` during setup for pages with custom readiness conditions. The default capture is 1440×900 at `screenshots/hero.webp`. Add `--mobile` to try a 390×844 capture. Use a readiness selector on canvas-heavy sites so capture waits for the scene instead of relying on the page's generic visible-content check.
- If a screenshot fails, the publisher reuses a decodable prior hero and marks its revision as preserved. A new submission without a usable capture stops before a remote commit. If the build itself fails, the publisher stops before replacing anything. Check the resulting image visually when content verification requires knowing which animation frame is correct.
- Publish pushes a normal fast-forward commit containing the submission, evidence, and catalog together. If branch protection requires review, use `publish --run-id YOUR_RUN_ID --no-push`. Push the printed local branch with `git push origin YOUR_PRINTED_REF` and open a PR to the target branch. If the target advanced before the push, rerun the publisher with the same run ID to rebuild the commit on the latest target.

### Metadata contract

Every published entry uses repository-relative POSIX paths for `path`, `screenshot` and evidence image paths. `key` groups the category and `modelKey` identifies the model in Studio. `runId` identifies one run. `preview` is optional and can be set using `--preview` with an existing public HTTPS URL. The publisher validates the image against the built page and records `sourceRevision` as a SHA-256 digest of the source files. `evidence.hero.revision` identifies the captured source digest, or the earlier Git revision when retaining legacy evidence. `evidence.hero.preserved` indicates a fallback capture from a prior publication.

Normalized `usage` fields are optional:

| Field | Unit and meaning |
| --- | --- |
| `inputTokens`, `outputTokens` | Provider-reported tokens. Preserve the provider's semantics. |
| `cacheReadTokens`, `cacheWriteTokens` | Provider-reported cached or newly cached input tokens. These can overlap input totals. |
| `reasoningTokens` | Provider-reported reasoning tokens. These can overlap output totals. |
| `elapsedMs` | Wrapper wall time (or scoped provider-reported duration on import) in milliseconds. |
| `attempts`, `toolCalls` | Observed invocations and tool calls. |
| `cost` | Provider-reported `{ amount, currency }`. Amount uses the stated ISO currency. |

Zero means the scoped observation measured zero. Absent data stays absent, including totals whose constituent attempts have incomplete telemetry. `configuredModel` describes the invocation, and `resolvedModel` or `resolvedModels` appears when the provider reports runtime model identities. Adapter interfaces in `.benchmark/publisher/telemetry.mjs` define session identity, event acceptance, and summary. Provider references include [Codex events](https://github.com/openai/codex/blob/main/sdk/typescript/src/events.ts), [Gemini headless](https://geminicli.com/docs/cli/headless/), and [Gemini generation settings](https://geminicli.com/docs/cli/generation-settings/).

Run the fixture suite with `npm test --prefix .benchmark/publisher`. It uses a temporary local Git remote and the installed Chromium.
