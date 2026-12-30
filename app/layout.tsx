import type { Metadata, Viewport } from 'next'
import './globals.css'
import ServiceWorkerRegister from '@/components/ServiceWorkerRegister'
import { AppProvider } from '@/components/AppProvider'

export const metadata: Metadata = {
  title: { default: 'Jarvis — Personal AI Assistant', template: '%s · Jarvis' },
  description:
    'Jarvis is a free-to-run personal AI assistant that talks, thinks and gets work done. Voice + text chat, AI agents, workflows, 150+ app connections and full PWA install.',
  applicationName: 'Jarvis',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'Jarvis' },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '32x32' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180' }],
  },
  formatDetection: { telephone: false },
}

export const viewport: Viewport = {
  themeColor: '#ff2d78',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-[100dvh] font-sans antialiased">
        <AppProvider>
          {children}
          <ServiceWorkerRegister />
        </AppProvider>
      </body>
    </html>
  )
}
