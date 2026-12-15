// ─────────────────────────────────────────────────────────────
// CARTA DE DELACREM: secciones, productos, opciones y precios.
// Basada en "DelaCrem – Resumen de productos (borrador)". No es la carta oficial.
//
// Cómo editar:
//  - precio: número en pesos (ej. 2400) o null si está por confirmar (se muestra "Consultar").
//  - precioDesde: true para mostrar "desde $X".
//  - foto: nombre de la imagen en public/img (sin "-480.webp").
//  - Los "armadores" (soft, artesanal, waffle) se editan más abajo, en `armadores`.
//    Lo marcado con "por confirmar" no aparece en el borrador: revisar con el local.
// ─────────────────────────────────────────────────────────────

// Secciones en el orden en que aparecen. tipo 'armador' = se arma a gusto; 'tarjetas' = productos fijos.
export const categorias = [
  { id: 'soft', nombre: 'Helado soft', corto: 'Soft', frase: 'Suave y cremoso', tipo: 'armador', foto: 'soft-mixto' },
  { id: 'artesanal', nombre: 'Helado artesanal', corto: 'Artesanal', frase: 'De la vitrina', tipo: 'armador', foto: 'p-helado-artesanal' },
  { id: 'waffles', nombre: 'Arma tu waffle', corto: 'Waffles', frase: 'Recién hecho, en cono', tipo: 'armador', foto: 'p-waffle-cono' },
  { id: 'copas', nombre: 'Copas y batidos', corto: 'Copas', frase: 'Para compartir… o no', tipo: 'tarjetas', foto: 'p-copa-clasica' },
  { id: 'pasteleria', nombre: 'Tortas y pastelería', corto: 'Pastelería', frase: 'Del día, artesanales', tipo: 'tarjetas', foto: 'p-tortas-dia' },
  { id: 'bebidas', nombre: 'Bebidas', corto: 'Bebidas', frase: 'Café, chocolate y más', tipo: 'tarjetas', foto: 'p-cafe' },
];

// Productos fijos (sin decisiones): se muestran en tarjetas.
export const productos = [
  // Copas, batidos y especiales
  { id: 'cono-banado', categoria: 'copas', nombre: 'Cono bañado en chocolate', foto: 'p-cono-banado', descripcion: 'Tu helado cubierto con chocolate.', precio: null },
  { id: 'copa-clasica', categoria: 'copas', nombre: 'Copa de helado clásica', foto: 'p-copa-clasica', descripcion: 'Bolas de helado, crema, salsa de chocolate, mostacillas y galleta waffle.', precio: null },
  { id: 'copa-fruta', categoria: 'copas', nombre: 'Copa de helado con fruta', foto: 'p-copa-fruta', descripcion: 'Helado, trozos de fruta, crema, chocolate y waffle.', precio: null },
  { id: 'copa-confites', categoria: 'copas', nombre: 'Copa con confites', foto: 'p-copa-confites', descripcion: 'Helado, crema, chocolate, confites de colores y barquillo.', precio: null },
  { id: 'banana-split', categoria: 'copas', nombre: 'Banana split', foto: 'p-banana-split', descripcion: 'Plátano, tres bolas de helado, crema, chocolate y barquillos.', precio: null },
  { id: 'batido', categoria: 'copas', nombre: 'Batidos y copas heladas', foto: 'p-batidos', descripcion: 'Con salsa de frutilla o de manjar, crema, guinda y waffle.', precio: null },

  // Tortas y pastelería
  { id: 'torta-helado', categoria: 'pasteleria', nombre: 'Torta con helado', foto: 'p-torta-helado', descripcion: 'Porción de torta de frutilla, bola de helado, crema y waffle.', precio: null },
  { id: 'tortas-dia', categoria: 'pasteleria', nombre: 'Tortas del día', foto: 'p-tortas-dia', descripcion: 'Mil hojas, merengue, frutos rojos, cheesecakes, maracuyá, manjar y más.', precio: null },
  { id: 'donas', categoria: 'pasteleria', nombre: 'Donas', foto: 'p-donas', descripcion: 'Glaseado rosado, chocolate y otras variedades.', precio: null },
  { id: 'berlines', categoria: 'pasteleria', nombre: 'Berlines', foto: 'p-berlines', descripcion: 'De la vitrina del día.', precio: null },
  { id: 'croissants', categoria: 'pasteleria', nombre: 'Croissants', foto: 'p-croissants', descripcion: 'Croissants o medialunas.', precio: null },
  { id: 'muffins', categoria: 'pasteleria', nombre: 'Muffins de chocolate', foto: 'p-muffins', descripcion: 'De la vitrina del día.', precio: null },

  // Bebidas
  { id: 'cafe', categoria: 'bebidas', nombre: 'Café', foto: 'p-cafe', descripcion: 'Café Mokador en varios tamaños.', precio: null },
  { id: 'chocolate', categoria: 'bebidas', nombre: 'Chocolate caliente', foto: 'p-chocolate', descripcion: 'Para acompañar tu antojo.', precio: null },
  { id: 'te', categoria: 'bebidas', nombre: 'Té', foto: 'p-te', descripcion: 'En taza o tetera.', precio: null },
  { id: 'bebida-lata', categoria: 'bebidas', nombre: 'Bebidas en lata', foto: 'p-bebidas', descripcion: 'Fanta en lata.', precio: null },
  { id: 'agua', categoria: 'bebidas', nombre: 'Agua embotellada', foto: 'p-agua', descripcion: 'Para refrescarte.', precio: null },
];

// Sabores de la vitrina (la foto tiene poca resolución; hay cerca de 18, por confirmar).
// foto: bola real recortada (public/img/bolas). Sin foto se muestra un marcador "Foto pendiente" (ver PENDIENTES.md).
// tono: [sombra, medio, luz] → solo para los circulitos de los botones.
export const sabores = [
  { id: 'pistacho', nombre: 'Pistacho', foto: 'bolas/pistacho', tono: ['#4E6A1C', '#A3C255', '#EAF4C4'] },
  { id: 'frutilla', nombre: 'Frutilla', foto: 'bolas/frutilla', tono: ['#9A2C45', '#EC8BA3', '#FFE1E8'] },
  { id: 'arandano', nombre: 'Arándano', foto: 'bolas/arandano', tono: ['#3E2A5C', '#8E74B4', '#E2D6F2'] },
  { id: 'manjar-nuez', nombre: 'Manjar nuez', foto: 'bolas/manjar-nuez', tono: ['#6A3E16', '#C38A4C', '#F4DDBA'] },
  { id: 'cola-de-mono', nombre: 'Cola de mono', foto: 'bolas/cola-de-mono', tono: ['#6E4E2E', '#C7A57E', '#F5E8D5'] },
  { id: 'chirimoya-naranja', nombre: 'Chirimoya naranja', foto: 'bolas/chirimoya-naranja', tono: ['#9C6420', '#EBBE6E', '#FFF1D2'] },
  { id: 'pina', nombre: 'Piña', foto: 'bolas/pina', tono: ['#9A7C1C', '#EDD46A', '#FFF7CF'] },
  { id: 'melon', nombre: 'Melón', foto: 'bolas/melon', tono: ['#A85418', '#F4A55E', '#FFE6C8'] },
  { id: 'selva-negra', nombre: 'Selva negra', foto: 'bolas/selva-negra', tono: ['#26130C', '#64392A', '#B88B74'] },
  { id: 'yogurt-frambuesa', nombre: 'Yogurt frambuesa', foto: 'bolas/yogurt-frambuesa', tono: ['#93355A', '#E79CBA', '#FFE8F0'] },
];

// ─── Armadores ───────────────────────────────────────────────
export const armadores = {
  soft: {
    nombre: 'Helado soft',
    descripcion: 'Suave y cremoso, en cono.',
    precio: null,
    sabores: [
      { id: 'mixto', nombre: 'Mixto', detalle: 'Vainilla y chocolate', foto: 'soft-mixto', fondo: '#EEDACB' },
      { id: 'vainilla', nombre: 'Vainilla', detalle: 'El clásico', foto: 'soft-vainilla', fondo: '#F6E6C4' },
      { id: 'chocolate', nombre: 'Chocolate', detalle: 'Intenso', foto: 'soft-chocolate', fondo: '#E3CBB9' },
    ],
  },

  artesanal: {
    nombre: 'Helado artesanal',
    descripcion: 'En cono, con los sabores de la vitrina.',
    tamanos: [
      { bolas: 1, precio: 1900 },
      { bolas: 2, precio: 2400 },
      { bolas: 3, precio: 2900 },
    ],
    // por confirmar: salsas y toppings para el helado artesanal (precio de cada extra).
    salsas: [
      { id: 'salsa-chocolate', nombre: 'Chocolate', color: '#3B1E12', brillo: '#8A5236' },
      { id: 'salsa-manjar', nombre: 'Manjar', color: '#A9651C', brillo: '#E8B163' },
      { id: 'salsa-frutilla', nombre: 'Frutilla', color: '#B5122E', brillo: '#F0627A' },
    ],
    toppings: [
      { id: 'mostacillas', nombre: 'Mostacillas' },
      { id: 'nueces', nombre: 'Nueces' },
      { id: 'chocolate-blanco', nombre: 'Chocolate blanco y frambuesa' },
    ],
  },

  waffle: {
    nombre: 'Waffle en cono',
    descripcion: 'Recién hecho. Elige lo que lleva.',
    precio: null,
    frutas: [
      { id: 'frutilla', nombre: 'Frutilla' },
      { id: 'platano', nombre: 'Plátano' },
    ],
    // "crema o helado": se elige uno de los dos.
    cremoso: [
      { id: 'crema', nombre: 'Crema' },
      { id: 'helado', nombre: 'Helado' },
    ],
    extras: [
      { id: 'salsa-chocolate', nombre: 'Salsa de chocolate' },
      { id: 'mostacillas', nombre: 'Mostacillas' },
    ],
  },
};

export const formatoPrecio = (p) =>
  p == null ? 'Consultar' : p.toLocaleString('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 });

export const precioProducto = (p) => (p.precio == null ? 'Consultar precio' : `${p.precioDesde ? 'desde ' : ''}${formatoPrecio(p.precio)}`);

// Junta una lista en español: "a, b y c".
export const enLista = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`);
