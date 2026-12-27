/** Google Identity Services (web): https://developers.google.com/identity/gsi/web/reference/js-reference */
export interface IdentidadeGoogle {
  initialize: (opcoes: {
    client_id: string;
    callback: (resposta: { credential?: string }) => void;
  }) => void;
  renderButton: (elemento: HTMLElement, opcoes: Record<string, string | number>) => void;
  disableAutoSelect: () => void;
}

const URL_SCRIPT = 'https://accounts.google.com/gsi/client';

let carregamento: Promise<IdentidadeGoogle> | null = null;

export function identidadeCarregada(): IdentidadeGoogle | undefined {
  return (window as unknown as { google?: { accounts?: { id?: IdentidadeGoogle } } }).google
    ?.accounts?.id;
}

export function carregarIdentidadeGoogle(): Promise<IdentidadeGoogle> {
  carregamento ??= new Promise((resolver, rejeitar) => {
    const script = document.createElement('script');

    script.src = URL_SCRIPT;
    script.async = true;
    script.onload = () => {
      const identidade = identidadeCarregada();

      if (identidade) {
        resolver(identidade);
      } else {
        rejeitar(new Error('Google Identity Services indisponível'));
      }
    };
    script.onerror = () => {
      carregamento = null;
      script.remove();
      rejeitar(new Error('Falha ao carregar o Google Identity Services'));
    };
    document.head.appendChild(script);
  });

  return carregamento;
}
