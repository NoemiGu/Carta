# Pendientes: fotos de los helados

La escena del helado artesanal usa una foto real por sabor, sin teñir. Si un sabor nuevo no tiene foto, la escena muestra un marcador **"Foto pendiente"**.

## Helado artesanal: listo con las referencias del cliente (`referencias/`)

Todas las imágenes comparten cono, luz y ángulo, así que encajan sin cortes.

- **Bolas** (`public/img/bolas/`): ✅ los 10 sabores, recortados de la hoja de sabores. Para regenerarlas:
  1. `node scripts/constructores/referencias.mjs recortes <carpeta>`
  2. `node scripts/quitar-fondo.mjs <recorte> <sin-fondo.png>`
  3. `node scripts/constructores/bolas.mjs bola <id> <sin-fondo.png>`
- **Cono** (`public/img/cono-ref.webp`), **salsas** y **toppings** (`public/img/capas/`): ✅ se generan con `node scripts/constructores/referencias.mjs cono-y-capas`. Las salsas y los toppings vienen del cliente como capas aisladas, con fondo transparente y alineadas con "helado 1 bolita.png". El script las recorta y escribe sus posiciones en `scripts/constructores/escena-ref.json`.
  - Salsas: "salsa chocolate.png" → Chocolate, "salsa caramelo.png" → Manjar, "salsa frambuesa.png" → Frutilla.
  - Toppings: "toppings 1.png" → Nueces, "toppings 2.png" → Mostacillas, "toppings 3.png" → Chocolate blanco y frambuesa.
  - Para agregar una capa nueva: dejarla igual (1752×2336, transparente, sobre la misma bola) y sumarla a la lista `capas` del script.

### Falta (por confirmar con el cliente)

- **Crema y barquillo** se sacaron de los toppings porque no hay una foto de referencia de ellos. Para volver a ponerlos se necesita una foto de "helado 1 bolita" con crema o barquillo encima, con el mismo encuadre. El script la separa sola.
- **Nombres y precios de los toppings.** Están puestos según las fotos: "Nueces" y "Chocolate blanco y frambuesa".
- **Sabor nuevo:** generar su bola con la hoja de sabores como referencia (misma luz y ángulo) y poner `foto: 'bolas/<id>'` en `src/data/carta.js`.

## Helado soft: listo con las fotos del cliente

- Los tres soft (`public/img/soft-*.webp`) salen de las fotos reales en `image/constructores/soft-*.png` (mismo cono y encuadre). Para regenerarlos: `node scripts/constructores/soft.mjs`.
- Prueba de cambios rápidos de sabor: `node scripts/probar-soft.mjs <carpeta> [url]` (con Vite encendido).

## Otros armadores que todavía tiñen una foto

- **Arma tu waffle**: la bola de helado sigue siendo `bola-gris.webp` teñida de vainilla. Hay que cambiarla por una foto real.
