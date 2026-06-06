import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  BrainCircuit,
  Check,
  CheckCircle2,
  Cloud,
  Layers,
  Megaphone,
  Plus,
  QrCode,
  Wallet,
  X,
} from 'lucide-react'
import Logo from '../components/Logo'

type Billing = 'monthly' | 'annual'

const MODULES = [
  {
    key: 'rastreabilidade',
    name: 'Rastreabilidade Digital',
    monthly: 130,
    icon: QrCode,
    color: 'from-violet-500 to-purple-700',
    badge: 'bg-violet-100 text-violet-700',
    border: 'border-violet-200',
    ring: 'ring-violet-500',
    desc: 'Rastreie lotes da lavoura ao consumidor com QR Code. Conformidade, transparência e confiança na cadeia produtiva.',
    features: ['QR Code por lote', 'Histórico de rastreio', 'Relatório de origem', 'Exportação certificada'],
  },
  {
    key: 'financeiro',
    name: 'Módulo Financeiro',
    monthly: 180,
    icon: Wallet,
    color: 'from-emerald-500 to-teal-700',
    badge: 'bg-emerald-100 text-emerald-700',
    border: 'border-emerald-200',
    ring: 'ring-emerald-500',
    desc: 'Controle financeiro completo para sua operação agrícola. Fluxo de caixa, contas a pagar e receber em um só lugar.',
    features: ['Contas a pagar e receber', 'Fluxo de caixa', 'Categorias personalizadas', 'Resumo financeiro'],
  },
  {
    key: 'marketing',
    name: 'Módulo Marketing',
    monthly: 145,
    icon: Megaphone,
    color: 'from-rose-500 to-pink-700',
    badge: 'bg-rose-100 text-rose-700',
    border: 'border-rose-200',
    ring: 'ring-rose-500',
    desc: 'Conecte-se com seus clientes de forma inteligente. Campanhas segmentadas e automação de comunicação.',
    features: ['Segmentação de clientes', 'Campanhas por WhatsApp', 'Histórico de interações', 'Métricas de engajamento'],
  },
  {
    key: 'clima_ia',
    name: 'Agro Clima IA',
    monthly: 256,
    icon: BrainCircuit,
    color: 'from-sky-500 to-blue-700',
    badge: 'bg-sky-100 text-sky-700',
    border: 'border-sky-200',
    ring: 'ring-sky-500',
    desc: 'Previsão meteorológica de 7 dias com recomendações agrícolas geradas por inteligência artificial.',
    features: ['Previsão 7 dias', 'Recomendações por lavoura', 'Alerta de chuva e vento', 'ETo para irrigação'],
  },
]

const BASE_FEATURES = [
  'Gestão de clientes',
  'Controle de estoque',
  'Gestão de produtos',
  'Histórico de compras',
  'Relatórios básicos',
  'Suporte via e-mail',
]

function fmt(value: number, billing: Billing): string {
  const n = billing === 'annual' ? value * 12 : value
  return n.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })
}

export default function Plans() {
  const navigate = useNavigate()
  const [billing, setBilling] = useState<Billing>('monthly')
  const [selected, setSelected] = useState<Set<string>>(new Set())

  const toggle = (key: string) =>
    setSelected(prev => {
      const next = new Set(prev)
      next.has(key) ? next.delete(key) : next.add(key)
      return next
    })

  const basePrice = billing === 'annual' ? 3120 : 260
  const modulesTotal = Array.from(selected).reduce((sum, key) => {
    const mod = MODULES.find(m => m.key === key)!
    return sum + (billing === 'annual' ? mod.monthly * 12 : mod.monthly)
  }, 0)
  const total = basePrice + modulesTotal
  const hasSelection = selected.size > 0

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Logo />
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-12 pb-40">
        {/* Hero */}
        <div className="mb-10 text-center">
          <h1 className="text-3xl font-bold text-slate-900">
            Escale no ritmo da sua lavoura
          </h1>
          <p className="mt-2 text-slate-500 text-base">
            Comece com o essencial e adicione módulos conforme sua operação crescer
          </p>

          {/* Billing toggle */}
          <div className="mt-6 inline-flex items-center gap-1 rounded-xl bg-slate-100 p-1">
            <button
              onClick={() => setBilling('monthly')}
              className={`rounded-lg px-5 py-2 text-sm font-semibold transition-all ${
                billing === 'monthly'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Mensal
            </button>
            <button
              onClick={() => setBilling('annual')}
              className={`rounded-lg px-5 py-2 text-sm font-semibold transition-all ${
                billing === 'annual'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Anual
            </button>
          </div>
        </div>

        {/* Plano Padrão */}
        <div className="mb-10 overflow-hidden rounded-2xl border-2 border-agro-500 bg-white shadow-soft">
          <div className="flex items-start gap-6 p-8">
            {/* Icon */}
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-agro-500 to-agro-700 text-white shadow-leaf">
              <Layers className="h-7 w-7" />
            </div>

            {/* Info */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl font-bold text-slate-900">Plano Padrão</h2>
                <span className="rounded-full bg-agro-100 px-3 py-0.5 text-xs font-semibold text-agro-700">
                  Plano base
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-500">
                Tudo que você precisa para começar a gerir sua operação agrícola.
              </p>

              <div className="mt-4 grid grid-cols-2 gap-x-8 gap-y-1.5 sm:grid-cols-3">
                {BASE_FEATURES.map(f => (
                  <div key={f} className="flex items-center gap-2 text-sm text-slate-700">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-agro-500" />
                    {f}
                  </div>
                ))}
              </div>
            </div>

            {/* Price */}
            <div className="shrink-0 text-right">
              <div className="text-3xl font-bold text-slate-900">
                R$ {billing === 'annual' ? '3.120' : '260'}
              </div>
              <div className="text-sm text-slate-400">
                {billing === 'annual' ? '/ano' : '/mês'}
              </div>
              {billing === 'annual' && (
                <div className="mt-0.5 text-xs text-agro-600 font-medium">
                  R$ 260/mês equivalente
                </div>
              )}
              <button className="mt-4 w-full rounded-xl bg-agro-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-agro-700 transition-colors shadow-sm">
                Assinar agora
              </button>
            </div>
          </div>
        </div>

        {/* Módulos */}
        <div className="mb-4">
          <h2 className="text-lg font-bold text-slate-900">Módulos Adicionais</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Selecione os módulos que fazem sentido para o seu negócio
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {MODULES.map(mod => {
            const Icon = mod.icon
            const active = selected.has(mod.key)
            const price = billing === 'annual' ? mod.monthly * 12 : mod.monthly
            return (
              <div
                key={mod.key}
                className={`relative overflow-hidden rounded-2xl border-2 bg-white transition-all ${
                  active ? `${mod.border} ring-2 ${mod.ring} ring-offset-1` : 'border-slate-200'
                }`}
              >
                <div className="p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${mod.color} text-white`}>
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-slate-900 text-sm leading-snug">{mod.name}</h3>
                        <span className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${mod.badge}`}>
                          Módulo adicional
                        </span>
                      </div>
                    </div>

                    {/* Toggle button */}
                    <button
                      onClick={() => toggle(mod.key)}
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 transition-all ${
                        active
                          ? `bg-agro-600 border-agro-600 text-white`
                          : 'border-slate-300 text-slate-400 hover:border-agro-400 hover:text-agro-600'
                      }`}
                    >
                      {active ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                    </button>
                  </div>

                  <p className="mt-3 text-xs text-slate-500 leading-relaxed">{mod.desc}</p>

                  <ul className="mt-3 space-y-1">
                    {mod.features.map(f => (
                      <li key={f} className="flex items-center gap-2 text-xs text-slate-600">
                        <span className="h-1 w-1 rounded-full bg-slate-400 shrink-0" />
                        {f}
                      </li>
                    ))}
                  </ul>

                  <div className="mt-4 flex items-baseline justify-between border-t border-slate-100 pt-4">
                    <div>
                      <span className="text-xl font-bold text-slate-900">
                        R$ {fmt(mod.monthly, billing)}
                      </span>
                      <span className="ml-1 text-xs text-slate-400">
                        {billing === 'annual' ? '/ano' : '/mês'}
                      </span>
                    </div>
                    <button
                      onClick={() => toggle(mod.key)}
                      className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                          : 'bg-agro-50 text-agro-700 hover:bg-agro-100'
                      }`}
                    >
                      {active ? 'Remover' : 'Adicionar'}
                    </button>
                  </div>
                </div>

                {/* Active indicator strip */}
                {active && (
                  <div className={`absolute left-0 top-0 h-full w-1 bg-gradient-to-b ${mod.color}`} />
                )}
              </div>
            )
          })}
        </div>
      </main>

      {/* Sticky summary bar */}
      <div
        className={`fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white shadow-[0_-8px_30px_-4px_rgba(0,0,0,0.08)] transition-transform duration-300 ${
          hasSelection ? 'translate-y-0' : 'translate-y-full'
        }`}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-4">
          <div>
            <div className="text-xs text-slate-500">
              Plano Padrão
              {selected.size > 0 && (
                <span className="text-slate-400">
                  {' '}+ {selected.size} módulo{selected.size > 1 ? 's' : ''}
                </span>
              )}
            </div>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <span className="text-2xl font-bold text-slate-900">
                R$ {total.toLocaleString('pt-BR')}
              </span>
              <span className="text-sm text-slate-400">
                {billing === 'annual' ? '/ano' : '/mês'}
              </span>
            </div>

            <div className="mt-1 flex flex-wrap gap-1.5">
              {Array.from(selected).map(key => {
                const mod = MODULES.find(m => m.key === key)!
                return (
                  <span
                    key={key}
                    className="flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600"
                  >
                    {mod.name}
                    <button
                      onClick={() => toggle(key)}
                      className="ml-0.5 text-slate-400 hover:text-slate-700"
                    >
                      <X className="h-2.5 w-2.5" />
                    </button>
                  </span>
                )
              })}
            </div>
          </div>

          <button className="shrink-0 rounded-xl bg-agro-600 px-8 py-3 text-sm font-semibold text-white hover:bg-agro-700 transition-colors shadow-soft">
            Assinar pacote
          </button>
        </div>
      </div>
    </div>
  )
}
