import { Component, type ReactNode } from "react";
import { warnOnce } from "./assetManifest";

interface ModelBoundaryProps {
  /** The asset's name, for the one warning. */
  name: string;
  /** Drawn instead of the children if one of them throws (a bad download, a decode error). */
  fallback: ReactNode;
  /** Called once when the children threw. */
  onFail?: () => void;
  children: ReactNode;
}

interface ModelBoundaryState {
  failed: boolean;
}

/** Keeps a broken model from taking the scene down: the fallback shows and one warning is logged. */
export class ModelBoundary extends Component<ModelBoundaryProps, ModelBoundaryState> {
  override state: ModelBoundaryState = { failed: false };

  static getDerivedStateFromError(): ModelBoundaryState {
    return { failed: true };
  }

  override componentDidCatch(error: unknown): void {
    const reason = error instanceof Error ? error.message : String(error);
    warnOnce(
      `fail:${this.props.name}`,
      `${this.props.name} could not be shown (${reason}), using the grey-box`,
    );
    this.props.onFail?.();
  }

  override render(): ReactNode {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
