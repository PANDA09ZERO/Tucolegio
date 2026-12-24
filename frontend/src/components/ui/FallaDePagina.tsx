import { Component, ReactNode } from 'react';
import { ErrorCarga } from './KipuCargando';

/** Si una página no se pudo descargar (sin internet o recién actualizada) o falló al dibujarse, evita la pantalla en blanco. */
export default class FallaDePagina extends Component<{ children: ReactNode }, { fallo: boolean }> {
  state = { fallo: false };
  static getDerivedStateFromError() {
    return { fallo: true };
  }
  render() {
    if (!this.state.fallo) return this.props.children;
    return (
      <ErrorCarga
        detalle="No se pudo abrir esta página. Vuelve a intentar."
        onReintentar={() => window.location.reload()}
      />
    );
  }
}
