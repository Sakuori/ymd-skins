<div align="center">

<h1>ymd-skins</h1>

<p><strong>Los personajes y los escenarios que la gente dibuja para el karaoke de ymd.</strong><br>Cada uno es un dibujo con sus piezas: no trae código ni da ventaja.</p>

[![Licencia de los dibujos: CC BY 4.0](https://img.shields.io/badge/dibujos-CC%20BY%204.0-orange.svg)](https://creativecommons.org/licenses/by/4.0/deed.es)
[![Licencia de los scripts: MIT](https://img.shields.io/badge/scripts-MIT-blue.svg)](LICENSE)

[**Enviar un personaje**](https://github.com/Sakuori/ymd-skins/issues/new?template=character.yml) ·
[**Enviar un escenario**](https://github.com/Sakuori/ymd-skins/issues/new?template=stage.yml) ·
[Hacer un personaje](#hacer-un-personaje) ·
[Hacer un escenario](#hacer-un-escenario) ·
[Reglas](RULES.md#reglas) ·
[English](README.md) ·
[ymd](https://github.com/Sakuori/ymd)

<!-- Aquí va .github/cover.webp, de 560 de ancho, como en los demás repositorios: unos personajes cantando. -->

</div>

Son los personajes y los escenarios de **Ver más**, en el Karaoke de [ymd](https://github.com/Sakuori/ymd). Cualquiera puede enviar uno. Un programa lo revisa, una persona mira el dibujo, y entonces todos lo pueden descargar.

## Hacer un personaje

1. En ymd, abre los personajes antes de cantar, pulsa **Crear el mío** y luego **Guardar plantilla**. Tendrás una carpeta con una hoja, una guía y los datos.
2. Pinta `sheet.png` en cualquier editor de imágenes, con `guide.png` en la capa de abajo. Oculta la guía antes de guardar.
3. Pulsa **Probar mi carpeta**. Tu personaje canta al momento, y si algo está mal ymd te dice qué pieza es.
4. Pulsa **Enviar a la galería**. El formulario se abre con tus datos, y solo tienes que arrastrar la hoja. Hace falta una cuenta de GitHub, pero no saber usar Git.

La respuesta llega en la misma página, en unos minutos. Si hay que cambiar algo, edita tu propuesta y se revisa otra vez. Para enviar otra versión más adelante, usa el mismo nombre desde la misma cuenta. Con otro nombre es otro personaje.

### La hoja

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

### Los datos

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

## Hacer un escenario

1. En ymd, abre **Escenarios** antes de cantar, pulsa **Crear el mío** y luego **Guardar plantilla**. Tendrás una carpeta con una hoja, su guía y `stage.json`.
2. Pinta `sheet.png` con `guide.png` en la capa de abajo. Oculta la guía antes de guardar.
3. Escribe el nombre del escenario y el tuyo en `stage.json`. No hay nada más que escribir: las luces son las de ymd en todos los escenarios.
4. Pulsa **Probar mi carpeta**. Alguien canta al momento en tu escenario, y si algo está mal ymd te dice qué pieza es.
5. Pulsa **Enviar a la galería**. El formulario se abre con los dos nombres, y solo tienes que arrastrar la hoja.

Lo demás es igual que con un personaje. Cada propuesta es para una sola cosa: para enviar un personaje y un escenario, abre dos, una después de la otra.

### La hoja de un escenario

![La guía: once casillas con un ejemplo gris, y una línea roja en cada borde al que llega la pintura](guide/stage.png)

`sheet.png` es un PNG de 2560×1600, sin animación, de 8 bits por color y 8 MB como mucho. Hacen falta las once piezas. De lo que va a los dos lados solo se pinta el izquierdo: el derecho es su espejo.

| Pieza          | Casilla (x, y, ancho, alto)               | La pintura llega a                 | Cómo se pinta                                                       |
| -------------- | ----------------------------------------- | ---------------------------------- | ------------------------------------------------------------------- |
| Cielo          | 0, 0, 1600, 900                           | Toda la casilla, sin transparencia | El fondo, de lado a lado                                            |
| Telón          | 1600, 0, 720, 900                         | Toda la casilla, sin transparencia | La mitad izquierda. Su borde derecho es el centro del escenario     |
| Lado           | 0, 900, 160, 700                          | Izquierda y abajo                  | Una columna, o el telón recogido. La cenefa tapa su parte de arriba |
| Lo que florece | 160, 900, 1040, 700                       | Izquierda y abajo                  | La mitad izquierda de lo que sube cuando alguien va muy bien        |
| Rama           | 1200, 900, 800, 400                       | Ningún borde                       | Entra por la izquierda                                              |
| Cenefa         | 1200, 1300, 400, 300                      | Izquierda, arriba y derecha        | Se repite: el final sigue en el principio                           |
| Suelo          | 1600, 1300, 400, 300                      | Izquierda, abajo y derecha         | También se repite                                                   |
| Farol 1 y 2    | 2320, 0, 240, 450 y 2320, 450, 240, 450   | Ningún borde                       | Cuelgan del centro de su borde de arriba                            |
| Pétalo 1 y 2   | 2000, 900, 280, 350 y 2280, 900, 280, 350 | Ningún borde                       | Lo que cae cuando florece: un pétalo, una concha, una hoja          |

Llegar a un borde es tener pintura en alguno de sus últimos 4 píxeles. Donde dice ningún borde, deja esos 4 píxeles vacíos, para que nada salga cortado. En el rectángulo 2000, 1250, 560, 350 no se pinta nada.

Antes de enviarlo, pon la cenefa al lado de sí misma, y el suelo también: ningún programa mira si sus extremos encajan, y quien cuida la galería sí.

## Qué pasa con una propuesta

1. Una tarea sin permisos descarga la hoja, la revisa y la pinta de nuevo desde sus píxeles. Nada más de tu archivo sigue adelante.
2. Otra contesta en la propuesta, con una página donde se ve la copia.
3. Quien cuida la galería mira esa copia limpia, y la acepta o dice por qué no.
4. Se publica esa misma copia limpia, en una lista firmada que ymd comprueba antes de enseñarla.

Todo está en [`.github/workflows`](.github/workflows) y [`scripts`](scripts), sin dependencias. `node --test` pasa las pruebas, con Node 26 o más nuevo. [MAINTAINING.md](MAINTAINING.md) es para quien cuida la galería.

## Reportar uno

Usa **Reportar** en su ficha en ymd, o [este formulario](https://github.com/Sakuori/ymd-skins/issues/new?template=report.yml).

## Licencia

Los dibujos son [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es): se pueden usar y cambiar si se nombra a su autor, que está en los datos de cada uno. Los scripts son [MIT](LICENSE).
