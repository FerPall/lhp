# HIERRO INDEX

Herramienta web personal para seguir cuentas de *League of Legends*: permite mantener una lista de jugadores, consultar su rango y actividad reciente, y mostrar una acción de copia de comando de espectador cuando hay una partida activa.

> Proyecto personal desarrollado desde cero por **David Fernández Palmeiro**.

## Estado del proyecto

El repositorio contiene una interfaz estática en HTML, CSS y JavaScript, junto con funciones serverless en `functions/api/` que consultan la API de Riot Games. Las funciones requieren un entorno compatible con **Cloudflare Pages Functions** y una variable secreta de Riot.

La revisión del código permite verificar la implementación de las consultas y de la interfaz descritas abajo. No se ha ejecutado el proyecto ni se ha probado con una clave válida; por tanto, la disponibilidad efectiva de la API depende de la configuración de despliegue y de los límites/respuestas de Riot.

## Funcionalidades

### Implementadas en el código

- Añadir jugadores mediante Riot ID (nombre y etiqueta) y conservar los jugadores fichados en `localStorage` del navegador.
- Consultar el estado de los jugadores mediante una función del servidor y mostrar rango SoloQ, victorias/derrotas y porcentaje de victorias cuando hay datos.
- Consultar si una cuenta está en partida; cuando la API devuelve una partida, mostrar modo, tiempo transcurrido y compañeros de equipo.
- Consultar el resultado, campeón y KDA de la última partida disponible, además de los compañeros de equipo cuando se recuperan correctamente.
- Resaltar una partida activa y activar una alarma de audio al detectar una partida nueva. La interfaz incluye un control para activar o desactivar el sonido.
- Mostrar iconos de perfil desde Data Dragon y un enlace externo a OP.GG.
- Ofrecer una acción para copiar al portapapeles un comando de espectador de Windows. La aplicación no inicia el cliente ni entra directamente en la partida.
- Página «Scout» para solicitar candidatos Iron IV y ficharlos en la lista local.

### Parciales o pendientes de verificar

- **Scout:** la función serverless devuelve propiedades llamadas `winRate` y `leaguePoints`, pero la interfaz de `scout.html` intenta leer `wr` y `lp`. Por esa discrepancia, esos valores pueden aparecer vacíos en las tarjetas; el fichaje está implementado, pero conviene corregir y probar el contrato entre ambos lados.
- **Seguimiento en vivo:** el cliente puede consultar el estado y detectar cambios de partida, pero no se ha verificado en ejecución el intervalo o la frecuencia de actualización.
- **Espectador:** se copia un comando con parámetros de la partida; para usarlo se necesita el cliente de League of Legends instalado en la ruta que presupone el comando y ejecutarlo manualmente en Windows.
- No se encontró una suite de pruebas, configuración de compilación ni documentación de despliegue en el árbol revisado.

## Tecnologías

| Tecnología | Uso comprobado |
| --- | --- |
| HTML5 | Estructura de las páginas `index.html` y `scout.html`. |
| CSS | Estilos y diseño adaptable en `style.css`, con algunas reglas adicionales dentro de `scout.html`. |
| JavaScript (Vanilla) | Interfaz, almacenamiento local, peticiones `fetch` y procesamiento de respuestas. |
| Cloudflare Pages Functions | Funciones serverless exportadas como `onRequest` en `functions/api/`. |
| Riot Games API | Datos de cuenta, invocador, liga, partida activa e historial de partidas. |
| Data Dragon | Iconos de perfil cargados desde el CDN público de League of Legends. |
| Google Fonts | Fuente JetBrains Mono. |

No se observa uso de frameworks JavaScript, gestor de paquetes, bundler ni dependencias de terceros instaladas mediante el proyecto. El audio de alarma y el cursor personalizado son recursos locales en `sonidos/`.

## Arquitectura y estructura

```text
.
├── index.html                 # Página principal de seguimiento
├── scout.html                 # Página para buscar y fichar cuentas Iron IV
├── script.js                  # Lógica del panel principal
├── style.css                  # Estilos compartidos
├── functions/
│   └── api/
│       ├── status.js          # Estado, rango, partida activa e historial
│       └── scout.js           # Selección de candidatos Iron IV
└── sonidos/
    ├── alarma.mp3             # Alarma de partida nueva
    └── hierro.png             # Cursor personalizado
```

La interfaz se comunica con las funciones del servidor mediante rutas `/api/...`. `status.js` procesa una lista de cuentas enviada en el cuerpo JSON de una petición y consulta Riot por cada cuenta. `scout.js` obtiene candidatos y devuelve sus Riot IDs y estadísticas de liga. La clave de Riot se lee en el entorno serverless y no debe incorporarse al JavaScript que se entrega al navegador.

## Integración con Riot Games API

Las funciones consultan las siguientes rutas, visibles en el código:

| Ruta consultada | Uso | Región configurada |
| --- | --- | --- |
| `GET /riot/account/v1/accounts/by-riot-id/{gameName}/{tagLine}` | Resolver el Riot ID y obtener el PUUID. | `europe` |
| `GET /riot/account/v1/accounts/by-puuid/{puuid}` | Recuperar Riot ID de participantes. | `europe` |
| `GET /lol/summoner/v4/summoners/by-puuid/{puuid}` | Obtener el identificador de invocador y el icono de perfil. | `euw1` |
| `GET /lol/league/v4/entries/by-summoner/{summonerId}` | Obtener rango, victorias y derrotas de SoloQ. | `euw1` |
| `GET /lol/spectator/v4/active-games/by-summoner/{summonerId}` | Comprobar partida activa y recuperar datos necesarios para la vista de partida. | `euw1` |
| `GET /lol/match/v5/matches/by-puuid/{puuid}/ids?start=0&count=1` | Obtener el identificador de la partida más reciente. | `europe` |
| `GET /lol/match/v5/matches/{matchId}` | Obtener resultado, KDA, campeón y participantes de esa partida. | `europe` |
| `GET /lol/league/v4/entries/RANKED_SOLO_5x5/IRON/IV?page=1` | Obtener candidatos para la página Scout. | `euw1` |

El código añade la clave a las peticiones a Riot mediante el parámetro `api_key`. La consulta se realiza desde las funciones del servidor, no desde el navegador.

### Requisitos de la clave de Riot

- Configura una variable de entorno llamada `RIOT_API_KEY` en el entorno donde se ejecutan las funciones.
- Obtén y administra la clave desde los recursos oficiales de desarrolladores de Riot Games. Las condiciones, vigencia, cuotas y requisitos aplicables dependen del tipo de clave y de las reglas vigentes de Riot; consulta su documentación oficial.
- No publiques la clave, no la incluyas en el repositorio ni la pongas en código frontend. Si una clave se expone, rótala desde Riot.
- El código revisado no permite confirmar qué tipo de clave se utiliza ni garantiza que esté habilitada para producción.

## Instalación, configuración y ejecución

El repositorio no incluye `package.json`, scripts de instalación ni configuración de compilación. La interfaz puede servirse como archivos estáticos, pero sus funciones `/api/status` y `/api/scout` requieren un runtime compatible con Pages Functions y la clave de Riot.

### Despliegue en Cloudflare Pages

1. Importa el repositorio en Cloudflare Pages y conserva la estructura de archivos, incluida la carpeta `functions/`.
2. Configura el proyecto como sitio estático sin paso de compilación: no hay comando de build definido en el repositorio y los archivos HTML están en la raíz.
3. En la configuración de variables de entorno/secrets del proyecto, añade `RIOT_API_KEY` con tu propia clave. No escribas la clave en el README ni en archivos versionados.
4. Despliega y comprueba las páginas principal y Scout, y las rutas `/api/status` y `/api/scout`.

Los nombres exactos de las opciones del panel pueden variar. La documentación de Cloudflare Pages debe consultarse para la configuración vigente de Functions y variables de entorno.

### Ejecución local

Con Node.js y Wrangler disponibles, se puede probar Pages Functions localmente desde la raíz:

```bash
npx wrangler pages dev .
```

Para proporcionar la clave localmente, crea un archivo `.dev.vars` en la raíz (no lo subas al repositorio):

```dotenv
RIOT_API_KEY=TU_CLAVE_DE_RIOT
```

Después, abre la URL local que indique Wrangler. No se incluye `.dev.vars.example` ni configuración de Wrangler en el repositorio revisado; esta guía describe el flujo estándar de Pages Functions y debe validarse con la versión instalada de Wrangler. No uses un servidor estático simple para probar las rutas de API, porque no ejecutará las funciones.

## Capturas

No se encontraron capturas de pantalla en el repositorio revisado.

## Privacidad y seguridad

- La lista de seguimiento se guarda en `localStorage` del navegador; no se observa una cuenta de usuario ni sincronización entre dispositivos.
- `RIOT_API_KEY` debe existir únicamente en el entorno de servidor. No la añadas a `script.js`, HTML ni al repositorio.
- El botón de espectador copia un comando de Windows que contiene datos de conexión de la partida. Revisa el comando antes de ejecutarlo y compártelo con cuidado.

## Autoría

Proyecto personal desarrollado desde cero por **David Fernández Palmeiro**.

## Aviso

HIERRO INDEX es un proyecto personal no oficial. League of Legends y Riot Games son marcas de sus respectivos propietarios. La integración depende de la API de Riot Games y de su disponibilidad y condiciones vigentes.
