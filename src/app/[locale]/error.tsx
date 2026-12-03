"use client"

import { Link } from "@/components/link"
import { Logo } from "@/components/logo"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/i18n/client"

/**
 * When a page fails to render: what happened, that the data is safe, what to do.
 * Calm and plain — no illustration and no companion on errors.
 */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useI18n()
  return (
    <main id="main" className="flex flex-1 flex-col items-center justify-center gap-6 px-4 text-center">
      <Logo />
      <div className="grid max-w-sm gap-1">
        <h1 className="text-2xl font-semibold">{t.errorPage.title}</h1>
        <p className="text-sm text-muted-foreground">{t.errorPage.text}</p>
      </div>
      <div className="flex gap-2">
        <Button onClick={reset}>{t.errorPage.retry}</Button>
        <Button variant="outline" render={<Link href="/" />}>
          {t.notFound.backHome}
        </Button>
      </div>
    </main>
  )
}
