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

// ── Semantic dark equivalents ─────────────────────────────────────────────────
const MAP = [
  // Error states
  ['bg-red-50 border border-red-200', 'bg-red-500/10 border border-red-500/20'],
  ['bg-red-50 border-red-200',        'bg-red-500/10 border-red-500/20'],
  ['text-red-700',  'text-red-400'],
  ['text-red-600',  'text-red-400'],
  ['hover:bg-red-50', 'hover:bg-red-500/10'],

  // Success states
  ['bg-green-50 border border-green-200', 'bg-green-500/10 border border-green-500/20'],
  ['bg-green-50 border-green-200',        'bg-green-500/10 border-green-500/20'],
  ['text-green-700', 'text-green-400'],
  ['text-green-600', 'text-green-400'],

  // Warning / amber
  ['bg-amber-50 border-b border-amber-100', 'bg-amber-500/10 border-b border-amber-500/20'],
  ['bg-amber-50',   'bg-amber-500/10'],
  ['text-amber-700','text-amber-400'],
  ['border-amber-100','border-amber-500/20'],
  ['bg-yellow-50 border-b border-yellow-100', 'bg-yellow-500/10 border-b border-yellow-500/20'],
  ['bg-yellow-50',  'bg-yellow-500/10'],
  ['text-yellow-700','text-yellow-400'],
  ['border-yellow-200','border-yellow-500/20'],

  // Purple
  ['bg-purple-50 border border-purple-100', 'bg-purple-500/10 border border-purple-500/20'],
  ['bg-purple-50',  'bg-purple-500/10'],
  ['border-purple-100','border-purple-500/20'],

  // Info / blue badges
  ['bg-blue-50 text-blue-700', 'bg-accent/10 text-accent'],
  ['bg-blue-50 text-blue-600', 'bg-accent/10 text-accent'],
  ['border-blue-200', 'border-accent/20'],

  // Green badges (Google, Ativo)
  ['bg-green-50 text-green-700', 'bg-green-500/10 text-green-400'],
  ['bg-green-50 text-green-600', 'bg-green-500/10 text-green-400'],

  // Comparativos best/worst
  ['text-emerald-700 bg-emerald-50', 'text-emerald-400 bg-emerald-500/10'],
  ['text-red-600 bg-red-50',         'text-red-400 bg-red-500/10'],
  ['bg-emerald-50',  'bg-emerald-500/10'],
  ['text-emerald-600','text-emerald-400'],

  // Configurações success box
  ['bg-green-50 border border-green-200', 'bg-green-500/10 border border-green-500/20'],
  ['text-green-800', 'text-green-400'],
  ['text-green-700', 'text-green-400'],

  // DashboardModal verify sheet status
  ['bg-red-50 border-red-200',    'bg-red-500/10 border-red-500/20'],
  ['bg-green-50 border-green-200','bg-green-500/10 border-green-500/20'],

  // Small tag badges
  ['bg-blue-50 text-blue-600',    'bg-accent/10 text-accent'],
  ['bg-green-50 text-green-600',  'bg-green-500/10 text-green-400'],
  ['bg-purple-50 text-purple-600','bg-purple-500/10 text-purple-400'],

  // Tarefas kanban drop target
  ['border-brand-300 bg-brand-50', 'border-accent/30 bg-accent/5'],
]

let changed = 0
for (const filePath of files) {
  let content = fs.readFileSync(filePath, 'utf8')
  const original = content
  for (const [from, to] of MAP) {
    content = content.split(from).join(to)
  }
  if (content !== original) {
    fs.writeFileSync(filePath, content, 'utf8')
    changed++
    console.log('  ' + filePath.replace(ROOT + path.sep, ''))
  }
}
console.log('\nDone. Files modified:', changed)
