/**
 * Tira os meses vazios do começo de uma série mensal: com pouco histórico, onze zeros espremem
 * o único valor que importa. Mantém pelo menos `minimo` pontos para a tendência continuar legível.
 */
export function recortarInicioVazio<T extends { valor: number }>(itens: T[], minimo = 6): T[] {
  const primeiro = itens.findIndex((item) => item.valor !== 0);
  const ultimoInicio = Math.max(0, itens.length - minimo);

  return itens.slice(primeiro < 0 ? ultimoInicio : Math.min(primeiro, ultimoInicio));
}
