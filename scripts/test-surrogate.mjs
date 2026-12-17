import assert from 'node:assert/strict'
const clean = (s) => s.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '')
const bad = 'abc' + String.fromCharCode(0xD83D) + 'def'
assert.equal(clean(bad), 'abcdef')
const ok = '好耶😀'
assert.equal(clean(ok), ok, '成对代理项（emoji）不能误删')
const json = JSON.parse(JSON.stringify({ c: bad }, (k, v) => typeof v === 'string' ? clean(v) : v))
assert.equal(json.c, 'abcdef')
console.log('test-surrogate passed')
