import Script from 'next/script'
import '@/app/globals.css'

export const metadata = {
  title: 'Nativo — Mini App',
  description: 'Find providers who speak your language',
}

export default function TelegramAppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <>
      <Script
        src="https://telegram.org/js/telegram-web-app.js"
        strategy="beforeInteractive"
      />
      {children}
    </>
  )
}
