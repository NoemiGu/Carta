# Pendientes: fotos de los helados

## Portada: copa que se arma con el scroll (Blender)

Entra la copa vacía y al deslizar caen, en orden, el helado, las frutas y la salsa (172 cuadros renderizados en Blender). Mientras la copa no está lista, la rueda o el dedo arman la copa y la página no se mueve; el siguiente deslizamiento muestra la carta. La velocidad máxima (`TOPE`), cuánto avanza cada gesto (`POR_RUEDA`, `POR_DEDO`) y dónde se detiene (`PAUSAS`) están al inicio de `copa.js`.

- **Textos y frutas de fondo:** `src/components/Presentacion.jsx`. **Motor (encuadre, carga y suavizado):** `src/components/copa.js`.
- **Escena 3D:** `blender/copa.blend` (para mirarla), `blender/copa.py` (luces, tiempos, posiciones) y `blender/ingredientes.py` (modelos).
- **Para rehacerla** (unos 25 minutos con la tarjeta de video): `bash blender/b.sh blender/mascara.py control.png`, `blender/bola.py 1`, `blender/copa.py fondo`, `blender/copa.py decorado`, `blender/copa.py cuadros 0-171 80 100` y al final `node scripts/copa.mjs`.
- **Prueba:** `node scripts/probar.mjs <carpeta>` (con Vite encendido).

## Helado artesanal: hecho en Blender

La escena usa renders de Blender pintados en la web. **Un sabor o una salsa nueva no necesita foto, solo un color.**

- **Sabor nuevo:** una línea en `sabores` (`src/data/carta.js`), por ejemplo
  `{ id: 'menta', nombre: 'Menta', color: '#A9DCC3', trozos: { color: '#3A2016', cantidad: 0.7 } },`
- **Salsa nueva:** una línea en `armadores.artesanal.salsas`, por ejemplo
  `{ id: 'salsa-maracuya', nombre: 'Maracuyá', color: '#E8A510' },`
- **Topping nuevo:** combinar los moldes 3D que ya existen (almendra, nuez, mostacilla, rizo, frambuesa, pistacho, galleta, lasca...) con cantidad, tamaño y color. Un ingrediente con otra forma se modela en `blender/toppings.py`.
- **Íconos:** la salsa es un solo render que toma el color de cada salsa, y las bolitas del desplegable se pintan con los tonos del sabor: no hay que hacer nada. Para un topping nuevo, `node scripts/iconos.mjs` crea su ícono con las mismas piezas 3D (y se le pone `icono: true`).
- **Motor:** `src/components/armadores/helado3d.js`. Prueba: `node scripts/probar-helado3d.mjs <carpeta> [url]` (con Vite encendido).
- **El cono** sigue siendo la foto real (`public/img/cono-ref.webp`).
- **Respaldo:** los equipos sin WebGL2 ven la versión anterior con fotos (`escenaHelado.js`, `public/img/bolas`, `public/img/capas`). Ahí un sabor sin foto muestra "Foto pendiente".

Para rehacer los renders (solo si cambia la forma), en este orden: `bash blender/b.sh blender/mascara.py control.png`, `blender/bola.py 256`, `blender/exporta.py control.png`, `blender/salsas.py`, `blender/toppings.py` y al final `node scripts/helado3d.mjs`.

### Falta (por confirmar con el cliente)

- **Crema y barquillo** se sacaron de los toppings porque no hay una foto de referencia de ellos. Para volver a ponerlos se necesita una foto de "helado 1 bolita" con crema o barquillo encima, con el mismo encuadre. El script la separa sola.
- **Nombres y precios de los toppings.** Están puestos según las fotos: "Nueces" y "Chocolate blanco y frambuesa".

## Helado soft: listo con las fotos del cliente

- Los tres soft (`public/img/soft-*.webp`) salen de las fotos reales en `image/constructores/soft-*.png` (mismo cono y encuadre). Para regenerarlos: `node scripts/constructores/soft.mjs`.
- Prueba de cambios rápidos de sabor: `node scripts/probar-soft.mjs <carpeta> [url]` (con Vite encendido).

## Otros armadores que todavía tiñen una foto

- **Arma tu waffle**: la bola de helado sigue siendo `bola-gris.webp` teñida de vainilla. Hay que cambiarla por una foto real.

## Cafés: mesa giratoria hecha en Blender

Cinco tazas sobre una misma mesa de mármol. Al elegir una (o al arrastrar la foto hacia el lado), la mesa gira y la trae al frente: 320 cuadros, 64 por café, repartidos en el tiempo (la curva de `mesaCafes.js` debe ser la misma de `a_cuadro` en `cafes.py`).

- **Nombres, descripciones y precios:** `armadores.cafe` en `src/data/carta.js`. El orden debe ser el mismo de la mesa.
- **Página:** `src/components/armadores/ArmadorCafe.jsx`. **Giro:** `mesaCafes.js` (duración en `UNO` y `DOS`).
- **Escena 3D:** `blender/cafes.py`. Para rehacerla (unos 60 minutos): `bash blender/b.sh blender/cafes.py cuadros 0-319 110`, `... cafes.py iconos 256` y al final `node scripts/cafes.mjs`. Antes hay que borrar `blender/salida/cafes/c*.png`.
- **Café nuevo:** hay que modelarlo en `cafes.py` y rehacer el giro.
- **Por confirmar con el local:** los cinco cafés, sus descripciones y sus precios.

## Batidos, donas y tortas

- Una tarjeta por variedad. Datos en `productos` (`src/data/carta.js`); recortes de las fotos en `scripts/optimizar-imagenes.mjs` (`npm run img`).
- **Precios de muestra (inventados)** en el helado soft y los 5 cafés: reemplazarlos por los reales antes de publicar.
- **Faltan los precios** de los 9 productos y del waffle: cambiar `precio: null` por el número (ej. `3500`). Se muestra "3.500", sin símbolo, al final de la descripción.
- Salieron de la carta: copas, cono bañado, banana split, torta con helado, berlines, croissants, muffins, café, chocolate, té, bebidas y agua. Sus fotos se borraron (limpieza del 2026-12-17).
