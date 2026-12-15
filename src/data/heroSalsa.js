// Recorrido real de la salsa de caramelo en la foto del hero (941×1672 px).
// Lo usan la animación (HeroHelado) y los scripts que preparan las fotos (scripts/hero).
// Cada trazo sigue la salsa en el sentido en que cae: d = línea central, w = ancho,
// t = segundo en que empieza a caer, dur = cuánto tarda en recorrerlo.
export const W = 941;
export const H = 1672;

export const TRAZOS = [
  { d: 'M 488 -10 L 487 120 L 486 230 L 484 275', w: 34, t: 0, dur: 0.6, chorro: true }, // chorro
  { d: 'M 484 280 C 450 300 400 320 360 345', w: 60, t: 0.5, dur: 0.8 },                   // manto sobre la almendra
  { d: 'M 410 315 C 430 320 450 335 470 345', w: 40, t: 0.6, dur: 0.7 },
  { d: 'M 470 330 C 430 360 400 420 385 480 C 370 540 360 580 345 620', w: 80, t: 0.8, dur: 1.9 }, // banda sobre el pistacho
  { d: 'M 340 350 C 320 380 312 430 318 480 C 322 540 318 590 315 640', w: 56, t: 0.9, dur: 1.8 },
  { d: 'M 300 610 C 300 640 310 670 330 690', w: 60, t: 2.4, dur: 0.7 },
  { d: 'M 360 600 C 355 630 350 660 350 690', w: 70, t: 2.5, dur: 0.7 },
  { d: 'M 600 650 L 602 722', w: 30, t: 2.3, dur: 0.9 },
  { d: 'M 662 645 L 664 770', w: 34, t: 2.4, dur: 1.3 },
  { d: 'M 340 700 C 320 730 300 780 300 830 C 300 850 300 870 300 880', w: 80, t: 2.9, dur: 1.3 }, // sobre el chocolate
  { d: 'M 492 985 L 494 1040', w: 34, t: 3.2, dur: 0.9 },
  { d: 'M 690 1000 L 688 1152', w: 30, t: 3.4, dur: 1.6 },
  { d: 'M 260 1020 L 258 1085', w: 22, t: 3.8, dur: 0.9 },
  { d: 'M 495 1060 C 498 1150 500 1250 497 1330 C 495 1380 493 1410 492 1430', w: 46, t: 3.9, dur: 2.4 }, // sobre la vainilla
  { d: 'M 300 880 C 296 960 300 1040 300 1120 C 300 1220 300 1320 302 1420', w: 44, t: 4.0, dur: 2.6 },
  { d: 'M 228 1130 L 226 1180', w: 30, t: 4.6, dur: 0.8 },
];

// Restos tenues de caramelo (se borran en la foto limpia y vuelven con un fundido).
export const RESTOS = [
  ['M 282 900 L 288 1010', 70],
  ['M 330 700 L 300 765', 66],
  ['M 278 1050 L 322 1105', 52],
  ['M 385 600 L 420 640', 46],
  ['M 300 1428 L 640 1428', 34],
  ['M 470 958 L 522 966', 30],
  ['M 290 420 L 330 330', 50],
];

// Charco al pie: cx, cy, rx, ry. Se forma cuando llegan los chorreos.
export const CHARCO = [512, 1468, 262, 38];
export const CHARCO_T = 5.7;

// Mapa de llegada (scripts/hero/flujo.mjs): segundos máximos que codifica y velocidad del caramelo.
export const TMAX = 9;
