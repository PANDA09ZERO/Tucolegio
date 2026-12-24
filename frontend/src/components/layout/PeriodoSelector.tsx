import { usePeriodo } from '../../context/PeriodoContext';

export default function PeriodoSelector() {
  const { periodos, periodoId, setPeriodoId, periodo, todos } = usePeriodo();

  return (
    <>
      <select
        aria-label="Periodo académico de consulta"
        className="input-field sm:w-auto sm:max-w-[16rem]"
        value={periodoId}
        onChange={(e) => setPeriodoId(e.target.value)}
      >
        <option value="">Todos los periodos</option>
        {periodos.map((p) => (
          <option key={p.id} value={p.id}>
            {p.nombre}
            {p.activo ? ', vigente' : ', histórico'}
          </option>
        ))}
      </select>
      <span className="sr-only">
        {todos ? 'Consultando todos los periodos' : `Consultando el periodo ${periodo?.nombre}`}
      </span>
    </>
  );
}
