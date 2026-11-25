import { FormEvent, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react'
import AuthLayout from '../components/AuthLayout'
import { useAuth } from '../context/AuthContext'

export default function Login({ clientPortal = false }: { clientPortal?: boolean }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { login, logout } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [remember, setRemember] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!email || !password) {
      setError('Preencha e-mail e senha para continuar.')
      return
    }
    try {
      setLoading(true)
      const authenticatedUser = await login(email, password)
      if (clientPortal && authenticatedUser.accountType !== 'buyer') {
        logout()
        setError('Esta conta não está vinculada a um cliente comprador.')
        return
      }
      navigate(authenticatedUser.accountType === 'buyer' ? '/portal-b2b' : '/dashboard')
    } catch (err) {
      const status = Number((err as any)?.status || 0)
      if (status === 429) {
        setError('Muitas requisições. Aguarde alguns instantes e tente novamente.')
        return
      }
      if (status === 503) {
        navigate('/status/503', { replace: true, state: { from: location.pathname + location.search } })
        return
      }
      if (status >= 500) {
        navigate(`/status/${status}`, { replace: true, state: { from: location.pathname + location.search } })
        return
      }
      setError('Não foi possível entrar. Tente novamente.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      title={clientPortal ? 'Acesse o Portal B2B' : 'Bem-vindo de volta'}
      subtitle={clientPortal ? 'Entre com as credenciais fornecidas pela empresa.' : 'Acesse sua conta para continuar.'}
    >
      <form
        id="login-form"
        data-testid="login-form"
        onSubmit={onSubmit}
        className="space-y-5"
      >
        <div>
          <label className="label" htmlFor="login-email">
            {clientPortal ? 'E-mail cadastrado pela empresa' : 'E-mail corporativo'}
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="login-email"
              name="email"
              data-testid="login-email-input"
              type="email"
              autoComplete="email"
              className="input pl-10"
              placeholder={clientPortal ? 'cliente@email.com' : 'voce@empresa.com'}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label className="label" htmlFor="login-password">Senha</label>
            <a
              id="login-forgot-link"
              data-testid="login-forgot-link"
              className="text-xs font-semibold text-agro-600 hover:text-agro-700"
              href="#"
            >
              Esqueceu a senha?
            </a>
          </div>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="login-password"
              name="password"
              data-testid="login-password-input"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              className="input pl-10 pr-10"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              id="login-show-password-btn"
              data-testid="login-show-password-btn"
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <label
          htmlFor="login-remember"
          className="flex items-center gap-2 text-sm text-slate-600"
        >
          <input
            id="login-remember"
            name="remember"
            data-testid="login-remember-checkbox"
            type="checkbox"
            className="h-4 w-4 rounded border-slate-300 text-agro-600 focus:ring-agro-500"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
          />
          Manter-me conectado
        </label>

        {error && (
          <div
            id="login-error"
            data-testid="login-error"
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <button
          id="login-submit-btn"
          data-testid="login-submit-btn"
          type="submit"
          className="btn-primary w-full"
          disabled={loading}
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {loading ? 'Entrando...' : 'Entrar'}
        </button>

        <div className="relative my-2">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-slate-200" />
          </div>
          <div className="relative flex justify-center">
            <span className="bg-slate-50 px-2 text-xs uppercase tracking-wider text-slate-400">ou continue com</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            id="login-google-btn"
            data-testid="login-google-btn"
            type="button"
            className="btn-ghost cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400 grayscale opacity-80 hover:bg-slate-100"
            disabled
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4">
              <path fill="#4285F4" d="M22.5 12.27c0-.78-.07-1.53-.2-2.27H12v4.51h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.76h3.57c2.08-1.92 3.22-4.74 3.22-8.31z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.76c-.99.66-2.26 1.06-3.71 1.06-2.86 0-5.29-1.93-6.15-4.53H2.16v2.84A11 11 0 0 0 12 23z"/>
              <path fill="#FBBC05" d="M5.85 14.11A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.35-2.11V7.05H2.16A11 11 0 0 0 1 12c0 1.77.42 3.45 1.16 4.95l3.69-2.84z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.16 7.05l3.69 2.84C6.71 7.31 9.14 5.38 12 5.38z"/>
            </svg>
            Google
            <Lock className="h-4 w-4" />
          </button>
          <button
            id="login-apple-btn"
            data-testid="login-apple-btn"
            type="button"
            className="btn-ghost cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400 opacity-80 hover:bg-slate-100"
            disabled
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current">
              <path d="M16.365 1.43c0 1.14-.42 2.22-1.13 3.02-.77.85-2.02 1.5-3.05 1.42-.13-1.1.42-2.25 1.1-2.97.78-.86 2.13-1.5 3.08-1.47zM20.5 17.4c-.55 1.28-.81 1.85-1.52 2.98-1 1.55-2.4 3.48-4.14 3.5-1.55.02-1.95-1-4.05-1-2.1 0-2.54 1-4.09 1-1.74-.02-3.06-1.78-4.06-3.33C0 17.45-.27 12.6 1.5 9.9 2.74 8 4.7 6.85 6.55 6.85c1.83 0 2.98 1 4.5 1 1.46 0 2.36-1 4.48-1 1.6 0 3.3.87 4.5 2.38-3.96 2.17-3.32 7.83.47 8.17z"/>
            </svg>
            Apple
            <Lock className="h-4 w-4" />
          </button>
        </div>

        {clientPortal ? (
          <p className="text-center text-sm text-slate-600">
            É uma empresa fornecedora?{' '}
            <Link to="/login" className="font-semibold text-agro-600 hover:text-agro-700">
              Acesse o login da empresa
            </Link>
          </p>
        ) : (
          <>
            <p className="text-center text-sm text-slate-600">
              Cliente comprador?{' '}
              <Link to="/portal-b2b/login" className="font-semibold text-agro-600 hover:text-agro-700">
                Acesse o Portal B2B
              </Link>
            </p>
            <p className="text-center text-sm text-slate-600">
              Não tem conta?{' '}
              <Link
                to="/register"
                data-testid="login-register-link"
                className="font-semibold text-agro-600 hover:text-agro-700"
              >
                Cadastre sua empresa
              </Link>
            </p>
          </>
        )}
      </form>
    </AuthLayout>
  )
}
