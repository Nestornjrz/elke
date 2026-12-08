// Datos del negocio y del menú. Para cambiar precios o agregar pizzas, se edita solo este archivo
// (y se sube la VERSION en sw.js para que los celulares reciban el cambio).

export const NEGOCIO = {
  nombre: 'Menú Pizza',
  // Número de WhatsApp que recibe los pedidos, con código de país y sin "+" ni espacios.
  // Ej.: '595981123456'. Si queda vacío, el cliente elige a quién enviarlo en WhatsApp.
  whatsapp: '595986465321',
  // Teléfono para llamar (mismo formato). Si queda vacío no se muestra el botón "Llamar".
  telefono: '',
  // La sección "Acerca de" (quién hizo la app) está lista pero oculta por ahora.
  mostrarAcerca: false,
};

// Cada pizza tiene una o más opciones con su precio (Bordes tiene dos).
export const MENU = [
  {
    id: 'mozzarella',
    nombre: 'Mozzarella',
    icono: '🍅',
    opciones: [
      { id: 'mozzarella', desc: 'Salsa de tomate, mozzarella, aceitunas', precio: 25000 },
    ],
  },
  {
    id: 'pepperoni',
    nombre: 'Pepperoni',
    icono: '🍕',
    opciones: [
      { id: 'pepperoni', desc: 'Salsa de tomate, mozzarella, pepperoni, aceitunas', precio: 30000 },
    ],
  },
  {
    id: 'pollo-katupiri',
    nombre: 'Pollo con Katupiri',
    icono: '🍗',
    opciones: [
      { id: 'pollo-katupiri', desc: 'Salsa de tomate, mozzarella, pollo, katupiri, aceitunas', precio: 40000 },
    ],
  },
  {
    id: 'bacon-pasas',
    nombre: 'Bacon con uva pasas',
    icono: '🥓',
    opciones: [
      { id: 'bacon-pasas', desc: 'Salsa de tomate, mozzarella, bacon, uva pasas, aceitunas', precio: 35000 },
    ],
  },
  {
    id: 'bordes',
    nombre: 'Bordes',
    icono: '🫓',
    opciones: [
      { id: 'bordes-pepperoni', nombre: 'Bordes con pepperoni', etiqueta: 'Con pepperoni', desc: 'Salsa de tomate, mozzarella, pepperoni, aceitunas', precio: 35000 },
      { id: 'bordes-pollo', nombre: 'Bordes con pollo c/katupiri', etiqueta: 'Con pollo c/katupiri', desc: 'Salsa de tomate, mozzarella, pollo c/katupiri, aceitunas', precio: 45000 },
    ],
  },
  {
    id: 'cuatro-quesos',
    nombre: 'Cuatro quesos',
    icono: '🧀',
    opciones: [
      { id: 'cuatro-quesos', desc: 'Salsa de tomate, mozzarella, queso sardo, parmesano y queso azul', precio: 35000 },
    ],
  },
];

// Todas las opciones en una lista, cada una con el nombre con que aparece en el pedido.
export const OPCIONES = MENU.flatMap((p) => p.opciones.map((o) => ({
  ...o,
  pizza: p.id,
  nombre: o.nombre || p.nombre,
  icono: p.icono,
})));

export function fmtGs(n) {
  return `Gs. ${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}
