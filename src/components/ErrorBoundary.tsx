import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FBF8F3] px-6 text-center text-[#3B2D26]">
          <div className="max-w-md space-y-4">
            <h1 className="font-editorial text-3xl font-medium">
              Babysolecito
            </h1>
            <p className="text-sm text-[#766257]">
              Ocurrió un inconveniente al sincronizar la tienda. Recarga la página para continuar.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl bg-[#3B2D26] px-5 py-2.5 text-sm font-medium text-[#FBF8F3] hover:bg-[#4F3D34] cursor-pointer"
            >
              Recargar página
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
