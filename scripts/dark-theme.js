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
console.log('Files to process:', files.length)

// Ordered: more specific first
const MAP = [
  // ── Hover surfaces ──────────────────────────────────────────────────────
  ['hover:bg-gray-50',  'hover:bg-elevated'],
  ['hover:bg-gray-100', 'hover:bg-elevated'],
  ['hover:bg-gray-200', 'hover:bg-elevated'],

  // ── Surfaces ─────────────────────────────────────────────────────────────
  ['bg-white',    'bg-card'],
  ['bg-gray-50',  'bg-canvas'],
  ['bg-gray-100', 'bg-elevated'],
  ['bg-gray-200', 'bg-elevated'],

  // ── Text ──────────────────────────────────────────────────────────────────
  ['text-gray-900', 'text-base'],
  ['text-gray-800', 'text-base'],
  ['text-gray-700', 'text-dim'],
  ['text-gray-600', 'text-dim'],
  ['text-gray-500', 'text-faint'],
  ['text-gray-400', 'text-faint'],
  ['text-gray-300', 'text-faint'],

  // ── Borders ───────────────────────────────────────────────────────────────
  ['border-gray-100', 'border-edge'],
  ['border-gray-200', 'border-edge'],
  ['border-gray-300', 'border-edge-strong'],
  ['divide-gray-100', 'divide-white/[.07]'],
  ['divide-gray-200', 'divide-white/[.07]'],

  // ── Focus rings ───────────────────────────────────────────────────────────
  ['focus:ring-brand-500', 'focus:ring-accent'],
  ['ring-brand-500',       'ring-accent'],

  // ── Placeholder ───────────────────────────────────────────────────────────
  ['placeholder-gray-500', 'placeholder-faint'],
  ['placeholder-gray-400', 'placeholder-faint'],
]

let changed = 0
for (const filePath of files) {
  let content = fs.readFileSync(filePath, 'utf8')
  const original = content
  for (const [from, to] of MAP) {
    // Simple global string replace (class names are word-boundary safe as-is)
    content = content.split(from).join(to)
  }
  if (content !== original) {
    fs.writeFileSync(filePath, content, 'utf8')
    changed++
    console.log('  ' + filePath.replace(ROOT + path.sep, ''))
  }
}
console.log('\nDone. Files modified:', changed)
