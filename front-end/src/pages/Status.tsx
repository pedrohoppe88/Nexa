import { useCallback, useMemo, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { Home, RefreshCw } from 'lucide-react'
import ErrorScreen from '../components/ErrorScreen'

type Props = { defaultCode?: number }

type Config = {
  title: string
  subtitle: string
}

function apiBaseUrl() {
  const raw = (import.meta as any).env?.VITE_API_BASE_URL as string | undefined
  const trimmed = (raw && raw.trim()) || ''
  return trimmed.replace(/\/+$/, '')
}

const COPY: Record<number, Config> = {
  403: {
    title: 'Acesso negado',
    subtitle:
      'Você não tem permissão para acessar este recurso. Se achar que isso é um erro, entre em contato com o suporte.',
  },
  404: {
    title: 'Página não encontrada',
    subtitle: 'O endereço acessado não existe ou foi movido.',
  },
  429: {
    title: 'Muitas requisições',
    subtitle:
      'Você fez muitas ações em pouco tempo. Aguarde alguns instantes e tente novamente.',
  },
  500: {
    title: 'Erro interno do servidor',
    subtitle:
      'Tivemos um problema ao processar sua solicitação. Tente novamente em alguns instantes.',
  },
  502: {
    title: 'Falha de comunicação',
    subtitle:
      'Houve um problema ao se comunicar com os serviços. Tente novamente em instantes.',
  },
  503: {
    title: 'Sistema em manutenção',
    subtitle:
      'No momento não conseguimos atender sua solicitação. Estamos trabalhando para resolver.',
  },
  504: {
    title: 'Tempo esgotado',
    subtitle:
      'O servidor demorou demais para responder. Tente novamente em instantes.',
  },
}

const FALLBACK: Config = {
  title: 'Ocorreu um erro',
  subtitle:
    'Tente novamente em alguns instantes. Se persistir, entre em contato com o suporte.',
}

const RETRYABLE = new Set([429, 500, 502, 503, 504])

function configFor(code: number): Config {
  return COPY[code] ?? (code >= 500 ? COPY[500] : FALLBACK)
}

export default function Status({ defaultCode = 500 }: Props) {
  const navigate = useNavigate()
  const location = useLocation()
  const params = useParams()
  const [retrying, setRetrying] = useState(false)

  const code = useMemo(() => {
    const parsed = Number(params.code)
    return Number.isFinite(parsed) && parsed > 0 ? parsed : defaultCode
  }, [params.code, defaultCode])

  const { title, subtitle } = useMemo(() => configFor(code), [code])
  const retryable = RETRYABLE.has(code) || code >= 500
  const from = useMemo(() => {
    const raw = (location.state as any)?.from
    const value = typeof raw === 'string' ? raw.trim() : ''
    if (!value || !value.startsWith('/') || value.startsWith('/status')) return ''
    return value
  }, [location.state])

  const onRetry = useCallback(async () => {
    if (retrying) return
    setRetrying(true)

    const controller = new AbortController()
    const timeoutId = window.setTimeout(() => controller.abort(), 3500)

    try {
      const res = await fetch(`${apiBaseUrl()}/api/health`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
        signal: controller.signal,
      })
      if (res.ok) {
        navigate(from || '/', { replace: true })
      } else {
        navigate('/status/503', { replace: true, state: { from } })
      }
    } catch {
      navigate('/status/503', { replace: true, state: { from } })
    } finally {
      window.clearTimeout(timeoutId)
      setRetrying(false)
    }
  }, [from, navigate, retrying])

  return (
    <ErrorScreen
      code={code}
      title={title}
      subtitle={subtitle}
      actions={
        retryable ? (
          <button
            type="button"
            className="btn-primary"
            disabled={retrying}
            onClick={() => void onRetry()}
            id="status-retry-btn"
            data-testid="status-retry-btn"
            data-status-code={code}
          >
            <RefreshCw className={`h-4 w-4 ${retrying ? 'animate-spin' : ''}`} />
            Tentar novamente
          </button>
        ) : (
          <button
            type="button"
            className="btn-primary"
            onClick={() => navigate('/', { replace: true })}
            id="status-home-btn"
            data-testid="status-home-btn"
            data-status-code={code}
          >
            <Home className="h-4 w-4" />
            Ir para o início
          </button>
        )
      }
      footer={
        code === 503 ? (
          <div
            id="status-503-tips"
            data-testid="status-503-tips"
            className="rounded-2xl border border-slate-200 bg-white/70 p-4 text-sm text-slate-600 shadow-sm"
          >
            <div className="font-semibold text-slate-800">O que você pode fazer</div>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Verifique sua conexão com a internet.</li>
              <li>Tente novamente em alguns instantes.</li>
              <li>Se persistir, acione o suporte para verificar a indisponibilidade.</li>
            </ul>
          </div>
        ) : undefined
      }
    />
  )
}
