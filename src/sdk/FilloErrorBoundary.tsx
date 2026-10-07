import { Component, type ErrorInfo, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n";

interface Props {
  children: ReactNode;

  onError?: (error: Error, info: ErrorInfo) => void;
}

interface State {
  error: Error | null;
  info: ErrorInfo | null;
}

export class FilloErrorBoundary extends Component<Props, State> {
  state: State = { error: null, info: null };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    this.setState({ info });
    try {
      this.props.onError?.(error, info);
    } catch {

    }
  }

  private reset = () => {
    this.setState({ error: null, info: null });
  };

  render(): ReactNode {
    if (!this.state.error) return this.props.children;
    return <Crashed error={this.state.error} info={this.state.info} onRetry={this.reset} />;
  }
}

function Crashed({
  error,
  info,
  onRetry,
}: {
  error: Error;
  info: ErrorInfo | null;
  onRetry: () => void;
}) {
  const t = useT();
  return (
    <div className="flex h-full min-h-0 flex-col items-center justify-center gap-3 p-8 text-center">
      <p className="text-title font-medium">{t("crash.title")}</p>
      <Button type="button" onClick={onRetry}>
        {t("crash.retry")}
      </Button>

      <details className="mt-2 max-w-full text-left">
        <summary className="cursor-pointer text-micro text-muted-foreground">
          {t("crash.details")}
        </summary>
        <pre className="mt-2 max-h-48 overflow-auto rounded-md border border-border bg-elevated p-3 font-sans text-micro">
          {error.message}
          {info?.componentStack}
        </pre>
      </details>
    </div>
  );
}
