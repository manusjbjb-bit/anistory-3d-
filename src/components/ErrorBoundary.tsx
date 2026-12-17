import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  /** Called when the user taps the fallback close button. */
  onClose?: () => void;
  /** Khmer label of the surface being guarded, e.g. «ប្លង់ផលិតកម្ម». */
  label?: string;
  /** When this value changes, a caught error is cleared (e.g. modal reopen). */
  resetKey?: unknown;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * A modal crash must never black-screen the whole app (2026-12-18 retest:
 * tapping the cast-bar chip left a persistent black screen). The fallback
 * keeps the editor alive behind it and offers a close button.
 */
export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[Khmer3D] UI error boundary caught:', error, info.componentStack);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div
        role="alertdialog"
        aria-label="មានបញ្ហាក្នុងផ្ទាំងនេះ"
        className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4"
      >
        <div className="w-full max-w-sm rounded-xl border border-rose-400/40 bg-[#14141B] p-5 text-center space-y-3">
          <div className="text-base font-semibold text-white">
            ផ្ទាំង{this.props.label || ''}មានបញ្ហាបច្ចេកទេស
          </div>
          <p className="text-sm text-zinc-300 leading-relaxed">
            គម្រោងរបស់បងនៅដដែល មិនបាត់ទេ។ សូមបិទផ្ទាំងនេះ ហើយបើកម្តងទៀត។
          </p>
          <button
            type="button"
            onClick={() => {
              this.setState({ error: null });
              this.props.onClose?.();
            }}
            className="min-h-[44px] px-5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold cursor-pointer"
          >
            បិទផ្ទាំងនេះ
          </button>
        </div>
      </div>
    );
  }
}
