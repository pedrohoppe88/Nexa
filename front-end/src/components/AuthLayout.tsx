import { ReactNode } from 'react'
import Logo from './Logo'

type Props = {
  title: string
  subtitle: string
  children: ReactNode
}

export default function AuthLayout({ title, subtitle, children }: Props) {
  return (
    <div className="min-h-[100dvh] lg:grid lg:grid-cols-2">
      {/* Brand panel */}
      <div className="hidden lg:flex auth-bg relative overflow-hidden p-12 text-white">
        <div className="absolute -top-24 -left-24 h-72 w-72 rounded-full bg-brand-500/30 blur-3xl" />
        <div className="absolute bottom-0 right-0 h-96 w-96 rounded-full bg-brand-400/20 blur-3xl" />

        <div className="relative z-10 flex w-full flex-col">
          <Logo variant="light" />

          <div className="flex flex-1 items-center">
            <div className="max-w-md">
              <h1 className="text-4xl font-extrabold leading-tight">
                Transforme sua operação com a plataforma <span className="text-brand-300">Nexa</span>.
              </h1>
              <p className="mt-4 text-slate-200">
                A solução completa para empresas que querem escalar com dados, automação e inteligência.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Form panel */}
      <div className="flex min-h-[100dvh] items-start justify-center overflow-y-auto bg-slate-50 px-6 py-10 lg:items-center lg:py-12">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          <h2 className="text-2xl font-bold text-slate-900">{title}</h2>
          <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </div>
  )
}
