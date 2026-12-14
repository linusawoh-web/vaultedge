import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    let friendlyDetail = this.state.message;
    try {
      const parsed = JSON.parse(this.state.message) as { error?: string; path?: string; operationType?: string };
      if (parsed.error) {
        friendlyDetail = `${parsed.operationType ?? 'operation'} on ${parsed.path ?? 'database'}: ${parsed.error}`;
      }
    } catch {
      // keep plain message
    }

    return (
      <div className="min-h-screen bg-canvas text-on-surface flex items-center justify-center p-gutter-lg">
        <div className="bg-surface border border-border rounded-md max-w-lg w-full p-gutter-xl flex flex-col gap-gutter-md">
          <div className="flex items-center gap-gutter-sm text-alert-red">
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              error
            </span>
            <h1 className="font-headline text-headline-md text-on-surface">Vault Session Interrupted</h1>
          </div>
          <p className="font-body text-body-sm text-on-surface-muted break-words">{friendlyDetail}</p>
          <div className="flex items-center justify-end gap-gutter-sm pt-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded bg-primary text-on-primary font-label text-label-md hover:opacity-90"
            >
              Reload Webthreeledgerbackup
            </button>
          </div>
        </div>
      </div>
    );
  }
}
