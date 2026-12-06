# Gladys Stellarium

[English](README.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · **Español**

[![Licencia: Apache-2.0](https://img.shields.io/badge/licencia-Apache--2.0-blue.svg)](LICENSE)
[![Última versión](https://img.shields.io/github/v/release/William-De71/gladys-stellarium?sort=semver)](https://github.com/William-De71/gladys-stellarium/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/William-De71/gladys-stellarium/release.yml?branch=main&label=CI)](https://github.com/William-De71/gladys-stellarium/actions/workflows/release.yml)
[![Gladys](https://img.shields.io/badge/Gladys-%E2%89%A5%205.3.0-2f6fb5)](https://gladysassistant.com)

![Stellarium para Gladys Assistant](cover.jpg)

Una integración externa de [Gladys Assistant](https://gladysassistant.com) para [Stellarium](https://stellarium.org), el planetario libre. Gladys controla el cielo del PC del salón, de la TV box o del proyector de cúpula, escribe mensajes en él y sabe qué planetas están visibles esta noche.

## Funciones

- **Un dispositivo, el planetario**: once interruptores de visualización (atmósfera, suelo, puntos cardinales, líneas, nombres y figuras de constelaciones, cuadrículas acimutal y ecuatorial, nombres de planetas, objetos de cielo profundo, modo nocturno), el tiempo en marcha, el paisaje, la cultura del cielo y el guion como listas con las opciones de Stellarium, el objeto seleccionado.
- **Acciones de escena**: apuntar a un objeto, leer un objeto (¿sobre el horizonte? altura, magnitud, salida, tránsito, puesta), ejecutar o detener un guion, **escribir un mensaje en el cielo**, ajustar el tiempo y su velocidad, ajustar la vista, situar Stellarium en una casa de Gladys.
- **Disparadores de escena**: un objeto seleccionado en Stellarium, un guion que empieza o termina, Stellarium en línea o sin conexión.
- **Widgets del panel**: el planetario, y la Luna y los planetas calculados por Stellarium.
- Solo en local, mediante el complemento Remote Control incluido en Stellarium; inglés, francés, alemán y español en todas partes.

## Cómo funciona

![Arquitectura: el contenedor de la integración lee y controla Stellarium mediante su complemento Remote Control, en la red local (ilustración)](docs/assets/architecture.svg)

```mermaid
flowchart LR
  G[(Gladys)] -- "REST /api/integration/v1/* + WebSocket" --> I[contenedor gladys-stellarium]
  I -- "el dispositivo, estados cambiados, eventos de escena, widgets" --> G
  I -- "GET /api/main/status?propId=n (cada 2 s), /api/scripts/status" --> S[Stellarium, Remote Control :8090]
  I -- "POST /api/stelproperty/set, /api/main/focus, /api/scripts/run…" --> S
```

De una escena a un mensaje en el cielo:

```mermaid
sequenceDiagram
  participant U as Usuario
  participant G as Gladys
  participant I as Integración
  participant S as Stellarium
  I->>S: GET /api/main/status?propId=-2 (todas las propiedades una vez)
  I->>S: paisajes, culturas del cielo, guiones
  I->>G: dispositivo descubierto «Stellarium»
  U->>G: Descubrir, añadir el planetario
  I->>G: estados (interruptores, tiempo, listas, selección)
  U->>S: pulsa Saturno
  I->>G: evento de escena object_selected (Saturno, planeta, 26°)
  G->>I: acción de escena show_message «¡La cena está lista!»
  I->>S: POST /api/scripts/direct (LabelMgr.labelScreen, core.wait)
```

![Una captura real de Stellarium 26.3 (instancia de prueba) con el mensaje «Gladys: dinner is ready!» escrito por la acción show_message](docs/assets/stellarium-message.jpg)

### Transporte

`transports: ["local"]`: la integración solo habla con el Stellarium de tu red, en HTTP simple en el puerto de Remote Control (8090 por defecto). Nada sale de tu casa. El único permiso es `location`: la acción «Situar Stellarium en una casa» lee la posición de la casa elegida y la envía a tu Stellarium, a ningún otro sitio. El contenedor no guarda nada en `/data`.

## Dispositivos y funciones

| Función                                                                                                                                                                                     | Categoría / tipo    | Valores                                                |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- | ------------------------------------------------------ |
| Atmósfera, suelo, puntos cardinales, líneas, nombres y figuras de constelaciones, cuadrícula acimutal, cuadrícula ecuatorial, nombres de planetas, objetos de cielo profundo, modo nocturno | `switch` / `binary` | 0 apagado, 1 encendido                                 |
| Tiempo en marcha                                                                                                                                                                            | `switch` / `binary` | 0 en pausa, 1 en marcha (vuelta a la velocidad real)   |
| Paisaje, cultura del cielo                                                                                                                                                                  | `text` / `select`   | los identificadores que lista Stellarium               |
| Guion                                                                                                                                                                                       | `text` / `select`   | «Ningún guion» (lo detiene) o un guion, que se ejecuta |
| Objeto seleccionado                                                                                                                                                                         | `text` / `text`     | el nombre que muestra Stellarium, solo lectura         |

Un interruptor cuyo módulo está desactivado en Stellarium se omite. Las listas siguen lo que tiene tu Stellarium (los paisajes y guiones añadidos aparecen tras «Probar la conexión» o una búsqueda).

## Disparadores, acciones de escena y widgets

![Ilustración generada de los dos widgets: el planetario con el campo de visión, el tiempo, el lugar, la selección y el guion, y los planetas visibles — no es una captura de pantalla](docs/assets/widgets.es.png)

Widgets:

- **Planetario**: campo de visión; Stellarium en línea, tiempo (ahora, en pausa, ×3600…), lugar, objeto seleccionado, guion; **Volver a ahora**, **Pausa** o **Reanudar**, **Detener el guion**, **Apuntar a la Luna**.
- **Planetas visibles**: la Luna y los siete planetas para el lugar y la hora de Stellarium, los visibles primero y los más altos delante, con altura y magnitud; salida, tránsito, puesta, acimut y constelación al tocar.

Disparadores: **Se selecciona un objeto en Stellarium** (filtro: objeto), **Empieza** y **termina un guion de Stellarium** (filtro: archivo del guion), **Stellarium pasa a estar en línea o sin conexión**. Nunca se disparan por lo que hace Gladys: apuntar a Marte desde una escena no dispara «se selecciona un objeto».

Acciones: **Apuntar Stellarium a un objeto** (centrarlo, acercarse, solo seleccionarlo), **Leer un objeto** (salidas: encontrado, sobre el horizonte, altura, acimut, tipo, magnitud, salida, tránsito, puesta, constelación), **Ejecutar un guion** y **Detener el guion**, **Escribir un mensaje en el cielo** (duración, tamaño, color), **Ajustar el tiempo** (una fecha y una velocidad, o volver a ahora), **Ajustar la vista** (acimut, altura, campo de visión), **Situar Stellarium en una casa**.

Ejemplos:

- Al atardecer → situar Stellarium en la casa, volver a ahora → leer Júpiter → enviar «Júpiter: altura {altitude}°, se pone a las {set}» con las salidas de la acción.
- Cuando llaman a la puerta → escribir «Alguien en la puerta» en el cielo durante 15 s.
- Cuando alguien selecciona la Luna en Stellarium → bajar las luces del salón.

## Requisitos

- Gladys Assistant **5.3.0** o posterior (las instancias anteriores no pueden instalarla).
- Stellarium (probado con la 26.3) en un ordenador de tu red, con el complemento **Remote Control** cargado al inicio, su servidor activado automáticamente y el puerto accesible desde Gladys (8090 por defecto; permítelo en el cortafuegos de ese ordenador).

## Instalación

- **Desde la tienda**: Integraciones → Stellarium → Instalar.
- **Desde la URL del repositorio**: Integraciones → integración externa → `https://github.com/William-De71/gladys-stellarium`.
- **Modo desarrollador**: ejecuta `npm start` con las variables que da Gladys (ver Desarrollo).

## Configuración

| Campo o botón           | Por defecto | Significado                                                      |
| ----------------------- | ----------- | ---------------------------------------------------------------- |
| Dirección de Stellarium | —           | Dirección IP o nombre del ordenador (`192.168.1.20`, `pc.local`) |
| Puerto                  | 8090        | Puerto de Remote Control                                         |
| Contraseña (opcional)   | —           | Solo si «Usar contraseña» está marcado en Remote Control         |
| Probar la conexión      | —           | Versión, lugar, guiones, paisajes, hora y selección              |

## Uso

1. En Stellarium: Configuración (F2) → Complementos → Remote Control → «Cargar al inicio», reinicia y marca «Servidor activado» y «Activar automáticamente al inicio».
2. En Gladys: Integraciones → Stellarium → Configuración, introduce la dirección, pulsa **Probar la conexión**.
3. **Descubrir**, y añade el planetario.
4. Añade los widgets **Planetario** y **Planetas visibles** a un panel, y escribe tus escenas.

## Desarrollo

```bash
npm install
npm test                       # node --test, nunca toca la red
npm run lint                   # ESLint
npm run format:check           # Prettier
npx github:GladysAssistant/integration-store . --skip-image-check
scripts/build-cover.sh         # cover.jpg a partir de docs/assets/cover.svg
docs/illustrations/render.sh   # docs/assets/widgets.<lang>.png
```

En local, el SDK lee `GLADYS_HOST_API_URL`, `GLADYS_INTEGRATION_TOKEN` y `GLADYS_INTEGRATION_SELECTOR` (que da Gladys en modo desarrollador), y la integración lee `TZ` (primera suposición del idioma). `DEBUG=gladys-integration-sdk` muestra los registros del SDK. Sirve cualquier Stellarium con Remote Control; la página Swagger de la API está en `http://<dirección>:8090/docs/index.html`.

El cliente usa `node:http`, no `fetch`: el servidor web de Stellarium lee los nombres de las cabeceras con sus mayúsculas, y el `content-length` en minúsculas de `fetch` deja sin leer el cuerpo del formulario. Las pruebas cubren el cliente (nombres de cabeceras, Basic con usuario vacío, respuestas «error:» en HTTP 200, 401, 404), las funciones de tiempo, vista y guion, el dispositivo (campos exigidos por el descubrimiento, pares categoría / tipo, estados), los eventos de escena, los widgets (`validateWidgetContent`), el manifiesto, los cuatro idiomas, el script de release y toda la integración frente al falso Gladys del SDK y un falso Stellarium construido con respuestas capturadas en Stellarium 26.3. `test/structure.test.js` congela todas las claves que guardan los usuarios.

## Proceso de release

![Pipeline de release (ilustración)](docs/assets/release-pipeline.svg)

Cada fusión en `main` ejecuta la CI y calcula la versión a partir de los [Conventional Commits](https://www.conventionalcommits.org/) desde la última etiqueta: `feat` → menor, `fix` / `perf` → parche, `!` o `BREAKING CHANGE` → mayor (una menor por debajo de 1.0.0); `docs`, `chore`, `ci`, `test`, `style`, `refactor`, `build` solos no publican nada. Se genera la sección del changelog, se sube la etiqueta, se construye la imagen multiarquitectura, luego `main` recibe el commit de release, se crea la GitHub Release y un último job comprueba la imagen pública, el validador de la tienda y el topic.

- El título del pull request se convierte en el commit squash y luego en la línea del changelog: escríbelo en inglés, para el usuario (`pr-title.yml` lo comprueba). No edites nunca `CHANGELOG.md` a mano.
- La 1.0.0 es una decisión: Actions → Release → Run workflow con `release-as: 1.0.0`. `dry-run` muestra la versión y las notas sin publicar.
- **Rama protegida**: los rulesets exigen un pull request en `main` y bloquean las etiquetas `v*`; solo pasan el mantenedor y las deploy keys. La release sube con la deploy key del entorno `release` (secreto `RELEASE_DEPLOY_KEY`, solo `main`): una ejecución desde otra rama nunca la obtiene. `build.yml` y `github-release.yml` no arrancan con una etiqueta: la release los llama, o lánzalos a mano (Actions → Run workflow, con `version` para la imagen) para terminar una release.
- Tras la primera release, haz público el paquete `ghcr.io` (Package settings → Change visibility), o Gladys no podrá descargarlo.

## Solución de problemas

Ver [docs/es.md](docs/es.md#solución-de-problemas). Informa de los problemas con las versiones de Gladys, de la integración y de Stellarium, el resultado de «Probar la conexión» y los registros de la integración.

## Contribuir

Los issues y pull requests son bienvenidos. Ejecuta `npm run format:check && npm run lint && npm test` antes de abrir un pull request, y mantén sin cambios todos los identificadores externos y claves guardadas (ver [CLAUDE.md](CLAUDE.md)).

## Seguridad

Ver [SECURITY.md](SECURITY.md): informa de las vulnerabilidades en privado. Remote Control no cifra nada y, sin contraseña, cualquiera en tu red puede controlar tu Stellarium, con o sin Gladys: pon una contraseña si tu red es compartida y nunca abras su puerto a Internet. Los mensajes del cielo los construye la integración como simples cadenas: ningún código escrito en una escena se ejecuta en Stellarium.

## Capturas pendientes

Las imágenes de los widgets son ilustraciones, no capturas; el cielo con el mensaje es una captura real de un Stellarium de prueba. Las capturas reales de Gladys irán en `docs/assets/screenshots/` (PNG, 1280 × 800): `configuration.png` (dirección, puerto, «Probar la conexión»), `discovery.png` (el planetario), `device.png` (sus interruptores y listas), `scene.png` (la acción «Escribir un mensaje en el cielo»).

## Licencia

[Licencia Apache 2.0](LICENSE) — ver también [NOTICE](NOTICE). Stellarium es software libre (GPL-2.0) de los desarrolladores de Stellarium; esta integración no está afiliada al proyecto Stellarium, los datos del protocolo vienen de la documentación de Remote Control, no se copió código. Gracias a la documentación y al SDK de Gladys.
