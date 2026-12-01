# Señas CL

App web para aprender el **abecedario dactilológico de la Lengua de Señas Chilena (LSCh)** con la cámara del celular. Reconoce la forma de la mano en tiempo real con [MediaPipe Hand Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker). Todo se procesa en el dispositivo y el video no sale del teléfono.

**Demo:** https://joga2213.github.io/senas-cl/

## Modos
- **Aprender**: guía visual de cada letra, pistas en vivo ("estira el índice", "junta los dedos") y progreso guardado.
- **Desafío**: 60 segundos para hacer de memoria todas las letras que puedas, con récord.
- **Deletrear**: palabras chilenas (PEBRE, CUECA, QUILTRO, COPIHUE…) letra por letra.
- **Instructor**: una persona que domine la LSCh graba la forma correcta de cualquier letra, incluso las que tienen movimiento. Desde ese momento la app compara contra esa grabación. Las grabaciones se pueden copiar y compartir con un curso.

## Sobre las formas
El alfabeto manual chileno es de una mano y muy parecido al americano. Las 24 letras sin movimiento usan esa forma común como punto de partida. J, Z, Ñ, CH, LL y RR solo se evalúan cuando un instructor las graba. **Valida siempre con personas sordas o intérpretes de LSCh.**

## Estructura
- `index.html`: la app completa, lista para GitHub Pages.
- `core.js`: el núcleo de reconocimiento (reglas por letra y comparación con grabaciones), que también va incluido dentro de `index.html`.
- `app.src.html`: la interfaz sin el núcleo. Para regenerar `index.html`, reemplaza `/*CORE*/` por el contenido de `core.js`.
