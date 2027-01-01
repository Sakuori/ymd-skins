# Cuidar la galería

Para quien cuida `ymd-skins`: cómo se pone en marcha, cómo se acepta y se retira un personaje o un escenario, y qué hacer con la clave.

Los dos siguen el mismo camino. Cada uno tiene su formulario y su lista firmada: `gallery.json` para los personajes y `stages.json` para los escenarios.

## Ponerla en marcha

Se hace una vez, en este orden.

### 1. El programa que revisa

La versión de [`ymd-karaoke`](https://github.com/Sakuori/ymd-karaoke) que se use tiene que estar publicada, y tener las órdenes `character` y `stage`. La segunda está desde la 0.4.0: con una anterior, las propuestas de escenarios no se pueden revisar, y **Check** se salta sus pruebas y lo dice. En [`scripts/tools.json`](scripts/tools.json), pon en `url` la dirección de su paquete de Linux y en `sha256` su suma, la que dice el `SHA256SUMS` de esa versión. Compruébala tú también:

```sh
gh release download v0.4.0 -R Sakuori/ymd-karaoke -p '*linux*'
sha256sum ymd-karaoke-x86_64-unknown-linux-gnu.tar.gz
```

Mientras esté en `null` no se revisa ninguna propuesta, y **Check** sale en rojo. Así se cambia también cuando haya otra versión.

### 2. El repositorio

Crea `Sakuori/ymd-skins`, público, y sube `main`. Luego:

- **Settings → Actions → General**: permite solo las acciones de GitHub y exige que vayan fijadas por su commit. En **Workflow permissions**, solo lectura.
- **Settings → Secrets and variables → Actions → Variables**: `KEEPER`, con tu usuario de GitHub. Con ella, lo que tú edites en la propuesta de otra persona también se revisa.
- Las tres etiquetas de los formularios. Si faltan, GitHub no las pone:

```sh
gh label create character -R Sakuori/ymd-skins -d "Una propuesta de personaje"
gh label create stage -R Sakuori/ymd-skins -d "Una propuesta de escenario"
gh label create report -R Sakuori/ymd-skins -d "Algo va mal con uno de la galería"
```

### 3. La clave

Hazla **en tu equipo**, con [minisign](https://jedisct1.github.io/minisign/) 2.0 o más nuevo:

```sh
minisign -G -E -p gallery.pub -s gallery.key
```

- `-E` hace falta: sin ella, minisign 2 crea otra clase de clave que estos scripts no usan. Con minisign 0.12 o anterior, sobra.
- Ponle una contraseña larga, y guarda las dos cosas en tu gestor de contraseñas y en una copia fuera de línea. Sin ellas no se puede publicar nada más con esa clave.
- `gallery.key` y su contraseña **no van nunca** al repositorio, a un chat, a un correo ni a un asistente. Si pasan por ahí, haz otra clave.
- `gallery.pub` sí es pública: va en la raíz de este repositorio, y su segunda línea (`RW…`) en `GALLERY_KEY`, en `src-tauri/core/src/karaoke/characters/gallery.rs` de ymd.

### 4. El entorno `gallery`

En **Settings → Environments → New environment**, con el nombre `gallery`:

| Opción                                                         | Cómo                | Por qué                                                                                      |
| -------------------------------------------------------------- | ------------------- | -------------------------------------------------------------------------------------------- |
| **Required reviewers**                                         | Tú                  | Nada se publica sin que alguien lo acepte                                                    |
| **Allow administrators to bypass configured protection rules** | Desmarcada          | Ni tú te puedes saltar ese paso                                                              |
| **Prevent self-review**                                        | Desmarcada          | Si solo hay una persona, nadie podría aceptar tus propuestas ni retirar. Márcala si sois dos |
| **Deployment branches and tags**                               | Solo la rama `main` | Una tarea cambiada en otra rama no llega a la clave                                          |

Los dos secretos van en ese entorno, no en los del repositorio. `gh` los cifra antes de enviarlos, y la contraseña la pide sin enseñarla:

```sh
gh secret set GALLERY_KEY --env gallery -R Sakuori/ymd-skins < gallery.key
gh secret set GALLERY_KEY_PASSWORD --env gallery -R Sakuori/ymd-skins
```

En PowerShell, la primera es `Get-Content -Raw gallery.key | gh secret set GALLERY_KEY --env gallery -R Sakuori/ymd-skins`. Después borra el `gallery.key` que quedó suelto.

### 5. Las ramas

En **Settings → Rules → Rulesets**, dos reglas:

- `main`: con pull request, con **check** en verde, sin borrarla ni reescribirla.
- `gallery`: **Restrict deletions** y **Block force pushes**, y nada más. Con **Restrict updates** o con pull request, la tarea que publica no podría escribir en ella.

La rama `gallery` no se crea a mano: la hace el primer personaje. No la borres ni la edites. La lista solo sigue desde una bien firmada, y ymd no acepta una con un número menor que la última que vio.

### 6. El primer personaje

Es **Xolo**. Abre el formulario como cualquiera, con los datos y la hoja de [`characters/xolo`](characters/xolo), y acéptalo. Si es la propuesta 1, su id será `xolo-1`. Sirve para probar todo el camino: mira [la lista del final](#por-probar-con-el-repositorio-de-verdad).

## Aceptar

1. Llega una propuesta, y en unos minutos tiene una respuesta. Si no está en orden, no hay nada que hacer: su autor la edita y se revisa otra vez.
2. Si está en orden, abre **Ver la copia limpia** en la respuesta. Es una página con lo que se publicaría: el personaje montado, su hoja y su dibujo pequeño, sobre el fondo oscuro de ymd y sobre uno claro, y sus datos. De un escenario enseña [otras cosas](#qué-mirar-en-un-escenario).
3. **Decide con esa página, no con la imagen de la propuesta.** Esa es el archivo que se envió: puede verse distinta, o esconder algo blanco sobre el fondo blanco de GitHub.
4. Mira en la respuesta si es nuevo o **reemplaza** a otro, y a cuál.
5. Pulsa el **código** de la respuesta. Lleva a la ejecución que espera, donde la tarea se llama **Publish** y el código.
6. Compara los tres: el de la página, el de la respuesta y el de la tarea. Si son iguales, pulsa **Review deployments → gallery → Approve and deploy**. Si alguno es distinto, la editaron mientras mirabas: vuelve a la propuesta y empieza otra vez.

Entra siempre desde la respuesta, no desde la lista de **Actions**: ahí todas las de una propuesta se llaman igual. Al terminar, la propuesta se cierra sola con el id. Se pueden aceptar varias seguidas.

Lo que decides tú es lo que la máquina no puede ver: si el dibujo es de otra persona, un personaje conocido, alguien real o una marca, y si ofende. Mira también el nombre y el autor. Para verlo cantar, guarda la hoja y los datos de la propuesta en una carpeta, y en ymd pulsa **Probar mi carpeta**.

**Si no la aceptas**, pulsa **Reject**, escribe en la propuesta por qué, y ciérrala si no tiene arreglo.

**Si la editan mientras espera**, esa aprobación ya no vale y sale otra, con otro código. Una que espera 30 días caduca: se edita la propuesta para que se revise de nuevo.

**Si la misma persona usa el mismo nombre**, es una versión nueva de su personaje, con el mismo id. Da igual que cambie las mayúsculas o los espacios. Se sabe por quién abrió la propuesta de la primera, así que no borres propuestas publicadas. Con otro nombre, u otra persona, es otro personaje, aunque sus ids se parezcan. Cada propuesta da un solo personaje o un solo escenario: para otro hace falta otra, aunque la primera se edite y pase al otro formulario. Un personaje y un escenario con el mismo nombre no se reemplazan.

### Qué mirar en un escenario

La página lo enseña montado como en ymd: a oscuras, encendido, en flor y con el telón cerrado. Mira en ella:

- **Las uniones.** La cenefa y el suelo salen tres veces seguidas. Si se ve dónde termina una y empieza la otra, pide que lo arregle: ningún programa lo comprueba.
- **El centro.** El lado derecho es el izquierdo en espejo. Busca letras, que saldrían al revés, y mitades que no se juntan en el telón o en lo que florece.
- **Las piezas enteras.** Los faroles cuelgan de arriba, la rama entra por la izquierda y nada flota ni sale cortado.
- **Lo que es.** Además de la [regla 2](RULES.md#reglas) de siempre: lugares de un juego, una serie o una película, edificios y símbolos de una marca, un país o una religión, y nada sagrado como adorno.
- **Quien canta.** Si el fondo es tan claro o tiene tanto detalle que el personaje se pierde delante, dilo.

### Cuándo se ve en ymd

GitHub guarda la lista 5 minutos (`max-age=300`), así que ese tiempo puede seguir llegando la anterior. A quien ya vio la nueva y recibe la anterior, ymd le dice **La galería no se pudo comprobar**: no acepta volver atrás. Se arregla solo al pasar esos minutos. No publiques ni retires otra vez por eso.

## Retirar

En **Actions → Withdraw → Run workflow**, escribe el id, como `luna-12`, y acéptalo. Es igual para un personaje y para un escenario: el id se busca en las dos listas. Desaparece de la suya y sus dibujos se borran de la rama. Ese id no vuelve: si se arregla, hace falta otra propuesta.

- ymd deja de ofrecerlo la próxima vez que lee la lista, que [puede tardar 5 minutos](#cuándo-se-ve-en-ymd). Quien ya lo tiene lo conserva.
- La hoja sigue en la historia de `gallery`. Si tiene que desaparecer del todo, por ejemplo por una reclamación legal, hay que quitar un momento la regla de esa rama, reescribirla sin esos archivos y pedir a GitHub que limpie lo que guarda. La propuesta también enseña el dibujo: bórralo de ahí.

Los reportes llegan como issues con la etiqueta `report`. Contéstalos, y retira lo que haga falta.

## Lo que mira la máquina, y lo que no

| Mira                                                                      | No puede saber                             |
| ------------------------------------------------------------------------- | ------------------------------------------ |
| Que la propuesta solo tiene los campos de uno de los dos formularios      | Si el dibujo es de quien lo envía          |
| Que hay una sola imagen, y está en GitHub                                 | Si es un personaje conocido o alguien real |
| Que la hoja es un PNG normal, y cada pieza está en su casilla             | Si ofende                                  |
| Que los datos no traen nada que no se conoce                              | Si queda bien                              |
| Que lo que se publica es la copia que se revisó, y la propuesta no cambió | Si el nombre o el autor engañan a alguien  |

Cada persona tiene una propuesta abierta a la vez, sea de un personaje o de un escenario: la primera es la que cuenta.

### Cuántos caben

**Personajes.** ymd lee una lista de 2 MB como mucho. Casi todo lo ocupa el dibujo pequeño de cada personaje, así que **se llena cerca de los 100**, mucho antes del máximo de 500. Al publicar, el final del registro dice por cuánto va: «The list is at 45 % of what ymd reads».

Si el siguiente no cabe, no se publica y la galería se queda como estaba. La tarea lo dice: «The list is full, so nothing changed». Retirar uno hace sitio para otro.

**Escenarios.** Sus dibujos pequeños van aparte, así que en su lista, de 1 MB, caben los 500 que puede haber. El porcentaje que dice el registro es el de esos 500.

**Al pasar del 80 % hay que partir la lista** de los personajes, y eso empieza en ymd: una versión que lea los dibujos pequeños aparte, o varias listas, todas firmadas. Los scripts se cambian cuando esa versión ya esté publicada, porque las anteriores solo entienden una lista entera. Subir el límite de 2 MB también necesita una versión nueva de ymd.

## Cambiar la clave

Cada ymd lleva una sola clave pública. Las versiones que tengan la antigua dejan de abrir la galería cuando las listas se firman con la nueva: avisan de que no se pudo comprobar, y los personajes descargados siguen ahí. Por eso solo se cambia si hace falta.

1. Haz otra, como en [el paso 3](#3-la-clave).
2. En este repositorio, cambia el nombre de `gallery.pub` a `gallery.old.pub` y pon la nueva como `gallery.pub`.
3. Cambia los dos secretos del entorno.
4. Pon la nueva en `GALLERY_KEY` de ymd, y publica esa versión.
5. En **Actions → Withdraw**, ejecuta sin escribir un id: firma las dos listas con la nueva, a la vez. Si todavía no hay escenarios, deja su lista vacía y firmada.
6. Borra `gallery.old.pub`.

**Si alguien pudo ver la clave**, borra ya los dos secretos del entorno y haz lo mismo sin esperar. Para engañar a alguien, además de la clave tendría que poder escribir en este repositorio: revisa también tu cuenta y los últimos commits de `gallery`.

## Por probar con el repositorio de verdad

La documentación de GitHub no dice esto, o aquí no se pudo ver. Pruébalo con Xolo antes de anunciar la galería. Donde algo no sea como se espera, la propuesta no se publica.

- [ ] Cómo escribe GitHub la hoja que se arrastra en el campo **Hoja · Sheet**. Se aceptan una imagen (`<img>` o `![]()`), un enlace y la dirección sola, siempre una.
- [ ] Que ymd rellena el nombre, el autor y los datos al abrir el formulario.
- [ ] Que **review** descarga el repositorio sin ningún permiso, y la hoja sin cuenta.
- [ ] Que `ymd-karaoke` arranca en `ubuntu-24.04`, que necesita `libasound.so.2`.
- [ ] Que **Ver la copia limpia** se abre en el navegador, sin descargar nada, y se ven los dibujos. GitHub lo dice para un HTML sin comprimir, pero no qué le deja hacer. Si se descarga, al abrirla se ve igual.
- [ ] Que la tarea que espera se llama **Publish** y el código, también en la ventana donde se acepta.
- [ ] Que al editar una propuesta se cancela la aprobación que esperaba. Si no se cancela, acepta la antigua: tiene que fallar con «The proposal was edited after its review».
- [ ] Que al rechazar una aprobación, la respuesta dice que no se publicó.
- [ ] Que puedes aceptar una propuesta tuya y una retirada, y que no te deja saltarte el paso.
- [ ] Que la regla de `gallery` deja crear la rama y escribir en ella, y no deja reescribirla.
- [ ] Que dos propuestas pueden esperar a la vez, y se publican las dos.
- [ ] Que ymd abre la galería, descarga a Xolo y deja de ofrecerlo al retirarlo.

Con el primer escenario:

- [ ] Que ymd rellena el nombre y el autor de **Escenario · Stage**, y que GitHub deja arrastrar una hoja de 5 a 8 MB.
- [ ] Que la página enseña las cuatro escenas, y la luz de los faroles se suma al fondo.
- [ ] Que `stages.json` y los dos dibujos salen en la rama, y `gallery.json` no cambia.
- [ ] Que ymd lo descarga y deja de ofrecerlo al retirarlo.
