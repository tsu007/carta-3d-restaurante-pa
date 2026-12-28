# Carta 3D · Restaurante Palestina

Carta en realidad aumentada para el móvil, sin instalar nada. Abres la cámara, apuntas al código QR de la mesa y los platos aparecen encima en 3D, con precios y alérgenos, en español e inglés.

*AR restaurant menu that runs in the phone's browser: point the camera at the table's QR code and the dishes appear on top of it in 3D.*

> **Prototipo.** Probado con cámara simulada, todavía no en móviles reales. Los alérgenos están pendientes de confirmar por la cocina: no los uses para decidir qué comer. Los precios son los de la campaña de Navidad 2026.

## Probarla

La cámara solo funciona con `https` o en `localhost`:

```
python3 -m http.server 8000
```

Abre `http://localhost:8000` y apunta a un QR cuyo texto contenga `palestina`. `mesa.html` genera una tarjeta A6 con el QR para imprimir. También hay un modo sin cámara.

## Archivos

| Archivo | Qué hace |
|---|---|
| `app.js` | Escena, cámara, gestos y navegación |
| `track.js`, `scan-worker.js` | Lectura del QR y cálculo de su posición en el espacio |
| `dishes.js` | Modelos 3D de los platos |
| `menu.json` | Platos, precios y alérgenos en los dos idiomas |
| `d/` | Foto y mapa de relieve de cada plato |

Cómo cambiar precios, añadir modelos GLB u otro restaurante: `LEEME.txt`.

## Cómo están hechos los platos

35 modelos salen de una sola foto cada uno: un modelo de profundidad calcula el relieve y los lados que no se ven se reconstruyen con la textura del propio plato. Las bebidas, la hamburguesa y las patatas están modeladas a mano. Los platos sin foto se muestran bajo una tapa roja con el cartel «Sin vista 3D».

## Licencias

- Bibliotecas en `v/`: three.js (MIT), jsQR (Apache 2.0), qrcode-generator (MIT); fuentes Rakkas y Alegreya Sans (OFL).
- Las fotos, el nombre y el logotipo del restaurante **no** tienen licencia libre: pertenecen a sus titulares.
