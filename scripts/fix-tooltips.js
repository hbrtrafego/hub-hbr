const fs   = require('fs')
const path = require('path')

const ROOT = path.join(__dirname, '..')

// Files with Recharts Tooltip that need dark style
const targets = [
  'components/abas/VerticalView.tsx',
  'components/abas/VisaoGeral.tsx',
  'components/DashboardGenerico.tsx',
  'components/DashboardPerformance.tsx',
]

const IMPORT_LINE = `import { RECHARTS_TOOLTIP } from '@/components/ui/DarkTooltip'`

for (const rel of targets) {
  const filePath = path.join(ROOT, rel)
  let content = fs.readFileSync(filePath, 'utf8')

  // Add import after first 'use client' or first recharts import if not already there
  if (!content.includes('DarkTooltip')) {
    content = content.replace(
      /^(import { [^\n]+ from 'recharts')/m,
      `${IMPORT_LINE}\n$1`
    )
  }

  // Replace bare <Tooltip with <Tooltip {...RECHARTS_TOOLTIP}
  // Only where it doesn't already have {...RECHARTS_TOOLTIP}
  content = content.replace(
    /<Tooltip(?!\s*\{\.\.\.RECHARTS_TOOLTIP\})(\s+(?:formatter|labelFormatter)[^/]*\/>)/g,
    '<Tooltip {...RECHARTS_TOOLTIP}$1'
  )
  content = content.replace(
    /<Tooltip(?!\s*\{\.\.\.RECHARTS_TOOLTIP\})(\s+formatter=[^/]*\/>)/g,
    '<Tooltip {...RECHARTS_TOOLTIP}$1'
  )

  // Simple bare <Tooltip /> → <Tooltip {...RECHARTS_TOOLTIP} />
  content = content.replace(
    /<Tooltip(?!\s*\{\.\.\.RECHARTS_TOOLTIP\})\s*\/>/g,
    '<Tooltip {...RECHARTS_TOOLTIP} />'
  )

  // Replace existing manual contentStyle in DashboardPerformance
  content = content.replace(
    /<Tooltip contentStyle=\{[^}]+\}[^/]*labelStyle=\{[^}]+\}\s*\/>/g,
    '<Tooltip {...RECHARTS_TOOLTIP} />'
  )

  fs.writeFileSync(filePath, content, 'utf8')
  console.log('Updated:', rel)
}
console.log('Done.')
