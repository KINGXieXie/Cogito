// Deliberate allowlist: legacy probe/test scripts may send real QQ messages or call paid APIs.
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const scripts = [
  'test-summary-report.mjs', 'test-summary-format.mjs', 'test-summary-quality.mjs',
  'test-summary-content.mjs', 'test-summary-names.mjs', 'test-summary-schedule.mjs', 'test-summary-jobs.mjs', 'test-summary-failure.mjs',
  'test-online-status.mjs', 'test-auto-plus-one.mjs', 'test-image-cache.mjs', 'test-admin-groups.mjs', 'test-message-freshness.mjs', 'test-model-request.mjs',
  'test-forward-records.mjs', 'test-message-context.mjs',
  'test-persona-files.mjs',
  'test-summary-references.mjs',
  'test-summary-reference-selection.mjs',
  'test-summary-capture.mjs',
  'test-vision-knowledge.mjs',
  'test-reply-metadata.mjs',
  'test-reply-analysis.mjs',
  'test-reply-direct.mjs',
  'test-quiet-gate.mjs',
  'test-maintenance.mjs',
  'test-sticker-learn.mjs',
  'test-content-boundary.mjs',
  'test-sticker-safety.mjs',
  'test-sticker-tags.mjs',
  'test-blocked-bots.mjs',
  'test-recall.mjs',
  'test-poke-actions.mjs',
  'test-reply-shape.mjs',
  'test-chat-appendix.mjs',
  'test-speech-habits.mjs',
  'test-napcat-login.mjs',
  'test-summary-alerts.mjs',
  'test-summary-receipt.mjs',
  'test-context-select.mjs',
  'test-context-recall.mjs',
  'test-stickers.mjs',
  'test-sticker-topics.mjs',
  'test-sticker-scheduler.mjs',
  'test-risk-guard.mjs',
  'test-name-guard.mjs',
  'test-defense.mjs',
  'test-defense-words.mjs',
  'test-prompt-debug.mjs',
  'test-memory-inject.mjs',
  'test-book-topics.mjs',
  'test-typing-pace.mjs',
  'test-book-join.mjs',
  'test-mentions.mjs',
  'test-dopey-joke.mjs',
  'test-focus-note.mjs',
  'test-self-check.mjs',
  'test-thread-summary.mjs',
  'test-tone-tiers.mjs',
  'test-persona-memory.mjs',
  'test-long-memory-budget.mjs',
  'test-private-profiles.mjs',
  'test-admin-commands.mjs',
  'test-memory-session.mjs',
  'test-fork-integration.mjs',
  'test-custom-schedule.mjs',
  'test-launcher-safety.mjs',
  'test-command-center.mjs',
]
for (const file of scripts) {
  const result = spawnSync(process.execPath, [path.join(root, 'scripts', file)], { cwd: root, stdio: 'inherit', windowsHide: true })
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status ?? 1)
}
console.log(`Offline regression suite passed: ${scripts.length} scripts. No QQ messages or paid model calls.`)
