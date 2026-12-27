import { recortarInicioVazio } from '../series';

const serie = (...valores: number[]) => valores.map((valor) => ({ valor }));

describe('recortarInicioVazio', () => {
  it('mantém o mínimo de pontos quando só o último mês tem valor', () => {
    expect(recortarInicioVazio(serie(0, 0, 0, 0, 0, 0, 0, 9), 3)).toEqual(serie(0, 0, 9));
  });

  it('começa no primeiro valor quando há histórico maior que o mínimo', () => {
    expect(recortarInicioVazio(serie(0, 0, 4, 0, 1, 2), 3)).toEqual(serie(4, 0, 1, 2));
  });

  it('série toda zerada devolve só os últimos pontos', () => {
    expect(recortarInicioVazio(serie(0, 0, 0, 0), 2)).toEqual(serie(0, 0));
  });

  it('série menor que o mínimo volta inteira', () => {
    expect(recortarInicioVazio(serie(0, 5), 6)).toEqual(serie(0, 5));
  });
});
