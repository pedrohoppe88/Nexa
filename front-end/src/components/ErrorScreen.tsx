import { ReactNode } from 'react'
import CatErrorArt from './CatErrorArt'
import Logo from './Logo'

type Props = {
  /** Number shown big and faded behind the cat. Pass null to hide. */
  code?: number | string | null
  /** Main headline (brand blue, big). */
  title: string
  /** Secondary line in muted gray. */
  subtitle?: string
  /** Action buttons rendered below the subtitle. */
  actions?: ReactNode
  /** Extra slot below the actions (eg. status badge, tips). */
  footer?: ReactNode
}

export default function ErrorScreen({ code = null, title, subtitle, actions, footer }: Props) {
  const codeAttr = code != null ? String(code) : undefined

  return (
    <div
      data-testid="error-screen"
      data-error-code={codeAttr}
      className="error-bg flex min-h-full flex-col px-6 py-8"
    >
      <header className="mx-auto w-full max-w-5xl">
        <Logo />
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center pt-4">
        <CatErrorArt code={code ?? undefined} className="mb-6" />

        <h1
          data-testid="error-screen-title"
          className="text-center text-2xl font-extrabold tracking-tight text-brand-700 sm:text-3xl"
        >
          {title}
        </h1>
        {subtitle && (
          <p
            data-testid="error-screen-subtitle"
            className="mt-2 max-w-md text-center text-sm leading-relaxed text-slate-500 sm:text-base"
          >
            {subtitle}
          </p>
        )}

        {actions && (
          <div
            data-testid="error-screen-actions"
            className="mt-7 flex flex-wrap justify-center gap-3"
          >
            {actions}
          </div>
        )}
        {footer && (
          <div data-testid="error-screen-footer" className="mt-6 w-full max-w-md">
            {footer}
          </div>
        )}
      </main>
    </div>
  )
}
