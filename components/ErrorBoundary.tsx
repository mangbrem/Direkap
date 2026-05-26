
import React, { ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends React.Component<any, State> {
  public state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);

    // Auto-reload on chunk load errors (happens when app updates and old chunks are deleted)
    const isChunkError = error.name === 'ChunkLoadError' || 
                         error.message.includes('Loading chunk') || 
                         error.message.includes('Failed to fetch dynamically imported module') ||
                         error.message.includes('import()');
                         
    if (isChunkError) {
      const hasReloaded = sessionStorage.getItem('chunk_error_reloaded');
      if (!hasReloaded) {
        sessionStorage.setItem('chunk_error_reloaded', 'true');
        // Let the new service worker handle it network-first and reload
        window.location.reload();
      }
    }
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center h-screen bg-retro-cream p-6 text-center">
          <div className="w-20 h-20 bg-red-100 border-2 border-retro-black rounded-2xl flex items-center justify-center mb-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
            <i className="fa-solid fa-triangle-exclamation text-4xl text-red-600"></i>
          </div>
          <h1 className="text-2xl font-black uppercase mb-4">Critical Error</h1>
          <p className="text-sm font-medium text-retro-black/70 max-w-md mb-8 bg-white p-4 border-2 border-retro-black rounded-xl">
            {this.state.error?.message || "An unexpected error occurred."}
          </p>
          <div className="text-[10px] text-left bg-black text-white p-4 rounded-lg mb-8 max-w-lg overflow-auto max-h-40 font-mono">
            <p className="text-retro-yellow mb-2">--- System Info ---</p>
            <p>URL: {window.location.href}</p>
            <p>Origin: {window.location.origin}</p>
            <p>Path: {window.location.pathname}</p>
            <p className="text-retro-yellow mt-4 mb-2">--- Error Stack ---</p>
            {this.state.error?.stack}
          </div>
          <div className="flex flex-wrap gap-4 justify-center">
            <button 
              onClick={() => window.location.reload()}
              className="px-8 py-3 bg-retro-indigo text-white font-black uppercase tracking-widest border-2 border-retro-black rounded-xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-none transition-all"
            >
              Reload Application
            </button>
            <button 
              onClick={() => {
                localStorage.clear();
                sessionStorage.clear();
                window.location.href = '/';
              }}
              className="px-8 py-3 bg-retro-rose text-white font-black uppercase tracking-widest border-2 border-retro-black rounded-xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-none transition-all"
            >
              Force Reset
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
