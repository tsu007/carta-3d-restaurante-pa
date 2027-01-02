# Carta 3D · Restaurante Palestina

Carta en realidad aumentada para el móvil, sin instalar nada. Abres la cámara, apuntas al código QR de la mesa y los platos aparecen encima en 3D, con precios y alérgenos, en español e inglés.

*AR restaurant menu that runs in the phone's browser: point the camera at the table's QR code and the dishes appear on top of it in 3D.*

**[▶ Abrir la carta / Open the live menu](https://tsu007.github.io/carta-3d-restaurante-pa/)** · También funciona sin cámara, con «Ver sin cámara».

<p align="center"><img src="docs/demo.gif" width="270" alt="La cámara enfoca el código QR, aparece una bandeja con tapa dorada, la tapa se abre y se ve la kabsa con pollo; después, el siguiente plato"></p>

| Inicio | Plato sobre la mesa | Carta completa |
|---|---|---|
| <img src="docs/inicio.jpg" width="240" alt="Pantalla de inicio con los botones Abrir la cámara y Ver sin cámara"> | <img src="docs/plato.jpg" width="240" alt="Kabsa con pollo en 3D sobre una mesa, con precio y alérgenos"> | <img src="docs/carta.jpg" width="240" alt="Lista de platos con precios y alérgenos"> |

*Imágenes de la aplicación real con una mesa y una cámara simuladas.*

> **Prototipo.** Probado con cámara simulada, todavía no en móviles reales. Los alérgenos están pendientes de confirmar por la cocina: no los uses para decidir qué comer. Los precios son los de la campaña de Navidad 2026.

## Probarla en tu ordenador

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
| `docs/` | Imágenes de este README |

Cómo cambiar precios, añadir modelos GLB u otro restaurante: `LEEME.txt`.

## Cómo están hechos los platos

35 modelos salen de una sola foto cada uno: un modelo de profundidad calcula el relieve y los lados que no se ven se reconstruyen con la textura del propio plato. Las bebidas, la hamburguesa y las patatas están modeladas a mano. Los platos sin foto se muestran bajo una tapa roja con el cartel «Sin vista 3D».

## Licencias

- Bibliotecas en `v/`: three.js (MIT), jsQR (Apache 2.0), qrcode-generator (MIT); fuentes Rakkas y Alegreya Sans (OFL).
- Las fotos, el nombre y el logotipo del restaurante **no** tienen licencia libre: pertenecen a sus titulares.
