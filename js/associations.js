/* Asociaciones de ejemplo de Surco. El agricultor puede añadir, editar o eliminar las suyas desde el catálogo. */
export const BUILTIN_ASSOCIATIONS = [
  {
    id: 'assoc-tomate-albahaca',
    cropA: 'tomate',
    cropB: 'albahaca',
    type: 'good',
    notes: 'La albahaca ayuda a repeler plagas y acompaña bien al tomate.',
  },
  {
    id: 'assoc-zanahoria-cebolla',
    cropA: 'zanahoria',
    cropB: 'cebolla',
    type: 'good',
    notes: 'Se complementan en el espacio y ayudan a reducir plagas.',
  },
  {
    id: 'assoc-lechuga-rabano',
    cropA: 'lechuga',
    cropB: 'rabano',
    type: 'good',
    notes: 'El rábano crece rápido y ocupa los huecos entre lechugas.',
  },
  {
    id: 'assoc-patata-tomate',
    cropA: 'patata',
    cropB: 'tomate',
    type: 'bad',
    notes: 'Son de la misma familia y comparten enfermedades del suelo.',
  },
  {
    id: 'assoc-cebolla-judia',
    cropA: 'cebolla',
    cropB: 'judia',
    type: 'bad',
    notes: 'La cebolla y la judía suelen considerarse malas compañeras; conviene separarlas.',
  },
];
