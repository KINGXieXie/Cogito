/**
 * 控制台维护：自检 / 备份 / 更新检查。
 * 离线运行：node scripts/test-maintenance.mjs
 */
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createBackup } from '../src/backup.js'
import { createSelfCheck } from '../src/selfcheck.js'
import { createUpdateChecker, compareVersions } from '../src/updateCheck.js'

const dir = mkdtempSync(path.join(tmpdir(), 'cogito-maint-'))
const config = { dataDir: dir, deepseekApiKey: 'sk-test', activePersona: 'main' }
const logger = { info() {}, warn() {}, debug() {}, error() {} }

try {
  mkdirSync(path.join(dir, 'stickers'), { recursive: true })
  writeFileSync(path.join(dir, 'memory.json'), '{}')
  writeFileSync(path.join(dir, 'chat-settings.json'), '{}')
  writeFileSync(path.join(dir, 'stickers', 'a.jpg'), 'x')

  // 备份：生成一份、列出、最近时间
  const backup = createBackup({ config, logger })
  const run = backup.run({ keep: 2 })
  assert.ok(run.name && /^\d{8}-\d{6}/.test(run.name), '备份名应为时间戳')
  const list = backup.list()
  assert.equal(list.length, 1)
  assert.ok(backup.lastBackupAt() > 0)

  // 自检：Key、OneBot、数据目录、备份都应通过
  const check = createSelfCheck({ config, onebot: { status: () => ({ connected: true, online: true }) }, backup, logger })
  const result = check()
  assert.equal(result.failed, 0, JSON.stringify(result.items))
  assert.ok(result.items.some((i) => i.id === 'backup' && i.ok))

  // 更新检查：假 GitHub 返回 v2.0.0
  const fetcher = async () => ({ ok: true, json: async () => [{ name: 'v2.0.0' }, { name: 'v1.0.0' }] })
  const checker = createUpdateChecker({ currentVersion: '1.0.0', fetchImpl: fetcher, now: () => Date.now() })
  const upd = await checker.check({ force: true })
  assert.equal(upd.status, 'available')
  assert.equal(upd.latestVersion, '2.0.0')
  assert.equal(compareVersions('1.2.3', '1.2.4'), -1)
  assert.equal(compareVersions('2.0.0', '2.0.0'), 0)

  console.log('test-maintenance passed')
} finally {
  rmSync(dir, { recursive: true, force: true })
}
