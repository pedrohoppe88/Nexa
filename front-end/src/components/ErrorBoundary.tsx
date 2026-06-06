import { Component, ErrorInfo, ReactNode } from 'react'
import { Home, RefreshCw } from 'lucide-react'
import ErrorScreen from './ErrorScreen'

type Props = { children: ReactNode }
type State = { hasError: boolean }

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Log to console; in prod, plug Sentry or similar here.
    // eslint-disable-next-line no-console
    console.error('UI crashed:', error, info)
  }

  private handleReload = () => {
    window.location.reload()
  }

  private handleHome = () => {
    window.location.assign('/')
  }

  render() {
    if (!this.state.hasError) return this.props.children

    return (
      <ErrorScreen
        code={500}
        title="Sorry, unexpected error"
        subtitle="We are working on fixing the problem. Be back soon."
        actions={
          <>
            <button type="button" className="btn-primary" onClick={this.handleHome}>
              <Home className="h-4 w-4" />
              Ir para o início
            </button>
            <button
              type="button"
              className="btn-ghost border border-slate-200"
              onClick={this.handleReload}
            >
              <RefreshCw className="h-4 w-4" />
              Recarregar
            </button>
          </>
        }
      />
    )
  }
}
