// ─────────────────────────────────────────────────────────────
// CARTA DE DELACREM: secciones, productos, opciones y precios.
// Basada en "DelaCrem – Resumen de productos (borrador)". No es la carta oficial.
//
// Cómo editar:
//  - precio: número en pesos (ej. 2400) o null si está por confirmar (se muestra "Precio a consultar").
//  - foto: nombre de la imagen en public/img (sin "-480.webp"; también existe en 720).
//  - Los "armadores" (soft, artesanal, waffle) se editan más abajo, en `armadores`.
//    Lo marcado con "por confirmar" no aparece en el borrador: revisar con el local.
// ─────────────────────────────────────────────────────────────

// Secciones en el orden en que aparecen. tipo 'armador' = se arma a gusto; 'tarjetas' = productos fijos.
export const categorias = [
  { id: 'soft', nombre: 'Helado soft', corto: 'Soft', frase: 'Suave y cremoso', tipo: 'armador' },
  { id: 'artesanal', nombre: 'Helado artesanal', corto: 'Artesanal', frase: 'De la vitrina', tipo: 'armador' },
  { id: 'cafes', nombre: 'Cafés', corto: 'Cafés', frase: 'Para tu pausa', tipo: 'armador' },
  { id: 'waffles', nombre: 'Arma tu waffle', corto: 'Waffles', frase: 'Recién hecho, en cono', tipo: 'armador' },
  // formato: proporción de las fotos de la sección (la misma del recorte en scripts/optimizar-imagenes.mjs).
  { id: 'batidos', nombre: 'Batidos', corto: 'Batidos', frase: 'Fríos y cremosos', tipo: 'tarjetas', formato: '2 / 3' },
  { id: 'donas', nombre: 'Donas', corto: 'Donas', frase: 'Esponjosas y glaseadas', tipo: 'tarjetas', formato: '1 / 1' },
  { id: 'tortas', nombre: 'Tortas', corto: 'Tortas', frase: 'Del día, artesanales', tipo: 'tarjetas', formato: '4 / 5' },
];

// Productos fijos (sin decisiones): una tarjeta por cada variedad, nunca varias juntas en una descripción.
// precio: null = por confirmar con el local. Al poner el número (ej. 3500) se ve solo "3.500" al final de la descripción.
export const productos = [
  { id: 'batido-chocolate', categoria: 'batidos', nombre: 'Batido de chocolate', foto: 'p-batido-chocolate', descripcion: 'Con salsa de chocolate, crema batida y trozos de chocolate.', precio: null },
  { id: 'batido-frutilla', categoria: 'batidos', nombre: 'Batido de frutilla', foto: 'p-batido-frutilla', descripcion: 'Con salsa de frutilla, crema batida, frutillas frescas y galleta waffle.', precio: null },
  { id: 'batido-vainilla', categoria: 'batidos', nombre: 'Batido de vainilla', foto: 'p-batido-vainilla', descripcion: 'Con salsa de caramelo, crema batida y galleta waffle.', precio: null },

  { id: 'dona-rosada', categoria: 'donas', nombre: 'Dona rosada', foto: 'p-dona-rosada', descripcion: 'Glaseado rosado y mostacillas de chocolate.', precio: null },
  { id: 'dona-chocolate', categoria: 'donas', nombre: 'Dona de chocolate', foto: 'p-dona-chocolate', descripcion: 'Bañada en chocolate, con hilos de chocolate encima.', precio: null },
  { id: 'dona-blanca', categoria: 'donas', nombre: 'Dona blanca', foto: 'p-dona-blanca', descripcion: 'Glaseado blanco y mostacillas de chocolate.', precio: null },

  { id: 'torta-amor', categoria: 'tortas', nombre: 'Torta amor', foto: 'p-torta-amor', descripcion: 'Finas capas de hojarasca con manjar, crema, frambuesa y merengue.', precio: null },
  { id: 'torta-chocolate', categoria: 'tortas', nombre: 'Torta de chocolate', foto: 'p-torta-chocolate', descripcion: 'Bizcocho húmedo, relleno y cobertura de chocolate.', precio: null },
  { id: 'torta-maracuya', categoria: 'tortas', nombre: 'Torta de maracuyá', foto: 'p-torta-maracuya', descripcion: 'Bizcocho con crema y cubierta de maracuyá.', precio: null },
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
    precio: 1500, // PRECIO DE MUESTRA (inventado): reemplazar por el real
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
    //  El ícono del botón toma ese mismo color.
    salsas: [
      { id: 'salsa-chocolate', nombre: 'Chocolate', color: '#43200F' },
      { id: 'salsa-manjar', nombre: 'Manjar', color: '#C4691C' },
      { id: 'salsa-frutilla', nombre: 'Frutilla', color: '#C4142C' },
    ],
    // Cada topping es una mezcla de piezas 3D. molde: los de blender/toppings.py. n: cuántas. tam: tamaño [mín, máx].
    // zona: 'cima', 'frente' o 'falda'. tinte (opcional): un color o una lista. hunde: cuánto asoma (0 a 1).
    // icono: true si existe public/img/iconos/<id>.webp (se crean todos con `node scripts/iconos.mjs`).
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

  // El orden de los cafés es el mismo de la mesa giratoria (blender/cafes.py): no cambiarlo sin rehacer los renders.
  // PRECIOS DE MUESTRA (inventados): reemplazar por los reales. Con el número (ej. 2800) se ve solo "2.800" al final de la descripción.
  cafe: {
    inicial: 'caramelo', // el que se ve primero
    cafes: [
      { id: 'clasico', corto: 'Clásico', nombre: 'Café clásico', descripcion: 'Espresso con leche cremada y arte latte, servido en taza.', precio: 2200 },
      { id: 'mocaccino', corto: 'Mocaccino', nombre: 'Mocaccino', descripcion: 'Espresso con chocolate y leche, coronado con crema y virutas de chocolate.', precio: 2900 },
      { id: 'caramelo', corto: 'Caramelo', nombre: 'Café caramelo', descripcion: 'Espresso suave con leche cremada, coronado con crema y salsa de caramelo.', precio: 2800 },
      { id: 'avellana', corto: 'Avellana', nombre: 'Café avellana', descripcion: 'Espresso con leche y avellana, coronado con crema y avellanas tostadas.', precio: 2900 },
      { id: 'vainilla', corto: 'Vainilla', nombre: 'Café vainilla', descripcion: 'Espresso suave con leche y vainilla, coronado con crema.', precio: 2700 },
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

// Los precios se escriben sin símbolo de moneda: 8500 → "8.500".
export const formatoPrecio = (p) => (p == null ? 'Consultar' : String(p).replace(/\B(?=(\d{3})+$)/g, '.'));

// Junta una lista en español: "a, b y c".
export const enLista = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`);
