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
//
// PARA AGREGAR UN SABOR basta una línea con su color; no se necesita ninguna foto:
//   { id: 'menta', nombre: 'Menta', color: '#A8DCC0', trozos: { color: '#3A2016', cantidad: 0.6 } },
//  - color: el color del helado a media luz. Las sombras y las luces se calculan solas.
//  - trozos (opcional): pedazos grandes (nuez, fruta, chocolate). cantidad va de 0 a 1.
//  - motas (opcional): color de los pedacitos chicos.
// Los 10 primeros no llevan `color`: usan los tonos medidos en sus fotos (tonosHelado.json).
// foto: solo respaldo para equipos sin WebGL2. tono: circulito del botón (si falta, sale del color).
export const sabores = [
  { id: 'pistacho', nombre: 'Pistacho', foto: 'bolas/pistacho', trozos: { color: '#CDB050', cantidad: 1 }, motas: '#7A3B4C', tono: ['#4E6A1C', '#A3C255', '#EAF4C4'] },
  { id: 'frutilla', nombre: 'Frutilla', foto: 'bolas/frutilla', motas: '#B8283C', tono: ['#9A2C45', '#EC8BA3', '#FFE1E8'] },
  { id: 'arandano', nombre: 'Arándano', foto: 'bolas/arandano', trozos: { color: '#2E2745', cantidad: 0.6 }, motas: '#3A2340', tono: ['#3E2A5C', '#8E74B4', '#E2D6F2'] },
  { id: 'manjar-nuez', nombre: 'Manjar nuez', foto: 'bolas/manjar-nuez', trozos: { color: '#CFA878', cantidad: 0.65 }, tono: ['#6A3E16', '#C38A4C', '#F4DDBA'] },
  { id: 'cola-de-mono', nombre: 'Cola de mono', foto: 'bolas/cola-de-mono', trozos: { color: '#C98F5E', cantidad: 0.3 }, tono: ['#6E4E2E', '#C7A57E', '#F5E8D5'] },
  { id: 'chirimoya-naranja', nombre: 'Chirimoya naranja', foto: 'bolas/chirimoya-naranja', trozos: { color: '#F0A04E', cantidad: 0.45 }, tono: ['#9C6420', '#EBBE6E', '#FFF1D2'] },
  { id: 'pina', nombre: 'Piña', foto: 'bolas/pina', tono: ['#9A7C1C', '#EDD46A', '#FFF7CF'] },
  { id: 'melon', nombre: 'Melón', foto: 'bolas/melon', trozos: { color: '#F2A056', cantidad: 0.5 }, tono: ['#A85418', '#F4A55E', '#FFE6C8'] },
  { id: 'selva-negra', nombre: 'Selva negra', foto: 'bolas/selva-negra', trozos: { color: '#2A1512', cantidad: 0.75 }, tono: ['#26130C', '#64392A', '#B88B74'] },
  { id: 'yogurt-frambuesa', nombre: 'Yogurt frambuesa', foto: 'bolas/yogurt-frambuesa', trozos: { color: '#B92C4C', cantidad: 0.4 }, motas: '#C03A58', tono: ['#93355A', '#E79CBA', '#FFE8F0'] },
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
    //
    // PARA AGREGAR UNA SALSA basta su color:  { id: 'salsa-maracuya', nombre: 'Maracuyá', color: '#E0A010' },
    //  - forma (opcional): figura del chorreado: 'salsa-chocolate', 'salsa-manjar' o 'salsa-frutilla'.
    //  - icono: true solo si existe public/img/capas/icono-<id>.webp; si no, el botón muestra una gota de ese color.
    salsas: [
      { id: 'salsa-chocolate', nombre: 'Chocolate', color: '#43200F', icono: true },
      { id: 'salsa-manjar', nombre: 'Manjar', color: '#C4691C', icono: true },
      { id: 'salsa-frutilla', nombre: 'Frutilla', color: '#C4142C', icono: true },
    ],
    // Cada topping es una mezcla de piezas 3D. molde: los de blender/toppings.py. n: cuántas. tam: tamaño [mín, máx].
    // zona: 'cima', 'frente' o 'falda'. tinte (opcional): un color o una lista. hunde: cuánto asoma (0 a 1).
    toppings: [
      {
        id: 'mostacillas', nombre: 'Mostacillas', icono: true, brillo: 0.55,
        piezas: [
          { molde: 'rizo', n: 3, tam: [44, 54], zona: 'cima', tinte: '#5A3220', hunde: 0.45 },
          { molde: 'mostacilla', n: 34, tam: [25, 29], zona: 'cima', hunde: 0.22, tinte: ['#F2C21A', '#EE4F9B', '#2585CF', '#F4F1EC', '#F07A1C', '#2E9A4B', '#D8242F', '#7C5BB5'] },
          { molde: 'mostacilla', n: 12, tam: [25, 29], zona: 'frente', hunde: 0.2, tinte: ['#EE4F9B', '#F2C21A', '#F4F1EC', '#2585CF', '#F07A1C', '#2E9A4B'] },
          { molde: 'lasca', n: 14, tam: [14, 26], zona: 'cima', tinte: '#5A3220' },
          { molde: 'lasca', n: 6, tam: [14, 24], zona: 'frente', tinte: '#5A3220' },
          { molde: 'galleta', n: 7, tam: [18, 32], zona: 'cima' },
          { molde: 'galleta', n: 6, tam: [9, 20], zona: 'falda' },
        ],
      },
      {
        id: 'nueces', nombre: 'Nueces', icono: true, brillo: 0.3,
        piezas: [
          { molde: 'almendra', n: 5, tam: [44, 54], zona: 'cima', hunde: 0.42 },
          { molde: 'almendra2', n: 4, tam: [40, 50], zona: 'cima', hunde: 0.42 },
          { molde: 'caramelizada', n: 4, tam: [28, 42], zona: 'cima', hunde: 0.4 },
          { molde: 'nuez', n: 14, tam: [20, 36], zona: 'cima' },
          { molde: 'nuez2', n: 12, tam: [14, 28], zona: 'cima' },
          { molde: 'nuez', n: 26, tam: [5, 13], zona: 'cima' },
          { molde: 'nuez2', n: 8, tam: [10, 24], zona: 'frente' },
          { molde: 'nuez', n: 14, tam: [5, 11], zona: 'frente' },
          { molde: 'nuez', n: 8, tam: [12, 26], zona: 'falda' },
        ],
      },
      {
        id: 'chocolate-blanco', nombre: 'Chocolate blanco y frambuesa', icono: true, brillo: 0.45,
        piezas: [
          { molde: 'rizo', n: 4, tam: [44, 56], zona: 'cima', tinte: '#FBF0D2', hunde: 0.45 },
          { molde: 'rizo2', n: 3, tam: [36, 46], zona: 'cima', tinte: '#FBF0D2', hunde: 0.4 },
          { molde: 'frambuesa', n: 6, tam: [36, 44], zona: 'cima', hunde: 0.5 },
          { molde: 'pistacho', n: 7, tam: [20, 32], zona: 'cima' },
          { molde: 'galleta', n: 8, tam: [18, 34], zona: 'cima' },
          { molde: 'lasca', n: 12, tam: [12, 26], zona: 'cima', tinte: '#FBF0D2' },
          { molde: 'lasca', n: 6, tam: [10, 20], zona: 'frente', tinte: '#FBF0D2' },
          { molde: 'pistacho', n: 5, tam: [14, 28], zona: 'frente' },
          { molde: 'nuez', n: 12, tam: [5, 11], zona: 'frente' },
          { molde: 'pistacho', n: 5, tam: [18, 30], zona: 'falda' },
          { molde: 'frambuesa', n: 1, tam: [28, 32], zona: 'falda', hunde: 0.5 },
        ],
      },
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
