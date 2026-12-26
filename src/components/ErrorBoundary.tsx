import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || '页面渲染出现未知错误',
    };
  }

  componentDidCatch(error: Error): void {
    // Kept concise for production diagnostics
    console.error('ZenPop ErrorBoundary:', error);
  }

  private handleReset = () => {
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch {
      // Ignore storage errors
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="fixed inset-0 flex items-center justify-center bg-slate-950 p-6 text-white">
        <div className="w-full max-w-sm rounded-3xl border border-rose-400/40 bg-slate-900 p-5 text-center shadow-2xl">
          <div className="text-3xl">⚠️</div>
          <h2 className="mt-2 text-base font-black">ZenPop 遇到了一点小问题</h2>
          <p className="mt-2 break-all rounded-xl bg-slate-950/70 p-2.5 text-left text-[11px] text-rose-200">
            {this.state.message}
          </p>
          <div className="mt-4 flex gap-2">
            <button
              onClick={() => window.location.reload()}
              className="flex-1 rounded-xl bg-white/15 py-2.5 text-xs font-bold text-white"
            >
              直接刷新
            </button>
            <button
              onClick={this.handleReset}
              className="flex-1 rounded-xl bg-gradient-to-r from-indigo-500 to-pink-500 py-2.5 text-xs font-black text-white"
            >
              清除缓存并重启
            </button>
          </div>
        </div>
      </div>
    );
  }
}
