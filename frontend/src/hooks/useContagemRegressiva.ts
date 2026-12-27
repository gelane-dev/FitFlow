import { useCallback, useEffect, useState } from 'react';

/**
 * Segundos restantes até liberar uma ação. Calcula pelo relógio, então continua certo se o app
 * ficar em segundo plano. `inicial = 0` já começa liberado.
 */
export function useContagemRegressiva(inicial: number) {
  const [prazo, setPrazo] = useState(() => ({ fim: Date.now() + inicial * 1000 }));
  const [restante, setRestante] = useState(inicial);

  useEffect(() => {
    const intervalo = setInterval(() => {
      const segundos = Math.max(0, Math.ceil((prazo.fim - Date.now()) / 1000));

      setRestante(segundos);

      if (segundos === 0) {
        clearInterval(intervalo);
      }
    }, 1000);

    return () => clearInterval(intervalo);
  }, [prazo]);

  const reiniciar = useCallback((segundos: number) => {
    setPrazo({ fim: Date.now() + segundos * 1000 });
    setRestante(segundos);
  }, []);

  return { restante, reiniciar };
}
