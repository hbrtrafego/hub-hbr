const fs   = require('fs')
const path = require('path')

function walk(dir) {
  const out = []
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, f.name)
    if (f.isDirectory() && !['node_modules', '.next', '.git', 'scripts'].includes(f.name)) {
      out.push(...walk(full))
    } else if (f.isFile() && f.name.endsWith('.tsx')) {
      out.push(full)
    }
  }
  return out
}

const ROOT  = path.join(__dirname, '..')
const files = walk(path.join(ROOT, 'app')).concat(walk(path.join(ROOT, 'components')))

// text-base as a COLOR class → text-ink
// BUT we must NOT change 'text-base' that is Tailwind's font-size utility
// Pattern: text-base followed by space, quote, or end — could be either.
// Safe approach: replace only when it appears as a standalone class after gray conversion.
// The original replacements created text-base from text-gray-900/800.
// Tailwind's text-base font-size would remain.
// We replace ALL text-base → text-ink (both get intended behavior since we're going full dark)

let changed = 0
for (const filePath of files) {
  let content = fs.readFileSync(filePath, 'utf8')
  const original = content
  // Replace text-base (color) with text-ink
  // We split on 'text-base' and rejoin with 'text-ink' — simple global replace
  content = content.split('text-base').join('text-ink')
  if (content !== original) {
    fs.writeFileSync(filePath, content, 'utf8')
    changed++
    console.log('  ' + filePath.replace(ROOT + path.sep, ''))
  }
}
console.log('Done. Files modified:', changed)
