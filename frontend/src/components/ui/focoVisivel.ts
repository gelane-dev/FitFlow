import { Platform } from 'react-native';

import { cores } from '@/theme';

const ATRIBUTO = 'data-foco-visivel';

/**
 * Para `TextInput` cujo contêiner já muda a borda no foco: tira o contorno do navegador, que na web
 * aparecia como um segundo retângulo dentro do campo. `outlineWidth: 0` não basta (`outline: auto`).
 */
export const semContornoWeb = (Platform.OS === 'web' ? { outlineStyle: 'none' } : {}) as object;

/**
 * Web: anel amarelo em quem recebe foco pelo teclado (`:focus-visible`), porque o contorno padrão do
 * navegador quase some no fundo escuro. Clique com o mouse não desenha nada. No app nativo não faz nada.
 */
export function instalarFocoVisivel(): void {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  if (document.head.querySelector(`style[${ATRIBUTO}]`)) return;

  const estilo = document.createElement('style');

  estilo.setAttribute(ATRIBUTO, 'true');
  estilo.textContent = `button:focus-visible, [role="button"]:focus-visible, [role="radio"]:focus-visible, [role="group"]:focus-visible, [role="tab"]:focus-visible, a:focus-visible { outline: 2px solid ${cores.primaria} !important; outline-offset: 2px; }`;
  document.head.appendChild(estilo);
}
