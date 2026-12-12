import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected application error occurred.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('GrowBizAI ErrorBoundary caught error:', error, errorInfo);
  }

  private handleReload = () => {
    this.setState({ hasError: false, message: '' });
    window.location.href = '/';
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#06132E] text-[#94A3B8] flex items-center justify-center px-6">
          <div className="max-w-lg w-full glass-card rounded-xl p-8">
            <div className="flex items-center gap-3 text-[#F59E0B] mb-4">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h1 className="text-lg font-semibold text-white">Application Error</h1>
            </div>
            <p className="text-sm text-[#94A3B8] leading-relaxed mb-6">
              Something interrupted the current operation. Please return to the home view and retry.
            </p>
            <div className="bg-[#051028]/90 border border-slate-800 rounded-lg p-3 mb-6 font-mono text-xs text-[#94A3B8] break-words max-h-36 overflow-auto">
              {this.state.message}
            </div>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium btn-primary-glow rounded-lg whitespace-nowrap"
            >
              <RefreshCw className="w-4 h-4" />
              Return Home
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
