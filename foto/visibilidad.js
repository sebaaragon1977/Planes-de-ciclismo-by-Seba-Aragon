// El modo Real puede retirarse en cualquier cuadro (Estándar, carga, VR o fallo).
// Conserva la visibilidad anterior incluso cuando otras capas ya estaban ocultas.
export function crearVisibilidad(propios) {
  const ocultos = new Map();
  for (const o of propios) o.visible = false;
  return {
    ocultar(o) {
      if (!o) return;
      if (!ocultos.has(o)) ocultos.set(o, o.visible);
      o.visible = false;
    },
    restaurar(o) {
      if (ocultos.has(o)) {
        o.visible = ocultos.get(o);
        ocultos.delete(o);
      }
    },
    apagar() {
      for (const o of propios) o.visible = false;
      for (const [o, visible] of ocultos) o.visible = visible;
      ocultos.clear();
    }
  };
}
