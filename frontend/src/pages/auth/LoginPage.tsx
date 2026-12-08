import { useState, type FormEvent } from 'react'
import { Eye, EyeOff, LockKeyhole, Mail, ShoppingBag } from 'lucide-react'
import clsx from 'clsx'
import { useAuth } from '../../auth/AuthContext'
import { toApiError } from '../../api/client'
import { Alert, Spinner } from '../../components/ui'
import { Shuffle } from '../../components/Shuffle'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function LoginPage() {
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [touched, setTouched] = useState({ email: false, password: false })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const emailError = !email.trim() ? 'Enter your email address.' : !EMAIL_RE.test(email.trim()) ? 'Enter a valid email address.' : ''
  const passwordError = !password ? 'Enter your password.' : ''

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setTouched({ email: true, password: true })
    setError(null)
    if (emailError || passwordError) return
    setSubmitting(true)
    try {
      await login(email.trim(), password)   // PublicRoute redirects to the role dashboard once authenticated
    } catch (err) {
      const apiErr = toApiError(err)
      setError(
        apiErr.status === 401
          ? 'We could not sign you in. Check your email and password, or contact your administrator if your account may be disabled.'
          : apiErr.message,
      )
      setPassword('')
      setSubmitting(false)
    }
  }

  return (
    <div className="grid min-h-screen bg-[#DDE3E8] lg:grid-cols-2">
      <aside className="relative hidden items-center justify-center overflow-hidden bg-[#3A0F34] p-12 lg:flex">
        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#52154B]/40 blur-3xl" aria-hidden />
        <div className="absolute -bottom-32 -left-16 h-80 w-80 rounded-full bg-[#1A0518]/60 blur-3xl" aria-hidden />
        <div className="relative flex items-center gap-5">
          <span className="rounded-3xl bg-[#52154B] p-4 text-[#DDE3E8] shadow-2xl shadow-black/30 ring-1 ring-[#DDE3E8]/20">
            <ShoppingBag className="h-12 w-12" aria-hidden />
          </span>
          <div className="inline-flex flex-col items-start leading-none select-none">
            <Shuffle
              text="PROCURE"
              tag="span"
              className="shuffle-flex text-5xl font-black tracking-tight text-[#DDE3E8]"
              color="#DDE3E8"
              shuffleDirection="right"
              duration={0.35}
              stagger={0.03}
              triggerOnHover={true}
              triggerParent={true}
              respectReducedMotion={true}
            />
            <Shuffle
              text="HUB"
              tag="span"
              className="shuffle-justify-between text-5xl font-black text-[#DDE3E8] mt-1.5"
              color="#DDE3E8"
              shuffleDirection="right"
              duration={0.35}
              stagger={0.03}
              triggerOnHover={true}
              triggerParent={true}
              respectReducedMotion={true}
            />
          </div>
        </div>
      </aside>

      <main className="flex items-center justify-center bg-[#DDE3E8] px-4 py-10 sm:px-8">
        <div className="w-full max-w-md animate-fade-in">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="rounded-xl bg-[#3A0F34] p-2.5 text-[#DDE3E8]"><ShoppingBag className="h-6 w-6" aria-hidden /></span>
            <span className="text-xl font-bold text-[#3A0F34]">ProcureHub</span>
          </div>
          <div className="card border border-[#CAD4DC] bg-[#DDE3E8] p-6 sm:p-8">
            <h1 className="text-2xl font-bold tracking-tight text-[#3A0F34]">Sign in</h1>
            <p className="mt-1 text-sm text-[#4D5D69]">Use your work email and password. You will be taken to the workspace assigned to your account.</p>

            {error && <Alert tone="error" className="mt-5">{error}</Alert>}

            <form onSubmit={onSubmit} noValidate className="mt-6 space-y-5">
              <div>
                <label htmlFor="email" className="label text-[#2D0D28]">Email address</label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-300" aria-hidden />
                  <input id="email" name="email" type="email" autoComplete="username" autoFocus maxLength={254}
                    className={clsx('input pl-9', touched.email && emailError && 'input-error')}
                    placeholder="you@company.com" value={email}
                    onChange={(e) => setEmail(e.target.value)} onBlur={() => setTouched((t) => ({ ...t, email: true }))}
                    aria-invalid={touched.email && !!emailError} aria-describedby={touched.email && emailError ? 'email-error' : undefined} />
                </div>
                {touched.email && emailError && <p id="email-error" className="mt-1 text-xs font-medium text-red-600">{emailError}</p>}
              </div>

              <div>
                <label htmlFor="password" className="label text-[#2D0D28]">Password</label>
                <div className="relative">
                  <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-300" aria-hidden />
                  <input id="password" name="password" type={show ? 'text' : 'password'} autoComplete="current-password" maxLength={128}
                    className={clsx('input pl-9 pr-10', touched.password && passwordError && 'input-error')}
                    placeholder="Enter your password" value={password}
                    onChange={(e) => setPassword(e.target.value)} onBlur={() => setTouched((t) => ({ ...t, password: true }))}
                    aria-invalid={touched.password && !!passwordError} aria-describedby={touched.password && passwordError ? 'password-error' : undefined} />
                  <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-navy-400 hover:bg-[#CAD4DC] hover:text-[#3A0F34]">
                    {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {touched.password && passwordError && <p id="password-error" className="mt-1 text-xs font-medium text-red-600">{passwordError}</p>}
              </div>

              <button type="submit" className="btn-primary w-full py-2.5" disabled={submitting}>
                {submitting ? <><Spinner /> Signing in...</> : 'Sign in'}
              </button>
            </form>

            <div className="mt-6 rounded-xl border border-[#CAD4DC] bg-[#CAD4DC]/40 p-3.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#4D5D69] mb-2.5">
                Quick 1-Click Sign-In (Demo Roles):
              </p>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {[
                  { role: 'Requester', email: 'requester@procurement.local' },
                  { role: 'Approver', email: 'approver@procurement.local' },
                  { role: 'Procurement', email: 'procurement@procurement.local' },
                  { role: 'Finance', email: 'finance@procurement.local' },
                  { role: 'Admin', email: 'dev-admin@procurement.local' },
                  { role: 'Supplier', email: 'supplier@procurement.local' },
                ].map((acc) => (
                  <button
                    key={acc.role}
                    type="button"
                    onClick={() => {
                      setEmail(acc.email)
                      setPassword('Password#2026!')
                      setError(null)
                      setTouched({ email: false, password: false })
                    }}
                    className="rounded-lg border border-[#CAD4DC] bg-[#DDE3E8] px-2.5 py-1.5 text-xs font-medium text-[#3A0F34] shadow-sm hover:border-[#3A0F34] hover:bg-[#3A0F34] hover:text-[#DDE3E8] transition active:scale-95 text-center"
                  >
                    {acc.role}
                  </button>
                ))}
              </div>
            </div>

            <p className="mt-4 text-center text-xs text-[#4D5D69]">Default password for demo accounts is <code className="font-mono font-medium text-[#3A0F34] bg-[#CAD4DC] px-1 py-0.5 rounded">Password#2026!</code></p>
          </div>
        </div>
      </main>
    </div>
  )
}
