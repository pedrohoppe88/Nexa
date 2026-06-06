import { FormEvent, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Building2, Eye, EyeOff, Loader2, Lock, Mail, User } from 'lucide-react'
import AuthLayout from '../components/AuthLayout'
import { useAuth } from '../context/AuthContext'

function passwordChecks(pw: string) {
  return {
    length: pw.length >= 12,
    lower: /[a-z]/.test(pw),
    upper: /[A-Z]/.test(pw),
    number: /[0-9]/.test(pw),
    symbol: /[^A-Za-z0-9\s]/.test(pw),
  }
}

function strengthOf(pw: string) {
  const checks = passwordChecks(pw)
  return Object.values(checks).filter(Boolean).length
}

function isStrongPassword(pw: string) {
  const checks = passwordChecks(pw)
  return Object.values(checks).every(Boolean)
}

const strengthLabel = ['Muito fraca', 'Fraca', 'Razoável', 'Boa', 'Forte', 'Muito forte']
const strengthColor = [
  'bg-slate-200',
  'bg-red-400',
  'bg-amber-400',
  'bg-amber-400',
  'bg-lime-500',
  'bg-emerald-500',
]

export default function Register() {
  const navigate = useNavigate()
  const location = useLocation()
  const { register } = useAuth()
  const [name, setName] = useState('')
  const [company, setCompany] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [accept, setAccept] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [openModal, setOpenModal] = useState<'terms' | 'privacy' | null>(null)

  const score = useMemo(() => strengthOf(password), [password])

  useEffect(() => {
    if (!openModal) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpenModal(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [openModal])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!name || !email || !password || !company) {
      setError('Preencha todos os campos obrigatórios.')
      return
    }
    if (!isStrongPassword(password)) {
      setError('A senha deve ter no mínimo 12 caracteres e conter letra minúscula, letra maiúscula, número e símbolo.')
      return
    }
    if (!accept) {
      setError('Você precisa aceitar os termos para continuar.')
      return
    }
    try {
      setLoading(true)
      await register({ name, email, company, password, termsAccepted: accept, privacyAccepted: accept })
      navigate('/dashboard')
    } catch (err) {
      const message = err instanceof Error ? err.message : ''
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
      if (message === 'weak_password') {
        setError('A senha deve ter no mínimo 12 caracteres e conter letra minúscula, letra maiúscula, número e símbolo.')
      } else if (message === 'consent_required') {
        setError('Você precisa aceitar os termos e a política de privacidade para continuar.')
      } else {
        setError('Não foi possível concluir o cadastro.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout title="Crie sua conta empresarial" subtitle="Comece grátis. Sem cartão de crédito.">
      {openModal ? (
        <div
          id="register-legal-modal"
          data-testid={`register-legal-modal-${openModal}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="register-legal-modal-title"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setOpenModal(null)
          }}
        >
          <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-soft">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
              <div className="min-w-0">
                <h3 id="register-legal-modal-title" className="truncate text-base font-semibold text-slate-900">
                  {openModal === 'terms' ? 'Termos de Uso' : 'Política de Privacidade'}
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  {openModal === 'terms'
                    ? 'Leia os termos antes de criar sua conta.'
                    : 'Entenda como tratamos seus dados pessoais.'}
                </p>
              </div>
            </div>
            <div className="max-h-[70vh] space-y-4 overflow-auto px-5 py-4 text-sm leading-relaxed text-slate-700">
              {openModal === 'terms' ? (
                <>
                  <p>
                    Ao criar uma conta, você concorda em usar a plataforma Nexa de forma lícita e em conformidade com as
                    políticas aplicáveis.
                  </p>
                  <p>
                    Você é responsável por manter a confidencialidade das suas credenciais de acesso e por toda atividade
                    realizada na sua conta.
                  </p>
                  <p>
                    Podemos suspender ou encerrar o acesso em caso de violação destes termos, uso abusivo ou tentativa de
                    comprometimento da segurança.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    Tratamos dados pessoais fornecidos por você (como nome, e-mail e empresa) para criação e gestão da
                    conta, autenticação e operação do serviço.
                  </p>
                  <p>
                    Adotamos medidas técnicas e organizacionais para proteger dados pessoais, incluindo controles de
                    acesso, logs de segurança e boas práticas de criptografia.
                  </p>
                  <p>
                    Você pode solicitar atualização, exportação ou exclusão dos seus dados conforme legislação aplicável
                    (LGPD/GDPR), incluindo o direito ao esquecimento.
                  </p>
                </>
              )}
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-4">
              <button
                id="register-legal-modal-close-btn"
                data-testid="register-legal-modal-close-btn"
                type="button"
                className="btn-primary"
                onClick={() => setOpenModal(null)}
              >
                Entendi
              </button>
            </div>
          </div>
        </div>
      ) : null}
      <form
        id="register-form"
        data-testid="register-form"
        onSubmit={onSubmit}
        className="space-y-5"
      >
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="register-name">Nome completo</label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="register-name"
                name="name"
                data-testid="register-name-input"
                className="input pl-10"
                placeholder="Ana Silva"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="register-company">Empresa</label>
            <div className="relative">
              <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="register-company"
                name="company"
                data-testid="register-company-input"
                className="input pl-10"
                placeholder="Nexa Tech Ltda."
                value={company}
                onChange={(e) => setCompany(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div>
          <label className="label" htmlFor="register-email">E-mail corporativo</label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="register-email"
              name="email"
              data-testid="register-email-input"
              type="email"
              autoComplete="email"
              className="input pl-10"
              placeholder="voce@empresa.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="register-password">Senha</label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="register-password"
              name="password"
              data-testid="register-password-input"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              className="input pl-10 pr-10"
              placeholder="Mínimo de 12 + maiúscula/minúscula/número/símbolo"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              id="register-show-password-btn"
              data-testid="register-show-password-btn"
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          {password.length > 0 && (
            <div
              id="register-password-strength"
              data-testid="register-password-strength"
              data-strength={score}
              className="mt-2"
            >
              <div className="flex gap-1">
                {[0, 1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    data-testid={`register-password-strength-bar-${i}`}
                    className={`h-1.5 flex-1 rounded-full transition ${
                      i < score ? strengthColor[score] : 'bg-slate-200'
                    }`}
                  />
                ))}
              </div>
              <p
                data-testid="register-password-strength-label"
                className="mt-1 text-xs text-slate-500"
              >
                Força: {strengthLabel[score]}
              </p>
            </div>
          )}
        </div>

        <label
          htmlFor="register-accept"
          className="flex items-start gap-2 text-sm text-slate-600"
        >
          <input
            id="register-accept"
            name="accept"
            data-testid="register-accept-checkbox"
            type="checkbox"
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            checked={accept}
            onChange={(e) => setAccept(e.target.checked)}
          />
          <span className="min-w-0 flex-1 break-words leading-snug">
            Concordo com os{' '}
            <button
              id="register-open-terms-btn"
              data-testid="register-open-terms-btn"
              type="button"
              className="font-semibold text-brand-600 hover:text-brand-700"
              onClick={() => setOpenModal('terms')}
            >
              Termos de Uso
            </button>{' '}
            e a{' '}
            <button
              id="register-open-privacy-btn"
              data-testid="register-open-privacy-btn"
              type="button"
              className="font-semibold text-brand-600 hover:text-brand-700"
              onClick={() => setOpenModal('privacy')}
            >
              Política de Privacidade
            </button>
            .
          </span>
        </label>

        {error && (
          <div
            id="register-error"
            data-testid="register-error"
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <button
          id="register-submit-btn"
          data-testid="register-submit-btn"
          type="submit"
          className="btn-primary w-full"
          disabled={loading}
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {loading ? 'Criando conta...' : 'Criar conta'}
        </button>

        <p className="text-center text-sm text-slate-600">
          Já possui conta?{' '}
          <Link
            to="/login"
            data-testid="register-login-link"
            className="font-semibold text-brand-600 hover:text-brand-700"
          >
            Fazer login
          </Link>
        </p>
      </form>
    </AuthLayout>
  )
}
