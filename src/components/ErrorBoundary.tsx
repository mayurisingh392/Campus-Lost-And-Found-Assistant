import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed && typeof parsed.error === 'string') {
          friendly = `Archive access issue (${parsed.operationType} on ${parsed.path || 'record'}): ${parsed.error}`;
        }
      } catch {
        // Use raw message
      }

      return (
        <div className="min-h-screen bg-[#16110E] flex items-center justify-center p-6">
          <div className="max-w-md w-full archival-panel rounded-xl p-6">
            <div className="flex items-center gap-3 text-[#E4A09E] mb-3">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h2 className="font-display text-lg font-bold text-[#F3EAD8]">
                An Archival Error Occurred
              </h2>
            </div>
            <p className="text-sm text-[#CBBBA0] leading-relaxed mb-5 break-words">
              {friendly}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#C89D54] text-[#16110E] text-sm font-semibold hover:bg-[#D7AE68] transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Reload Campus Archive
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
