import { Component, type ReactNode } from 'react'

/** Keeps one broken page from blanking the whole app; navigation stays usable. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div role="alert" className="flex flex-col items-start gap-2 rounded-md bg-red-50 p-4 text-red-800 dark:bg-red-950 dark:text-red-200">
        <p className="font-semibold">Hier ist etwas schiefgegangen.</p>
        <p className="text-sm">{this.state.error.message}</p>
        <button onClick={() => window.location.reload()} className="rounded-md bg-red-700 px-3 py-1.5 text-sm text-white">
          Neu laden
        </button>
      </div>
    )
  }
}
