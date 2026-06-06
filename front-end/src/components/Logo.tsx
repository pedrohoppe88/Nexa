type Props = { className?: string; variant?: 'light' | 'dark' }

export default function Logo({ className = '', variant = 'dark' }: Props) {
  const textColor = variant === 'light' ? 'text-white' : 'text-slate-900'
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-800 text-white shadow-soft">
        <svg viewBox="0 0 32 32" className="h-5 w-5">
          <path d="M9 22V10h2.5l9 8.5V10H23v12h-2.5l-9-8.5V22z" fill="currentColor" />
        </svg>
      </div>
      <span className={`text-lg font-extrabold tracking-tight ${textColor}`}>
        Nexa<span className="text-brand-500">.</span>
      </span>
    </div>
  )
}
