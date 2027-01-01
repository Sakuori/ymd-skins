<div align="center">

<h1>ymd-skins</h1>

<p><strong>The characters and the stages that people draw for the karaoke of ymd.</strong><br>Each one is a drawing and its pieces: it brings no code and gives no advantage.</p>

[![License of the drawings: CC BY 4.0](https://img.shields.io/badge/drawings-CC%20BY%204.0-orange.svg)](https://creativecommons.org/licenses/by/4.0/)
[![License of the scripts: MIT](https://img.shields.io/badge/scripts-MIT-blue.svg)](LICENSE)

[**Send a character**](https://github.com/Sakuori/ymd-skins/issues/new?template=character.yml) ·
[**Send a stage**](https://github.com/Sakuori/ymd-skins/issues/new?template=stage.yml) ·
[Make a character](#make-a-character) ·
[Make a stage](#make-a-stage) ·
[Rules](RULES.md) ·
[Español](README.es.md) ·
[ymd](https://github.com/Sakuori/ymd)

<!-- Here goes .github/cover.webp, 560 wide, as in the other repositories: some characters singing. -->

</div>

These are the characters and the stages of **See more**, in the Karaoke of [ymd](https://github.com/Sakuori/ymd). Anybody can send one. A program checks it, a person looks at the drawing, and then everybody can download it.

## Make a character

1. In ymd, open the characters before singing, press **Create mine** and then **Save template**. You get a folder with a sheet, a guide and the data.
2. Paint `sheet.png` in any image editor, with `guide.png` as the layer below. Hide the guide before you save.
3. Press **Try my folder**. Your character sings at once, and if something is wrong ymd says which piece it is.
4. Press **Send to the gallery**. The form opens with your data in it, and you only drag the sheet. It takes a GitHub account, and no Git.

The answer comes in the same page, in a few minutes. If something has to change, edit your proposal and it is checked again. To send a new version later, use the same name from the same account. With another name it is another character.

### The sheet

![The guide: eight cells with a gray mannequin, and a cross where each piece turns](guide/guide.png)

`sheet.png` is a transparent PNG of 2048×1280, not animated, with 8 bits per color and 4 MB at most. Each piece goes in its cell, without touching the edge. A pixel is a unit of the character, that is 1130 tall.

| Piece                     | Cell (x, y, width, height) | It turns at, inside its cell | How to paint it                           |
| ------------------------- | -------------------------- | ---------------------------- | ----------------------------------------- |
| Head                      | 0, 0, 640, 640             | Neck: 320, 540               | From the front, **without eyes or mouth** |
| Body                      | 640, 0, 512, 640           | Hip: 256, 500                | From the neck to the hip                  |
| Leg, microphone side      | 1152, 0, 448, 640          | Hip: 200, 90                 | Downwards. The floor is at y 455          |
| The other leg             | 1600, 0, 448, 640          | Hip: 248, 90                 | The same, mirrored. It can be empty       |
| Arm, microphone side      | 0, 640, 400, 640           | Shoulder: 200, 90            | From the shoulder to the elbow, downwards |
| The other arm             | 400, 640, 400, 640         | Shoulder: 200, 90            | The same, mirrored. It can be empty       |
| Forearm with a microphone | 800, 640, 400, 640         | Elbow: 200, 550              | Upwards, with the microphone in its hand  |
| The other forearm         | 1200, 640, 400, 640        | Elbow: 200, 90               | From the elbow to the hand, downwards     |

ymd draws the eyes and the mouth, so that all of them can blink and sing. If the other arm or the other leg is empty, the first one is used in a mirror.

### The data

`character.json` has the name, the author and the colors of the face. [Xolo's](characters/xolo/character.json) is a good example, next to [its sheet](characters/xolo/sheet.png).

If your character is not built like the mannequin, say where things are in `points`, in pixels of the whole sheet as your editor shows them. Each one that you leave out stays where the guide has it. Arms and legs can measure from 60 to 140% of the ones of the mannequin.

| Point                   | In the guide              | What it is                            |
| ----------------------- | ------------------------- | ------------------------------------- |
| `eyes`                  | `[302, 390]` `[374, 390]` | The middle of each eye                |
| `mouth`                 | `[338, 452]`              | The middle of the mouth               |
| `neck`                  | `[900, 169]`              | Where the head joins the body         |
| `shoulderL` `shoulderR` | `[797, 193]` `[999, 193]` | Where the arms join it                |
| `hipL` `hipR`           | `[836, 517]` `[954, 517]` | Where the legs join it                |
| `elbow`                 | `[200, 905]`              | The elbow, in the arm with microphone |
| `floor`                 | `[1352, 455]`             | The floor, in the leg of that side    |
| `mic`                   | `[1042, 915]`             | The head of the microphone            |

`R` is the side of the microphone, at the right of who looks.

## Make a stage

1. In ymd, open **Stages** before singing, press **Create mine** and then **Save template**. You get a folder with a sheet, its guide and `stage.json`.
2. Paint `sheet.png` with `guide.png` as the layer below. Hide the guide before you save.
3. Write the name of the stage and yours in `stage.json`. There is nothing else to write: the lights are the ones of ymd in all the stages.
4. Press **Try my folder**. Somebody sings in your stage at once, and if something is wrong ymd says which piece it is.
5. Press **Send to the gallery**. The form opens with the two names in it, and you only drag the sheet.

The rest is as with a character. Each proposal is for one thing: to send a character and a stage, open two, one after the other.

### The sheet of a stage

![The guide: eleven cells with a gray example, and a red line in each side that the paint has to reach](guide/stage.png)

`sheet.png` is a PNG of 2560×1600, not animated, with 8 bits per color and 8 MB at most. All the eleven pieces are needed. Of what is at the two sides you only paint the left one: the right one is its mirror.

| Piece         | Cell (x, y, width, height)                  | The paint reaches               | How to paint it                                             |
| ------------- | ------------------------------------------- | ------------------------------- | ----------------------------------------------------------- |
| Sky           | 0, 0, 1600, 900                             | The whole cell, no transparency | What is behind, from side to side                           |
| Curtain       | 1600, 0, 720, 900                           | The whole cell, no transparency | The left half. Its right edge is the center of the stage    |
| Side          | 0, 900, 160, 700                            | Left and bottom                 | A column, or the curtain tied. The valance covers its top   |
| What blooms   | 160, 900, 1040, 700                         | Left and bottom                 | The left half of what comes up when somebody does very well |
| Branch        | 1200, 900, 800, 400                         | No edge                         | It comes in from the left                                   |
| Valance       | 1200, 1300, 400, 300                        | Left, top and right             | It repeats: its end goes on at its beginning                |
| Floor         | 1600, 1300, 400, 300                        | Left, bottom and right          | It repeats too                                              |
| Lamp 1 and 2  | 2320, 0, 240, 450 and 2320, 450, 240, 450   | No edge                         | They hang from the middle of their top                      |
| Petal 1 and 2 | 2000, 900, 280, 350 and 2280, 900, 280, 350 | No edge                         | What falls when it blooms: a petal, a shell, a leaf         |

To reach an edge is to have paint in some of its last 4 pixels. Where it says no edge, leave those 4 pixels empty, so that nothing is cut. Nothing is painted in the rectangle 2000, 1250, 560, 350.

Place the valance next to itself before you send it, and the floor too: no program checks that their ends match, and who keeps the gallery does.

## What happens to a proposal

1. A task with no permissions downloads the sheet, checks it and paints it again from its pixels. Nothing else of your file goes on.
2. Another one answers in the proposal, with a page where the copy can be seen.
3. Who keeps the gallery looks at that clean copy, and accepts it or says why not.
4. That same copy is published, in a signed list that ymd checks before it shows it.

Everything is in [`.github/workflows`](.github/workflows) and [`scripts`](scripts), with no dependencies. `node --test` runs the tests, with Node 26 or later. [MAINTAINING.md](MAINTAINING.md) (in Spanish) is for who keeps the gallery.

## Report one

Use **Report** in its card in ymd, or [this form](https://github.com/Sakuori/ymd-skins/issues/new?template=report.yml).

## License

The drawings are [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): you can use and change them if you name their author, who is in the data of each one. The scripts are [MIT](LICENSE).
