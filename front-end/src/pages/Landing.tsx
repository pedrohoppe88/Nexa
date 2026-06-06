import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  ArrowRight,
  Sprout,
  Tractor,
  Factory,
  Users,
  Package,
  ShoppingCart,
  MessageCircle,
  BarChart3,
  ShieldCheck,
  Leaf,
  TreeDeciduous,
  CheckCircle2,
  Menu,
  X,
  Sun,
  Wheat,
} from 'lucide-react'
import { useState } from 'react'

/* ------------------------------------------------------------------ */
/*  Decorative floating leaves used to add depth to dark sections      */
/* ------------------------------------------------------------------ */
function FloatingLeaves() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <Leaf className="absolute -left-10 top-24 h-44 w-44 rotate-[18deg] text-agro-400/30 blur-[2px]" />
      <Leaf className="absolute left-1/4 top-8 h-20 w-20 -rotate-12 text-agro-300/40" />
      <Leaf className="absolute right-10 top-1/3 h-28 w-28 rotate-45 text-agro-500/35 blur-[1px]" />
      <Leaf className="absolute -right-12 bottom-16 h-56 w-56 -rotate-[30deg] text-agro-400/40 blur-[3px]" />
      <Leaf className="absolute bottom-10 left-16 h-24 w-24 rotate-[200deg] text-agro-300/30" />
      <Leaf className="absolute bottom-1/3 left-1/3 h-16 w-16 rotate-12 text-agro-200/40" />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  Floating pill navigation                                           */
/* ------------------------------------------------------------------ */
function PillNav() {
  const [open, setOpen] = useState(false)
  const links = [
    { href: '#para-quem', label: 'A Nexa' },
    { href: '#recursos', label: 'Plataforma' },
    { href: '#como-funciona', label: 'Como funciona' },
    { href: '#contato', label: 'Contato' },
  ]
  return (
    <div className="absolute left-0 right-0 top-0 z-30 px-4 pt-5 sm:px-6 sm:pt-6">
      <div className="mx-auto max-w-6xl">
        <nav className="relative flex items-center justify-between rounded-full border border-white/30 bg-white/85 px-3 py-2 shadow-2xl shadow-black/20 backdrop-blur-xl sm:px-5">
          <Link to="/" className="flex items-center gap-2 pl-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-agro-500 to-agro-800 text-white shadow-leaf">
              <Leaf className="h-5 w-5" />
            </div>
            <span className="text-lg font-extrabold tracking-tight text-slate-900">
              Nexa<span className="text-agro-600">.</span>
            </span>
          </Link>

          <div className="hidden items-center gap-7 md:flex">
            {links.map((l) => (
              <a
                key={l.href}
                href={l.href}
                className="text-sm font-semibold text-slate-700 transition hover:text-agro-700"
              >
                {l.label}
              </a>
            ))}
          </div>

          <div className="hidden items-center gap-2 md:flex">
            <Link
              to="/login"
              className="rounded-full px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              Entrar
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center gap-2 rounded-full bg-agro-500 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-agro-600/40 transition hover:bg-agro-600"
            >
              Começar grátis <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>

          <button
            type="button"
            aria-label="Abrir menu"
            className="rounded-full p-2 text-slate-700 transition hover:bg-slate-100 md:hidden"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </nav>

        {open && (
          <div className="mt-2 rounded-3xl border border-white/30 bg-white/95 p-3 shadow-2xl backdrop-blur-xl md:hidden">
            <div className="flex flex-col">
              {links.map((l) => (
                <a
                  key={l.href}
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className="rounded-2xl px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-agro-50"
                >
                  {l.label}
                </a>
              ))}
              <div className="mt-2 flex gap-2 border-t border-slate-100 pt-3">
                <Link
                  to="/login"
                  onClick={() => setOpen(false)}
                  className="flex-1 rounded-full border border-slate-200 px-4 py-2.5 text-center text-sm font-semibold text-slate-700"
                >
                  Entrar
                </Link>
                <Link
                  to="/register"
                  onClick={() => setOpen(false)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-agro-500 px-4 py-2.5 text-sm font-bold text-white"
                >
                  Começar grátis
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  Cinematic hero — full bleed photo + dark gradient + floating UI    */
/* ------------------------------------------------------------------ */
function Hero() {
  // Heroshot: agro / sunset field. Swap with your own asset by replacing
  // the URL — keep the dark overlay so the white type stays legible.
  const heroPhoto =
    'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=2000&q=80'

  return (
    <section className="relative isolate min-h-[100svh] overflow-hidden">
      {/* Photographic backdrop */}
      <div
        className="absolute inset-0 -z-30 bg-agro-900 bg-cover bg-center"
        style={{ backgroundImage: `url('${heroPhoto}')` }}
      />
      {/* Cinematic dark overlay — green at the bottom, golden glow at the top */}
      <div
        className="absolute inset-0 -z-20"
        style={{
          background: `
            radial-gradient(ellipse at 50% -20%, rgba(255, 200, 120, 0.35) 0%, transparent 55%),
            radial-gradient(ellipse at 50% 110%, rgba(15, 50, 25, 0.95) 0%, rgba(15, 50, 25, 0.5) 50%, transparent 80%),
            linear-gradient(180deg, rgba(15, 31, 18, 0.35) 0%, rgba(15, 31, 18, 0.55) 60%, rgba(8, 20, 12, 0.85) 100%)
          `,
        }}
      />

      {/* Floating leaves for depth */}
      <FloatingLeaves />

      <PillNav />

      {/* Hero content */}
      <div className="relative z-10 mx-auto flex min-h-[100svh] max-w-6xl flex-col justify-end px-4 pb-20 pt-40 sm:px-6 sm:pt-44">
        <div className="grid gap-10 md:grid-cols-12 md:items-end">
          <div className="md:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-white backdrop-blur">
              <Sun className="h-3.5 w-3.5 text-agro-300" />
              Tecnologia, gestão e segurança
            </span>

            <h1 className="mt-6 font-sans text-5xl font-black leading-[0.92] tracking-tight text-white sm:text-6xl lg:text-7xl">
              Sua cadeia produtiva
              <br />
              merece controle.
            </h1>

            <p className="mt-5 text-2xl font-extrabold tracking-tight text-agro-300 sm:text-3xl">
              Você só precisa da Nexa.
            </p>
          </div>

          <div className="md:col-span-5">
            <div className="rounded-3xl border border-white/15 bg-black/45 p-6 shadow-2xl shadow-black/40 backdrop-blur-xl sm:p-7">
              <p className="text-[15px] leading-relaxed text-white/90">
                <span className="font-bold text-white">
                  Da porteira da fazenda ao silo da indústria,
                </span>{' '}
                a Nexa conecta produtor, cooperativa e beneficiamento em um só painel. Vendas,
                estoque, WhatsApp e safra — sem planilha solta.
              </p>

              <Link
                to="/register"
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-agro-500 px-6 py-4 text-sm font-bold text-white shadow-xl shadow-agro-500/30 transition hover:bg-agro-600"
              >
                Conheça a plataforma <ArrowUpRight className="h-4 w-4" />
              </Link>

              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-semibold text-white/70">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-agro-300" /> Teste sem cartão
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-agro-300" /> Suporte BR
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-agro-300" /> LGPD
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom curved edge for organic transition */}
      <svg
        aria-hidden
        viewBox="0 0 1440 80"
        preserveAspectRatio="none"
        className="absolute -bottom-px left-0 right-0 z-10 h-12 w-full text-white"
      >
        <path fill="currentColor" d="M0 80 V40 Q720 -20 1440 40 V80 Z" />
      </svg>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/*  Trust strip                                                        */
/* ------------------------------------------------------------------ */
function TrustStrip() {
  const items = [
    { icon: Wheat, label: 'Soja' },
    { icon: Sprout, label: 'Arroz' },
    { icon: Tractor, label: 'Milho' },
    { icon: Leaf, label: 'Trigo' },
    { icon: Factory, label: 'Beneficiamento' },
    { icon: TreeDeciduous, label: 'Oliveira' },
  ]
  return (
    <section className="bg-white">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <p className="text-center text-xs font-bold uppercase tracking-[0.25em] text-slate-400">
          Construída para a realidade do agro gaúcho
        </p>
        <div className="mt-6 grid grid-cols-3 gap-4 sm:grid-cols-6">
          {items.map(({ icon: Icon, label }) => (
            <div
              key={label}
              className="flex flex-col items-center gap-2 rounded-2xl border border-slate-100 bg-slate-50 px-3 py-4 text-slate-500"
            >
              <Icon className="h-5 w-5 text-agro-600" />
              <span className="text-[11px] font-bold uppercase tracking-wider">{label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/*  "For whom" — three pillars                                         */
/* ------------------------------------------------------------------ */
function ParaQuem() {
  const items = [
    {
      icon: Tractor,
      title: 'Produtores rurais',
      desc: 'Controle a fazenda no celular. Cadastre clientes, registre venda direta e fale com a cooperativa pelo WhatsApp sem sair da plataforma.',
      bullets: ['Cadastro de propriedades', 'Vendas e notas', 'WhatsApp integrado'],
    },
    {
      icon: Sprout,
      title: 'Cooperativas e revendas',
      desc: 'Gerencie associados, estoque de insumos e o vai-e-vem de pedidos sem planilha solta. Tudo conectado, em tempo real.',
      bullets: ['Associados e produtos', 'Pedidos e vendas', 'Atendimento central'],
      highlight: true,
    },
    {
      icon: Factory,
      title: 'Indústria e beneficiamento',
      desc: 'Acompanhe a entrada de grãos, fornecedores e contratos com produtores em um painel só. Da balança ao financeiro.',
      bullets: ['Fornecedores e lotes', 'Compras de grãos', 'Histórico por produtor'],
    },
  ]
  return (
    <section id="para-quem" className="relative bg-white pb-24 pt-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid items-end gap-8 md:grid-cols-12">
          <div className="md:col-span-7">
            <span className="text-xs font-bold uppercase tracking-[0.25em] text-agro-600">
              Para quem é
            </span>
            <h2 className="mt-3 text-4xl font-black leading-tight tracking-tight text-slate-900 sm:text-5xl">
              Feito pra cada elo
              <br /> da{' '}
              <span className="text-earth-700">cadeia produtiva</span>.
            </h2>
          </div>
          <p className="text-base text-slate-600 md:col-span-5">
            Da porteira da fazenda ao silo da indústria — uma ferramenta que entende como o agro
            funciona em Santa Maria e na região central do RS.
          </p>
        </div>

        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {items.map(({ icon: Icon, title, desc, bullets, highlight }) => {
            const accentTitle = title === 'Produtores rurais' || title === 'Indústria e beneficiamento'
            const accentCard = accentTitle && !highlight
            return (
              <div
                key={title}
                className={
                  highlight
                    ? 'relative rounded-3xl bg-gradient-to-br from-agro-700 via-agro-800 to-agro-900 p-7 text-white shadow-2xl shadow-agro-900/30'
                    : accentCard
                      ? 'relative rounded-3xl bg-gradient-to-br from-earth-700 via-earth-800 to-earth-900 p-7 text-white shadow-2xl shadow-earth-900/25'
                      : 'rounded-3xl border border-slate-200 bg-white p-7 transition hover:-translate-y-1 hover:border-agro-200 hover:shadow-leaf'
                }
              >
                {highlight && (
                  <span className="absolute -top-3 left-7 rounded-full bg-earth-300 px-3 py-1 text-[10px] font-extrabold uppercase tracking-widest text-earth-900">
                    Mais usado
                  </span>
                )}
                <div
                  className={
                    highlight
                      ? 'flex h-12 w-12 items-center justify-center rounded-xl bg-white/15 text-white'
                      : accentCard
                        ? 'flex h-12 w-12 items-center justify-center rounded-xl bg-white/15 text-white'
                        : 'flex h-12 w-12 items-center justify-center rounded-xl bg-agro-50 text-agro-700'
                  }
                >
                  <Icon className="h-6 w-6" />
                </div>
                <h3
                  className={
                    highlight
                      ? 'mt-5 text-xl font-bold text-white'
                      : accentCard
                        ? 'mt-5 text-xl font-bold text-white'
                        : `mt-5 text-xl font-bold ${accentTitle ? 'text-earth-800' : 'text-slate-900'}`
                  }
                >
                  {accentCard ? title : accentTitle ? (
                    <span className="inline-flex items-center rounded-lg bg-earth-50 px-2 py-1 ring-1 ring-earth-200">
                      {title}
                    </span>
                  ) : title}
                </h3>
                <p
                  className={
                    highlight
                      ? 'mt-2 text-sm text-agro-50/90'
                      : accentCard
                        ? 'mt-2 text-sm text-earth-50/90'
                        : 'mt-2 text-sm text-slate-600'
                  }
                >
                  {desc}
                </p>
                <ul className="mt-5 space-y-2">
                  {bullets.map((b) => (
                    <li
                      key={b}
                      className={
                        highlight
                          ? 'flex items-center gap-2 text-sm font-medium text-white'
                          : accentCard
                            ? 'flex items-center gap-2 text-sm font-medium text-white'
                            : 'flex items-center gap-2 text-sm text-slate-700'
                      }
                    >
                      <CheckCircle2
                        className={
                          highlight
                            ? 'h-4 w-4 flex-shrink-0 text-agro-300'
                            : accentCard
                              ? 'h-4 w-4 flex-shrink-0 text-earth-200'
                              : 'h-4 w-4 flex-shrink-0 text-agro-600'
                        }
                      />
                      {b}
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/*  Platform showcase                                                  */
/* ------------------------------------------------------------------ */
function Plataforma() {
  const features = [
    {
      icon: Users,
      title: 'Clientes & associados',
      desc: 'Produtores, cooperados e clientes em um único cadastro. Histórico completo e segmentação.',
      tone: 'agro',
    },
    {
      icon: TreeDeciduous,
      title: 'Produtos & insumos',
      desc: 'Insumos e produtos com organização por safra, incluindo olivicultura. Lotes, validades e preços.',
      tone: 'earth',
    },
    {
      icon: ShoppingCart,
      title: 'Vendas & pedidos',
      desc: 'Da cotação à nota. Vendedores, comissões e fechamento de safra sem dor.',
      tone: 'amber',
    },
    {
      icon: MessageCircle,
      title: 'WhatsApp integrado',
      desc: 'QR Code, histórico e respostas rápidas. Atenda onde o produtor já está.',
      tone: 'emerald',
    },
    {
      icon: BarChart3,
      title: 'Painel da safra',
      desc: 'Faturamento e produtividade por cultura e região, em tempo real.',
      tone: 'sky',
    },
    {
      icon: ShieldCheck,
      title: 'Seguro e LGPD',
      desc: 'Controle de acesso por usuário e backup automático. Dados protegidos.',
      tone: 'slate',
    },
  ]

  const toneStyles: Record<
    string,
    { cardHover: string; bar: string; iconWrap: string; iconHover: string }
  > = {
    agro: {
      cardHover: 'hover:border-agro-300 hover:shadow-leaf',
      bar: 'bg-agro-500',
      iconWrap: 'bg-agro-50 text-agro-700 ring-1 ring-agro-100',
      iconHover: 'group-hover:bg-agro-600 group-hover:text-white',
    },
    earth: {
      cardHover: 'hover:border-earth-300 hover:shadow-lg hover:shadow-earth-200/40',
      bar: 'bg-earth-500',
      iconWrap: 'bg-earth-50 text-earth-700 ring-1 ring-earth-100',
      iconHover: 'group-hover:bg-earth-500 group-hover:text-white',
    },
    amber: {
      cardHover: 'hover:border-amber-300 hover:shadow-lg hover:shadow-amber-200/40',
      bar: 'bg-amber-500',
      iconWrap: 'bg-amber-50 text-amber-700 ring-1 ring-amber-100',
      iconHover: 'group-hover:bg-amber-500 group-hover:text-white',
    },
    emerald: {
      cardHover: 'hover:border-emerald-300 hover:shadow-lg hover:shadow-emerald-200/40',
      bar: 'bg-emerald-500',
      iconWrap: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100',
      iconHover: 'group-hover:bg-emerald-600 group-hover:text-white',
    },
    sky: {
      cardHover: 'hover:border-sky-300 hover:shadow-lg hover:shadow-sky-200/40',
      bar: 'bg-sky-500',
      iconWrap: 'bg-sky-50 text-sky-700 ring-1 ring-sky-100',
      iconHover: 'group-hover:bg-sky-600 group-hover:text-white',
    },
    slate: {
      cardHover: 'hover:border-slate-300 hover:shadow-lg hover:shadow-slate-200/40',
      bar: 'bg-slate-800',
      iconWrap: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200',
      iconHover: 'group-hover:bg-slate-900 group-hover:text-white',
    },
  }

  const styleFor = (tone: string) => toneStyles[tone] || toneStyles.agro
  const filledFor = (tone: string) => {
    switch (tone) {
      case 'earth':
        return {
          card: 'border-earth-800 bg-gradient-to-br from-earth-700 via-earth-800 to-earth-900 shadow-earth-900/25',
          bar: 'bg-earth-200',
          desc: 'text-earth-50/90',
        }
      case 'amber':
        return {
          card: 'border-amber-800 bg-gradient-to-br from-amber-600 via-amber-700 to-amber-900 shadow-amber-900/20',
          bar: 'bg-amber-200',
          desc: 'text-amber-50/90',
        }
      case 'emerald':
        return {
          card: 'border-emerald-800 bg-gradient-to-br from-emerald-600 via-emerald-700 to-emerald-900 shadow-emerald-900/20',
          bar: 'bg-emerald-200',
          desc: 'text-emerald-50/90',
        }
      case 'sky':
        return {
          card: 'border-sky-800 bg-gradient-to-br from-sky-600 via-sky-700 to-sky-900 shadow-sky-900/20',
          bar: 'bg-sky-200',
          desc: 'text-sky-50/90',
        }
      case 'slate':
        return {
          card: 'border-slate-800 bg-gradient-to-br from-slate-700 via-slate-800 to-slate-950 shadow-slate-950/20',
          bar: 'bg-slate-200',
          desc: 'text-slate-100/80',
        }
      case 'agro':
      default:
        return {
          card: 'border-agro-800 bg-gradient-to-br from-agro-600 via-agro-700 to-agro-900 shadow-agro-900/20',
          bar: 'bg-agro-200',
          desc: 'text-agro-50/90',
        }
    }
  }

  return (
    <section id="recursos" className="bg-slate-50 py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-3xl text-center">
          <span className="text-xs font-bold uppercase tracking-[0.25em] text-agro-600">
            Plataforma
          </span>
          <h2 className="mt-3 text-4xl font-black leading-tight tracking-tight text-slate-900 sm:text-5xl">
            Um painel para o<br /> ciclo completo da safra.
          </h2>
          <p className="mt-4 text-base text-slate-600">
            Cada módulo da Nexa nasceu de um pedaço real da operação agro — do primeiro contato com
            o produtor até o fechamento financeiro.
          </p>
        </div>

        {/* Featured mockup card */}
        <div className="relative mt-14">
          <div className="absolute inset-x-10 -bottom-6 h-12 rounded-[3rem] bg-agro-900/10 blur-2xl" />
          <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl shadow-agro-900/10">
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-5 py-3">
              <div className="flex items-center gap-2">
                <div className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                <div className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                <div className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              </div>
              <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-500 shadow-sm">
                painel.nexasolution.com.br
              </span>
              <span className="text-xs font-semibold text-agro-700">● Conectado</span>
            </div>

            <div className="grid gap-6 p-6 sm:p-8 md:grid-cols-3">
              <div className="rounded-2xl bg-gradient-to-br from-agro-600 to-agro-800 p-5 text-white">
                <p className="text-xs font-semibold uppercase tracking-widest text-agro-100/80">
                  Vendas da safra
                </p>
                <p className="mt-2 text-3xl font-black">R$ 482k</p>
                <p className="mt-1 text-xs font-semibold text-agro-200">+18% vs. anterior</p>
              </div>
              <div className="rounded-2xl border border-earth-200 bg-earth-50/60 p-5 ring-1 ring-earth-200">
                <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">
                  Produtores ativos
                </p>
                <p className="mt-2 text-3xl font-black text-slate-900">312</p>
                <p className="mt-1 text-xs font-semibold text-earth-700">+24 este mês</p>
              </div>
              <div className="rounded-2xl border border-earth-200 bg-earth-50/40 p-5 ring-1 ring-earth-200">
                <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">
                  WhatsApp
                </p>
                <p className="mt-2 text-3xl font-black text-slate-900">42</p>
                <p className="mt-1 text-xs font-semibold text-earth-600">conversas hoje</p>
              </div>

              <div className="md:col-span-3">
                <div className="rounded-2xl border border-slate-100 p-5">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-bold text-slate-900">Movimentação por cultura</p>
                    <span className="text-xs font-semibold text-slate-400">últimos 7 dias</span>
                  </div>
                  <div className="mt-5 flex items-end gap-3">
                    {[60, 90, 45, 78, 55, 95, 70].map((h, i) => (
                      <div key={i} className="flex flex-1 flex-col items-center gap-2">
                        <div
                          className={`w-full rounded-lg bg-gradient-to-t ${
                            i === 0 ? 'from-earth-200 to-earth-500 shadow-sm' : 'from-agro-200 to-agro-500'
                          }`}
                          style={{ height: `${h}px` }}
                        />
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wider ${
                            i === 0 ? 'text-earth-600' : 'text-slate-400'
                          }`}
                        >
                          {['Soja', 'Arroz', 'Milho', 'Trigo', 'Feijão', 'Insumo', 'Out.'][i]}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Feature grid */}
        <div className="mt-20 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, desc, tone }) => {
            const f = filledFor(tone)
            return (
            <div
              key={title}
              className={`group rounded-2xl border p-6 text-white shadow-2xl transition hover:-translate-y-1 ${f.card}`}
            >
              <div className={`h-1 w-10 rounded-full ${f.bar}`} />
              <div
                className="mt-4 flex h-12 w-12 items-center justify-center rounded-xl bg-white/15 text-white ring-1 ring-white/10 transition group-hover:bg-white/20"
              >
                <Icon className="h-6 w-6" />
              </div>
              <h3 className="mt-5 text-base font-bold text-white">{title}</h3>
              <p className={`mt-1.5 text-sm leading-relaxed ${f.desc}`}>{desc}</p>
            </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/*  How it works — 3 numbered steps                                    */
/* ------------------------------------------------------------------ */
function ComoFunciona() {
  const steps = [
    {
      n: '01',
      title: 'Cadastre sua operação',
      desc: 'Crie a conta, importe clientes e produtos. Em minutos sua base está pronta pra rodar.',
    },
    {
      n: '02',
      title: 'Conecte o WhatsApp',
      desc: 'Escaneie o QR Code e centralize todo o atendimento dos produtores no painel.',
    },
    {
      n: '03',
      title: 'Acompanhe sua safra',
      desc: 'Vendas, estoque e relacionamento em tempo real. Decida com dado, não no chute.',
    },
  ]
  return (
    <section id="como-funciona" className="bg-white py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-bold uppercase tracking-[0.25em] text-agro-600">
            Como funciona
          </span>
          <h2 className="mt-3 text-4xl font-black leading-tight tracking-tight text-slate-900 sm:text-5xl">
            Sai do papel em três passos.
          </h2>
        </div>

        <div className="mt-14 grid gap-8 md:grid-cols-3">
          {steps.map((s) => (
            <div
              key={s.n}
              className="relative rounded-3xl border border-slate-200 bg-gradient-to-br from-white to-slate-50 p-8"
            >
              <span className="text-7xl font-black leading-none text-agro-200">{s.n}</span>
              <h3 className="mt-3 text-xl font-bold text-slate-900">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{s.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/*  Numbers / why — dark cinematic section                             */
/* ------------------------------------------------------------------ */
function Diferenciais() {
  const heroPhoto =
    'https://images.unsplash.com/photo-1464226184884-fa280b87c399?auto=format&fit=crop&w=2000&q=80'

  const stats = [
    { v: '7.500+', l: 'hectares acompanhados na região' },
    { v: '45 mil t', l: 'em produção anual mapeada' },
    { v: '100%', l: 'em português, suporte humano' },
  ]
  return (
    <section className="relative isolate overflow-hidden py-28 text-white">
      <div
        className="absolute inset-0 -z-30 bg-agro-900 bg-cover bg-center"
        style={{ backgroundImage: `url('${heroPhoto}')` }}
      />
      <div
        className="absolute inset-0 -z-20"
        style={{
          background: `
            radial-gradient(ellipse at 20% 30%, rgba(54, 161, 66, 0.45), transparent 55%),
            radial-gradient(ellipse at 80% 70%, rgba(168, 119, 64, 0.35), transparent 60%),
            linear-gradient(135deg, rgba(15, 31, 18, 0.92) 0%, rgba(20, 42, 24, 0.92) 60%, rgba(28, 83, 38, 0.85) 100%)
          `,
        }}
      />
      <FloatingLeaves />

      <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-16 md:grid-cols-12">
          <div className="md:col-span-7">
            <span className="text-xs font-bold uppercase tracking-[0.25em] text-agro-200">
              Por que Nexa
            </span>
            <h2 className="mt-3 text-4xl font-black leading-tight tracking-tight sm:text-5xl">
              Pensada em Santa Maria,
              <br /> feita pro agro do Sul.
            </h2>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-white/85">
              Conhecemos a realidade da soja, do arroz e da olivicultura da região central do RS.
              Construímos uma ferramenta que cabe no celular do produtor e na régua da indústria.
            </p>

            <ul className="mt-8 space-y-3">
              {[
                'Roda no celular e no PC, mesmo com internet ruim no campo',
                'WhatsApp integrado pra falar com produtor onde ele já está',
                'Dados seus, sob LGPD, com backup automático',
                'Cobrança em Real, sem surpresa de dólar',
              ].map((t) => (
                <li key={t} className="flex items-start gap-3 text-sm leading-relaxed text-white/90">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 flex-shrink-0 text-agro-300" />
                  {t}
                </li>
              ))}
            </ul>
          </div>

          <div className="self-center md:col-span-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {stats.map((s) => (
                <div
                  key={s.l}
                  className="rounded-2xl border border-white/15 bg-white/5 p-6 backdrop-blur-md"
                >
                  <p className="text-3xl font-black tracking-tight text-white sm:text-4xl">
                    {s.v}
                  </p>
                  <p className="mt-2 text-xs font-medium text-white/75">{s.l}</p>
                </div>
              ))}
              <div className="rounded-2xl border border-white/15 bg-white/5 p-6 backdrop-blur-md sm:col-span-2">
                <div className="flex items-center gap-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-agro-500/30 text-agro-100">
                    <Leaf className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="text-sm font-bold">Origem regional</p>
                    <p className="text-xs text-white/75">
                      Construída por quem conhece a cadeia do agro gaúcho.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/*  Final CTA                                                          */
/* ------------------------------------------------------------------ */
function CTAFinal() {
  return (
    <section id="contato" className="bg-white py-24">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="relative overflow-hidden rounded-[2.5rem] border border-agro-100 bg-gradient-to-br from-agro-50 via-white to-earth-50 p-10 shadow-2xl shadow-agro-900/10 sm:p-16">
          <FloatingLeaves />
          <div className="relative text-center">
            <span className="text-xs font-bold uppercase tracking-[0.25em] text-agro-600">
              Próxima safra
            </span>
            <h2 className="mt-3 text-4xl font-black leading-tight tracking-tight text-slate-900 sm:text-5xl">
              Pronto pra colocar
              <br /> sua operação em ordem?
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-base text-slate-600">
              Crie sua conta gratuita, cadastre seus clientes e produtos e veja a Nexa trabalhar
              com você desde o primeiro dia.
            </p>
            <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/register"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-agro-500 px-7 py-4 text-sm font-bold text-white shadow-xl shadow-agro-500/30 transition hover:bg-agro-600"
              >
                Começar grátis <ArrowUpRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-7 py-4 text-sm font-bold text-slate-700 transition hover:border-agro-300 hover:text-agro-700"
              >
                Já tenho conta <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/*  Footer                                                             */
/* ------------------------------------------------------------------ */
function Footer() {
  return (
    <footer className="relative isolate overflow-hidden bg-agro-900 text-white">
      <div
        className="absolute inset-0 -z-10 opacity-40"
        style={{
          background:
            'radial-gradient(ellipse at 80% 0%, rgba(54, 161, 66, 0.4), transparent 50%)',
        }}
      />
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 md:grid-cols-4">
        <div className="md:col-span-2">
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-agro-400 to-agro-700 shadow-leaf">
              <Leaf className="h-5 w-5 text-white" />
            </div>
            <span className="text-xl font-extrabold tracking-tight text-white">
              Nexa<span className="text-agro-300">.</span>
            </span>
          </div>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/70">
            SaaS para a cadeia produtiva do agronegócio. Do produtor à indústria, sem planilha
            solta.
          </p>
          <p className="mt-5 text-xs font-medium text-white/50">Santa Maria, RS — Brasil</p>
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-agro-300">Produto</p>
          <ul className="mt-4 space-y-2.5 text-sm text-white/80">
            <li>
              <a href="#recursos" className="transition hover:text-white">
                Plataforma
              </a>
            </li>
            <li>
              <a href="#para-quem" className="transition hover:text-white">
                Para quem é
              </a>
            </li>
            <li>
              <a href="#como-funciona" className="transition hover:text-white">
                Como funciona
              </a>
            </li>
          </ul>
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-agro-300">Conta</p>
          <ul className="mt-4 space-y-2.5 text-sm text-white/80">
            <li>
              <Link to="/login" className="transition hover:text-white">
                Entrar
              </Link>
            </li>
            <li>
              <Link to="/register" className="transition hover:text-white">
                Criar conta
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-white/50 sm:flex-row sm:px-6">
          <p>© {new Date().getFullYear()} Nexa Solution. Todos os direitos reservados.</p>
          <p>Feito com raiz no agro gaúcho.</p>
        </div>
      </div>
    </footer>
  )
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */
export default function Landing() {
  return (
    <div className="min-h-full bg-white">
      <Hero />
      <TrustStrip />
      <ParaQuem />
      <Plataforma />
      <ComoFunciona />
      <Diferenciais />
      <CTAFinal />
      <Footer />
    </div>
  )
}
