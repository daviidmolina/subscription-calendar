import { Component, type ReactNode } from 'react';
import { Button } from '@/ui/controls';

/** Aviso a pantalla completa para cuando la aplicación no puede seguir como siempre. */
export function Notice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[440px] flex-col justify-center gap-3 px-6 py-10 [&>p]:pb-4 [&>p]:text-[16px] [&>p]:leading-relaxed [&>p]:text-ink-2">
      <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.035em]">{title}</h1>
      {children}
    </main>
  );
}

/** Si algo falla al pintar, ofrece volver a empezar en lugar de dejar la pantalla en blanco. */
export class Recovery extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Notice title="Algo ha fallado">
        <p>Tus datos siguen guardados. Vuelve a abrir la aplicación para continuar.</p>
        <Button onClick={() => window.location.reload()}>Volver a abrir</Button>
      </Notice>
    );
  }
}
