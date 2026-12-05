/**
 * Instante do request. Páginas do dashboard são dinâmicas (dados por
 * request), então "agora" é um dado do request, não impureza de render —
 * centralizado aqui para as regras puras (temperatura, vencido, parado há X
 * dias) receberem `now` por parâmetro.
 */
export function requestTime(): number {
  return Date.now();
}
