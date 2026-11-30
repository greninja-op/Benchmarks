/** Dump the full source/replayState of the first assistant/message event. */
import fs from 'node:fs'
import zlib from 'node:zlib'

const file = process.argv[2]
const buf = fs.readFileSync(file)
const MAGIC = Buffer.from([0x28, 0xb5, 0x2f, 0xfd])
const offs = []
let p = 0
while (true) {
  const i = buf.indexOf(MAGIC, p)
  if (i < 0) break
  offs.push(i)
  p = i + 1
}
const parts = []
for (let i = 0; i < offs.length; i++) {
  const s = offs[i]
  const e = i + 1 < offs.length ? offs[i + 1] : buf.length
  try {
    parts.push(zlib.zstdDecompressSync(buf.subarray(s, e)))
  } catch {}
}
const lines = Buffer.concat(parts)
  .toString('utf8')
  .split('\n')
  .filter((l) => l.trim())
console.error('total lines:', lines.length)

const amIdx = lines.findIndex((l) => l.includes('"assistant/message"'))
console.error('first assistant/message at line', amIdx)
const ev = JSON.parse(lines[amIdx])

const strip = (o) => {
  if (o && typeof o === 'object') {
    if (Array.isArray(o)) {
      o.forEach(strip)
    } else {
      for (const k of Object.keys(o)) {
        const v = o[k]
        if (k === 'text' && typeof v === 'string' && v.length > 80) {
          o[k] = `<${v.length} chars>`
        } else if (v && typeof v === 'object') {
          strip(v)
        }
      }
    }
  }
  return o
}

const src = ev.data?.message?.source ?? ev

// also dump the first step/end and turn/end events with full detail
const kinds = ['"step/end"', '"turn/end"']
for (const k of kinds) {
  const i = lines.findIndex((l) => l.includes(k))
  if (i >= 0) {
    console.error(`\n===== first ${k} at line ${i} =====`)
    console.error(JSON.stringify(strip(JSON.parse(JSON.stringify(JSON.parse(lines[i])))), null, 1).slice(0, 2500))
  }
}
console.log(JSON.stringify(strip(JSON.parse(JSON.stringify(src))), null, 1).slice(0, 4000))
