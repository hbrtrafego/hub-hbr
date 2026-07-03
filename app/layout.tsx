import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'HUB Upscale',
  description: 'Plataforma interna de gestão de clientes',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="pt-BR">
      <body className="bg-gray-50 text-gray-900 antialiased">
        {children}
      </body>
    </html>
  )
}
