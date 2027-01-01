<div align="center">

<h1>ymd-skins</h1>

<p><strong>Los personajes que la gente dibuja para el karaoke de ymd.</strong><br>Cada uno es un dibujo y unos puntos: no trae código ni da ventaja.</p>

[![Licencia de los dibujos: CC BY 4.0](https://img.shields.io/badge/dibujos-CC%20BY%204.0-orange.svg)](https://creativecommons.org/licenses/by/4.0/deed.es)
[![Licencia de los scripts: MIT](https://img.shields.io/badge/scripts-MIT-blue.svg)](LICENSE)

[**Enviar el tuyo**](https://github.com/Sakuori/ymd-skins/issues/new?template=character.yml) ·
[Hacer uno](#hacer-uno) ·
[Reglas](RULES.md#reglas) ·
[English](README.md) ·
[ymd](https://github.com/Sakuori/ymd)

<!-- Aquí va .github/cover.webp, de 560 de ancho, como en los demás repositorios: unos personajes cantando. -->

</div>

Son los personajes de **Ver más**, en el Karaoke de [ymd](https://github.com/Sakuori/ymd). Cualquiera puede enviar uno. Un programa lo revisa, una persona mira el dibujo, y entonces todos lo pueden descargar.

## Hacer uno

1. En ymd, abre los personajes antes de cantar, pulsa **Crear el mío** y luego **Guardar plantilla**. Tendrás una carpeta con una hoja, una guía y los datos.
2. Pinta `sheet.png` en cualquier editor de imágenes, con `guide.png` en la capa de abajo. Oculta la guía antes de guardar.
3. Pulsa **Probar mi carpeta**. Tu personaje canta al momento, y si algo está mal ymd te dice qué pieza es.
4. Pulsa **Enviar a la galería**. El formulario se abre con tus datos, y solo tienes que arrastrar la hoja. Hace falta una cuenta de GitHub, pero no saber usar Git.

La respuesta llega en la misma página, en unos minutos. Si hay que cambiar algo, edita tu propuesta y se revisa otra vez. Para enviar otra versión más adelante, usa el mismo nombre desde la misma cuenta. Con otro nombre es otro personaje.

## La hoja

![La guía: ocho casillas con un muñeco gris, y una cruz donde gira cada pieza](guide/guide.png)

`sheet.png` es un PNG transparente de 2048×1280, sin animación, de 8 bits por color y 4 MB como mucho. Cada pieza va en su casilla, sin tocar el borde. Un píxel es una unidad del personaje, que mide 1130 de alto.

| Pieza                         | Casilla (x, y, ancho, alto) | Gira en, dentro de su casilla | Cómo se pinta                             |
| ----------------------------- | --------------------------- | ----------------------------- | ----------------------------------------- |
| Cabeza                        | 0, 0, 640, 640              | Cuello: 320, 540              | De frente, **sin ojos ni boca**           |
| Cuerpo                        | 640, 0, 512, 640            | Cadera: 256, 500              | Del cuello a la cadera                    |
| Pierna del lado del micrófono | 1152, 0, 448, 640           | Cadera: 200, 90               | Hacia abajo. El suelo está en y 455       |
| La otra pierna                | 1600, 0, 448, 640           | Cadera: 248, 90               | Igual, en espejo. Puede ir vacía          |
| Brazo del micrófono           | 0, 640, 400, 640            | Hombro: 200, 90               | Del hombro al codo, hacia abajo           |
| El otro brazo                 | 400, 640, 400, 640          | Hombro: 200, 90               | Igual, en espejo. Puede ir vacía          |
| Antebrazo con el micrófono    | 800, 640, 400, 640          | Codo: 200, 550                | Hacia arriba, con el micrófono en la mano |
| El otro antebrazo             | 1200, 640, 400, 640         | Codo: 200, 90                 | Del codo a la mano, hacia abajo           |

ymd dibuja los ojos y la boca, para que todos puedan parpadear y cantar. Si la otra pierna o el otro brazo van vacíos, se usa el primero en espejo.

## Los datos

`character.json` tiene el nombre, el autor y los colores de la cara. El de [Xolo](characters/xolo/character.json) es un buen ejemplo, junto a [su hoja](characters/xolo/sheet.png).

Si tu personaje no tiene la forma del muñeco, di dónde está cada cosa en `points`, en píxeles de la hoja entera, tal como los enseña tu editor. Lo que no pongas se queda donde lo tiene la guía. Los brazos y las piernas pueden medir del 60 al 140 % de los del muñeco.

| Punto                   | En la guía                | Qué es                             |
| ----------------------- | ------------------------- | ---------------------------------- |
| `eyes`                  | `[302, 390]` `[374, 390]` | El centro de cada ojo              |
| `mouth`                 | `[338, 452]`              | El centro de la boca               |
| `neck`                  | `[900, 169]`              | Dónde se une la cabeza al cuerpo   |
| `shoulderL` `shoulderR` | `[797, 193]` `[999, 193]` | Dónde se unen los brazos           |
| `hipL` `hipR`           | `[836, 517]` `[954, 517]` | Dónde se unen las piernas          |
| `elbow`                 | `[200, 905]`              | El codo, en el brazo del micrófono |
| `floor`                 | `[1352, 455]`             | El suelo, en la pierna de ese lado |
| `mic`                   | `[1042, 915]`             | La cabeza del micrófono            |

`R` es el lado del micrófono, a la derecha de quien mira.

## Qué pasa con una propuesta

1. Una tarea sin permisos descarga la hoja, la revisa y la pinta de nuevo desde sus píxeles. Nada más de tu archivo sigue adelante.
2. Otra contesta en la propuesta, con una página donde se ve la copia.
3. Quien cuida la galería mira esa copia limpia, y la acepta o dice por qué no.
4. Se publica esa misma copia limpia, en una lista firmada que ymd comprueba antes de enseñarla.

Todo está en [`.github/workflows`](.github/workflows) y [`scripts`](scripts), sin dependencias. `node --test` pasa las pruebas, con Node 26 o más nuevo. [MAINTAINING.md](MAINTAINING.md) es para quien cuida la galería.

## Reportar uno

Usa **Reportar** en la ficha del personaje en ymd, o [este formulario](https://github.com/Sakuori/ymd-skins/issues/new?template=report.yml).

## Licencia

Los dibujos son [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es): se pueden usar y cambiar si se nombra a su autor, que está en los datos de cada uno. Los scripts son [MIT](LICENSE).
