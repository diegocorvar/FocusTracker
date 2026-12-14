# CONTEXTO_PROYECTO — FocusTracker

> Base de conocimiento técnica para continuar el desarrollo. Estado al 2026-12-14: rama `main`, último commit `0f13ff2 feat(final): add review weekly and monthly reports`. Todo lo posterior (BD en `userData`, empaquetado, tiempo estimado, Pomodoro, guardado al cerrar y arreglos de Reports) está **sin commitear** al redactar esto (ver §7).
>
> Nota: no es un proyecto de Visual Studio/.NET. No hay `.sln`, `.csproj` ni NuGet. Es una app de escritorio **Electron + JavaScript vanilla**. Lo que en .NET serían `.csproj`/`App.config` aquí es `package.json`; los paquetes NuGet equivalen a las dependencias npm.

---

## 1. Visión General y Stack Tecnológico

**Propósito:** cronómetro personal de concentración ("focus tracker") para escritorio. El usuario crea tareas (opcionalmente con un tiempo estimado), selecciona una, arranca el cronómetro y el tiempo acumulado se asigna a esa tarea. Puede activar un ciclo Pomodoro. Al terminar marca las tareas como completadas y consulta reportes (gráfica circular diaria por tarea; gráfica de barras con el total por día en semana/mes).

**Stack:**

| Elemento | Detalle |
|---|---|
| Lenguaje | JavaScript (ES2020+), HTML5, CSS3. Sin TypeScript, sin bundler, sin framework de UI. |
| Runtime | Electron `^42.3.0` (proceso main en Node, CommonJS: `"type": "commonjs"`). |
| Tipo de app | App de escritorio de una sola ventana (`BrowserWindow`), objetivo Windows x64. |
| Base de datos | SQLite vía `sqlite3 ^6.0.1` (driver nativo) + `sqlite ^5.1.1` (wrapper con promesas). |
| Preferencias | `localStorage` del renderer (solo los ajustes del Pomodoro). |
| Gráficas | `chart.js ^4.5.1` + `chartjs-plugin-autocolors ^0.3.1`, cargados como `<script>` UMD desde `node_modules`. |
| Empaquetado | `electron-builder ^26.15.2`: instalador NSIS x64, `appId: com.diegoat.focustracker`, icono `build/icon.ico`, salida `dist/`. |
| Declarada sin uso | `update-electron-app ^3.2.0` (no se importa en ningún archivo). |
| Tests | Ninguno en el repositorio (`npm test` falla a propósito). |

**Scripts (`package.json`):**
- `npm start` → `electron .` (entrada `main: ./js/main.js`).
- `npm run pack` → `electron-builder --dir` (build sin instalador).
- `npm run dist` → `electron-builder` (instalador NSIS).

**Ojo:** la app instalada (`%LOCALAPPDATA%\Programs\FocusTracker`) no refleja el código fuente hasta que se regenera el instalador y se reinstala. El instalador que había en `dist/` es del 2026-06-09 y no incluye las funciones nuevas. Instalada y `npm start` comparten los mismos datos: no conviene tener ambas abiertas a la vez.

---

## 2. Estructura del Proyecto (Árbol Comentado)

```
FocusTracker/
├── package.json            # Manifiesto npm: entrada, scripts, deps, config de electron-builder ("build")
├── package-lock.json
├── README.md               # Mínimo (una línea)
├── CONTEXTO_PROYECTO.md    # Este documento
├── .gitignore              # Ignora node_modules/, dist/, build/, out/, .vscode/, *.db, logs
├── html/
│   └── index.html          # ÚNICA vista: nav, #stopwatch-window (reloj, Pomodoro, tareas), #reports-window y aviso emergente
├── js/
│   ├── main.js             # MAIN: ventana, BD, ipcMain, guardado antes de cerrar y notificaciones nativas
│   ├── preload.js          # Puente contextBridge → window.electronAPI (18 métodos)
│   ├── database.js         # Conexión SQLite singleton, creación del esquema y migraciones
│   ├── taskController.js   # Capa de acceso a datos: 15 funciones async con SQL parametrizado
│   ├── variables.js        # RENDERER: constantes, sonidos, referencias DOM y estado global compartido
│   ├── navbar-logic.js     # RENDERER: cambio entre ventana Stopwatch y Reports
│   ├── alerts-logic.js     # RENDERER: aviso en pantalla + sonido + notificación nativa
│   ├── stopwatch-logic.js  # RENDERER: cronómetro, límites de tiempo, guardado al cerrar, sonidos, reloj grande/pequeño
│   ├── pomodoro-logic.js   # RENDERER: fases FOCUS/BREAK, intervalos y módulo bajo el reloj
│   ├── taskPanel-logic.js  # RENDERER: panel de tareas (crear, editar, borrar, seleccionar, marcar, progreso)
│   └── reports-logic.js    # RENDERER: reportes Chart.js (día/semana/mes) y navegación por fechas
├── css/
│   ├── normalize.css       # Reset (se carga el ÚLTIMO, ver §7)
│   ├── general-styles.css  # @font-face, @property, :root, fondo (incl. degradado de descanso), utilidades
│   ├── nav-styles.css      # Barra de navegación con gradientes animados (@property --gradient-*)
│   ├── stopwatch-styles.css# Reloj, botones de acción, módulo Pomodoro y aviso
│   ├── task-styles.css     # Tareas, badge de tiempo, estados .selected/.finished, opciones y confirmación
│   └── reports-styles.css  # Selector de intervalo, canvas, lista de tareas con --task-color
├── assets/
│   ├── audio/              # click-sound-1..10.mp3 y Email-Notification-Mail-Click.wav (alerta); 2 .wav sin uso
│   ├── fonts/              # Akzidenz-Grotesk BQ Condensed (dígitos), Determination (UI), Coolvetica (nav), MADE TOMMY (sin uso)
│   └── icons/              # PNG de botones (play/pause, restart, finish, tareas, flechas, tamaño, engranaje, perro dormido)
├── build/icon.ico          # Icono del instalador (IGNORADO por git, ver §7)
├── db/data.db              # BD antigua de desarrollo (ignorada, ya no se usa)
└── dist/                   # Salida de electron-builder (ignorada)
```

---

## 3. Arquitectura y Flujo de Ejecución

### Punto de entrada
`js/main.js` (proceso main):
1. `app.setAppUserModelId(...)` (necesario para las notificaciones en Windows).
2. `app.whenReady()` → `await initializeDatabase()` (dentro de try/catch; si falla solo loguea y sigue).
3. `createWindow()`: `BrowserWindow` 1920×1080, `autoHideMenuBar: true`, `preload`, `backgroundThrottling: false` (los límites de tiempo deben cumplirse con la ventana minimizada), `saveBeforeClosing(win)`, `loadFile("./html/index.html")`, `win.maximize()`.
4. Registra 16 handlers `ipcMain.handle(...)` a nivel de módulo.
5. `window-all-closed` → `app.quit()` excepto en macOS.

Seguridad: valores por defecto de Electron (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`). El renderer **no** tiene acceso a Node; todo pasa por `window.electronAPI`.

### Patrón arquitectónico

```
[Renderer: html/index.html + js/*-logic.js]   (DOM, estado global, eventos)
        │  window.electronAPI.xxx(data)  → Promise
        ▼
[Preload: js/preload.js]  contextBridge → ipcRenderer.invoke('canal', data)
        ▼
[Main: js/main.js]  ipcMain.handle('canal', (e, data) => controllerFn(data))
        ▼
[Datos: js/taskController.js] → initializeDatabase() (singleton) → SQLite
```

- **Renderer:** scripts clásicos (no módulos) con `defer`, en este orden: `variables.js` → `navbar-logic.js` → `alerts-logic.js` → `stopwatch-logic.js` → `pomodoro-logic.js` → `taskPanel-logic.js` → `reports-logic.js`. Comparten el **ámbito global**. En tiempo de carga, `pomodoro-logic.js` llama a `formatDuration` y `changeBtnIcon` de `stopwatch-logic.js`: el orden importa.
- Lógica de UI acoplada al DOM: el estado de cada tarea vive en su `<li>` (`id` = id de BD, clases `.selected` / `.finished`, `data-focus-time`, `data-estimated-time`). No hay modelo en memoria.
- Chart.js y autocolors se cargan por `<script>` desde `../node_modules/...`; el plugin se lee como `window['chartjs-plugin-autocolors']`.

### Contrato IPC completo

| `window.electronAPI.*` (preload) | Canal IPC | Función | Payload → Retorno |
|---|---|---|---|
| `sendTaskToInsert` | `insert-task` | `insertNewTask` | `{name, estimatedTimeInSec}` → `lastID` |
| `sendTaskToRename` | `rename-task` | `updateTaskName` (nombre **y** estimado) | `{name, id, estimatedTimeInSec}` → `id` o `null` |
| `sendTaskToDelete` | `delete-task` | `deleteTask` | `{id}` → `boolean` |
| `sendTaskToComplete` | `complete-task` | `completeTask` | `{id}` → `boolean` |
| `sendTaskToIncomplete` | `incomplete-task` | `markTaskAsIncomplete` | `{id}` → `boolean` |
| `requestIncompleteTasks` | `get-incomplete-tasks-ids` | `getIncompleteTasks` | — → filas de `tasks` con `completed = 0` |
| `requestTaskName` | `get-task-name` | `getTaskName` | `{id}` → `name` o `null` |
| `sendTaskToIncreseFocusTime` *(sic)* | `increase-task-focus-time` | `increaseFocusTime` | `{id, focusTimeInSec}` → `boolean` |
| `sendTimeToUpdateFocusTime` | `update-current-focus-time` | `updateCurrentFocusTime` | `{hours, minutes, seconds}` → `boolean` |
| `requestCurrentFocusTime` | `get-current-focus-time` | `getCurrentFocusTime` | — → fila `{id, hours, minutes, seconds}` |
| `sendTaskToSetFinishDate` | `set-task-finish-date` | `setTaskFinishDate` | `{id}` → `boolean` |
| `sendTaskToRemoveFinishDate` | `remove-task-finish-date` | `removeTaskFinishDate` | `{id}` → `boolean` |
| `requestTask` | `get-task` | `searchTask` | `{id}` → fila o `null` |
| `requestCompletedTasksByDay` | `get-completed-tasks-by-day` | `searchCompletedTasksByDay` | `{day: 'YYYY-MM-DD'}` → filas |
| `requestTotalFocusTimePerDay` | `get-total-focus-time-per-day` | `getTotalFocusTimePerDay` | `{day}` → `{date, totalSec}` |
| `showNotification` | `show-notification` | `showBackgroundNotification` (main.js) | `{title, body}` → `boolean` |
| `onBeforeClose(callback)` | `app-before-close` (main → renderer) | — | — |
| `sendReadyToClose` | `ready-to-close` (`send`/`on`) | — | — |

**Para añadir una operación de BD hay que tocar 4 sitios:** función en `taskController.js` (+ `module.exports`), import y `ipcMain.handle` en `main.js`, método en `preload.js`, y wrapper async en la sección `DATABASE QUERIES` del `*-logic.js` correspondiente.

### Flujos de datos principales

**Ciclo de vida de una tarea:**
1. *Crear:* `#add-new-task` → `prepareNewTask()` → `openTaskOptions()` (input de nombre + input `Min`) → guardar → `saveNewTask()` → `insert-task` → `addTaskToPanel()`.
2. *Editar:* engranaje → `openTaskOptions()` sustituye el `<li>` → `renameTask()`. No cambia la selección. Si la tarea editada era la seleccionada, el nuevo `<li>` la reemplaza en `currentSelectedTask`.
3. *Seleccionar:* clic en `<li>` → `currentSelectedTask` (+ `.selected`). No se puede seleccionar una tarea marcada.
4. *Marcar terminada (checkbox):* `set-task-finish-date` → `completionDate = hoy`, **`completed` sigue en 0**; `<li>` con `.finished`. Desmarcar → `completionDate = NULL`.
5. *Cerrar sesión (`#finish-track-btn`):* cada `.finished` → `complete-task` (`completed = 1`) → se quita del DOM; luego `restartStopwatch()`.

| `completed` | `completionDate` | Significado | En panel | En reportes |
|---|---|---|---|---|
| 0 | NULL | Pendiente | Sí | No |
| 0 | fecha | Marcada, sesión sin cerrar | Sí, `.finished` | **Sí** |
| 1 | fecha | Completada y archivada | No | Sí |

**Cronómetro (cuenta únicamente tiempo de enfoque):**
- Al cargar: `loadLastSesionTime()` restaura el reloj desde `currentFocusSesion`.
- `startStopwatch()`: fija `startTime`, calcula `estimateDeadline`, pasa a reloj grande y arranca `timer()` (cada 10 ms).
- `stopStopwatch({ endTime })`: **única vía de guardado**. Actualiza el estado antes de cualquier `await`, suma `endTime - startTime` al reloj y a la tarea seleccionada, descuenta el bloque Pomodoro y deja las escrituras en `pendingSave`.
- `timer()` llama a `handleFocusDeadline()` al llegar al límite de la tarea o al fin del bloque Pomodoro: para exactamente en ese instante, inicia el descanso si toca y muestra el aviso.

**Tiempo estimado:**
- `estimatedTimeInSec` `NULL` = sin límite. La UI trabaja en minutos.
- El badge muestra `05:00`, o `03:20 / 05:00` si ya hay tiempo acumulado (naranja al superarlo).
- `estimatedLimitNotified` (Set de ids, en memoria) evita repetir la parada al reanudar. Se limpia al cambiar el estimado y al reiniciar la app, de modo que una tarea ya excedida avisa una vez más.

**Pomodoro:**
- Desactivado por defecto. Ajustes en `localStorage['pomodoroSettings']` = `{enabled, focusMinutes, breakMinutes}` (25/5). La fase y el tiempo restante no se persisten.
- `FOCUS`: no tiene temporizador propio; avanza con el cronómetro principal (play/pausa de cualquiera de los dos).
- `BREAK`: cuenta atrás propia (`breakEndTime`), arranca sola y el cronómetro queda parado. Al acabar vuelve a `FOCUS` y espera a que el usuario pulse Play.
- Pulsar el Play principal durante el descanso lo salta.
- Fondo: `body.pomodoro-break` redefine `--main-bg-color1`, `--main-bg-color-mid` y `--main-bg-color2` (`#070d19`, `#0b192c`, `#102542`).
- En reloj grande (`.compact`) solo se ven fase y tiempo, fijos abajo a la derecha.

**Guardado al cerrar:**
- Cerrar ventana o salir: `main.js` cancela el `close`, envía `app-before-close`; el renderer ejecuta `saveRunningFocusTime()`, espera a `pendingSave` y responde `ready-to-close`; entonces `win.destroy()`. Tope de 3 s si el renderer no responde.
- Recargar la página: `beforeunload` → `saveRunningFocusTime()`.
- El tiempo se recorta en el siguiente límite (`getNextDeadline()`), y en descanso no hay nada que guardar.

**Reportes:** `reportsNavBtn` → `restartCharts()`, que respeta `currentIntervalType` y la fecha de referencia. `destroyCharts()` destruye ambas gráficas, las pone a `null`, limpia la lista e incrementa `chartRenderId` para descartar renders asíncronos atrasados; se llama al salir y antes de cada render. DAY: pie con `focusTimeInSec` por tarea + lista lateral. WEEK/MONTH: barras con minutos por día (una llamada IPC por día).

---

## 4. Modelo de Datos y Persistencia

- **Motor:** SQLite 3, archivo único en `path.join(app.getPath("userData"), "data.db")` (Windows: `%APPDATA%\focustracker\data.db`).
- **Acceso:** SQL parametrizado (`?`) con el wrapper `sqlite`. Sin ORM.
- **Conexión:** singleton perezoso en `database.js`; `initializeDatabase()` ejecuta `createTables()` y esta `migrateTables()`.

### Esquema

```sql
CREATE TABLE IF NOT EXISTS tasks (
    id                 INTEGER PRIMARY KEY AUTOINCREMENT,
    name               TEXT NOT NULL,
    completed          INTEGER DEFAULT 0,      -- booleano 0/1
    completionDate     TEXT NULL,              -- 'YYYY-MM-DD' hora local
    focusTimeInSec     INTEGER DEFAULT 0,      -- en la práctica recibe decimales (ms/1000)
    estimatedTimeInSec INTEGER NULL            -- añadida por migración; NULL = sin límite
);

CREATE TABLE IF NOT EXISTS currentFocusSesion (   -- (sic) "Sesion"
    id      INTEGER PRIMARY KEY,                  -- fila única, id = 1
    hours   INTEGER DEFAULT 0 NOT NULL,
    minutes INTEGER DEFAULT 0 NOT NULL,
    seconds INTEGER DEFAULT 0 NOT NULL
);
```

- **Migraciones:** `migrateTables()` consulta `PRAGMA table_info(tasks)` y hace `ALTER TABLE ... ADD COLUMN` si falta la columna. Las columnas nuevas se añaden ahí, no en el `CREATE TABLE`.
- Sin relaciones ni claves foráneas.
- Los reportes comparan fechas por igualdad (`WHERE completionDate = ?`).
- El tiempo se imputa **por completo al día de `completionDate`**, no al día en que se trabajó.

---

## 5. Inventario de Módulos y Funciones Clave

No hay clases; todo es funciones y estado global.

### `js/main.js`
`createWindow()`, `saveBeforeClosing(win)`, `showBackgroundNotification(sender, data)` (solo si la ventana no tiene el foco o está minimizada; `flashFrame` + `Notification` silenciosa), handlers IPC sin try/catch ni validación.

### `js/database.js` / `js/taskController.js`
- `initializeDatabase()`, `createTables()`, `migrateTables()`.
- `insertNewTask`, `updateTaskName`, `deleteTask`, `completeTask`, `markTaskAsIncomplete`, `getIncompleteTasks`, `getTaskName`, `increaseFocusTime` (suma), `updateCurrentFocusTime`, `getCurrentFocusTime`, `setTaskFinishDate`, `removeTaskFinishDate`, `searchTask`, `searchCompletedTasksByDay`, `getTotalFocusTimePerDay`. Helper privado `normalizeEstimatedTime` (valores ≤ 0 o inválidos → `NULL`).

### `js/variables.js`
- Constantes: `monthsAbbreviations`, `A_DAY`, `SEVEN_DAYS`, `THIRY_DAYS` *(sic)*.
- Sonidos: `Sounds` (11 `Audio`), `BASE_CLICK_SOUND = 1`, `SAVE_NEW_TASK_SOUND = 7`, `DELETE_TASK_SOUND = 8`, `SAVE_TASK_CHANGES_SOUND = 9`, `ALERT_SOUND = 10`.
- Referencias DOM de botones, inputs, spans y contenedores.
- Estado: `stopwatchRunning`, `totalMiliseconds`, `miliseconds`, `hours`, `minutes`, `seconds`, `startTime`, `currentClockSize`, `currentSelectedTask`, `currentIntervalType`, `estimatedLimitNotified`, `myPieChart`, `myBarChart`.

### `js/stopwatch-logic.js`
`playSound`, `toggleStopwatch`, `startStopwatch`, `stopStopwatch`, `saveRunningFocusTime`, `restartStopwatch`, `timer`, `showStopwatchTime`, `formatDuration`, `getEstimateDeadline`, `getNextDeadline`, `handleFocusDeadline`, `switchToBigClock` / `switchToSmallClock`, IPC `increaseTaskFocusTime`, `updateCurrentSesionFocusTime`, `getCurrentSesionFocusTime`.

### `js/pomodoro-logic.js`
`loadPomodoroSettings` / `savePomodoroSettings`, `getPomodoroFocusDeadline`, `consumePomodoroFocus`, `isPomodoroOnBreak`, `resetPomodoroPhase`, `startPomodoroBreak`, `resumePomodoroBreak`, `pausePomodoroBreak`, `tickPomodoroBreak`, `endPomodoroBreak`, `renderPomodoro`.

### `js/alerts-logic.js`
`showAlert(title, message)` (usa `textContent`), `dismissAlert()`, `sendNativeNotification()`.

### `js/taskPanel-logic.js`
`loadPendingTasks`, `prepareNewTask`, `openTaskOptions`, `enableSaveBtn`, `enableDeleteBtn`, `enableDeleteConfirmMessage`, `exitTaskOptions`, `switchElementsAvailability`, `addTaskToPanel`, `addFocusTimeToTask`, `updateTaskEstimateBadge`, `enableTaskFeatures`, `toggleShowFinishFocusTrackBtn`, `readEstimatedTimeInSec` e IPC de tareas.

### `js/reports-logic.js` / `js/navbar-logic.js`
`renderPieChart`, `renderBarChart`, `destroyCharts`, `restartCharts`, `addTaskToList`, utilidades de fechas, `updateTimeIntervalText`; `cleanChartTaskListPanel`.

### `html/index.html` — IDs clave
- Reloj y tareas: `#start-stop-btn`, `#restart-time-btn`, `#finish-track-btn`, `#hours-text`, `#minutes-text`, `#seconds-text`, `#task-on-focus`, `#add-new-task`.
- Pomodoro: `.pomodoro-container`, `.pomodoro-settings`, `#pomodoro-toggle-btn`, `#pomodoro-phase`, `#pomodoro-time`, `#pomodoro-play-btn`, `#pomodoro-skip-btn`, `#pomodoro-reset-btn`, `#pomodoro-settings-btn`, `#pomodoro-focus-inpt`, `#pomodoro-break-inpt`, `#pomodoro-save-btn`.
- Aviso: `.alert-toast`, `#alert-title`, `#alert-message`, `#alert-dismiss-btn`.
- Reportes: `#previous-time-interval-btn`, `#current-interval-text`, `#next-time-interval-btn`, `#day-interval-option-btn`, `#week-interval-option-btn`, `#month-interval-option-btn`, `#current-chart`.
- Clases usadas por JS: `.task`, `.task-text`, `.task-estimate`, `.task-estimate-inpt`, `.task-checkbox`, `.task-settings-btn`, `.task-options`, `.task-text-inpt`, `.save-task-btn`, `.delete-task-btn`, `.popup-message`, `.afirmative-btn` *(sic)*, `.negative-btn`, `.chart-data-item`.

---

## 6. Convenciones de Código y Reglas del Proyecto

**Nomenclatura**
- JS: `camelCase`; constantes en `UPPER_SNAKE_CASE`; nombres en inglés. Textos de la UI en inglés.
- Variables DOM con sufijo de tipo: `...Btn`, `...Input`, `...Span`, `...Container`, `...Window`, `...Panel`.
- Funciones IPC del renderer: `send...` (escritura) / `request...` (lectura); canales en `kebab-case`.
- CSS/HTML en `kebab-case`; IDs de botones terminan en `-btn`, de inputs en `-inpt`.
- SQL: tablas y columnas en `camelCase`.
- **Erratas que forman parte de la API:** `currentFocusSesion`, `loadLastSesionTime`, `updateCurrentSesionFocusTime`, `getCurrentSesionFocusTime`, `sendTaskToIncreseFocusTime`, `THIRY_DAYS`, `afirmative-btn`, `spleepy_dog_icon.png`.

**Estructura de los JS del renderer:** secciones con banners `/* ===== NOMBRE ===== */` y subsecciones `/* ----- */`; las consultas IPC al final.

**UI / CSS**
- Estética oscura; `Determination` para la interfaz, `Akzidenz-Grotesk BQ Condensed` para dígitos.
- Mostrar/ocultar con `.hide`. Animaciones de aparición con `scale: var(--element-size)`.
- Variables CSS animables registradas con `@property`.
- Bloqueo modal durante la edición: `.disable-interaction`.
- Cada interacción reproduce un sonido con `playSound(...)`.

**Reglas al escribir código nuevo**
- Scripts nuevos: añadirlos en `index.html` respetando el orden de carga.
- No usar `require` en el renderer; toda E/S pasa por `preload.js`.
- SQL parametrizado, nunca concatenación.
- Fechas en BD `YYYY-MM-DD` hora local.
- **Texto del usuario:** nunca interpolarlo en HTML; asignarlo con `textContent` o `.value`.
- Contar tiempo de enfoque solo a través de `stopStopwatch()`.

---

## 7. Estado Actual, Pendientes y Deuda Técnica

### Funcionalidades completadas
- Cronómetro con start/pause/restart, reloj grande ajustable y persistencia de sesión.
- Guardado del tiempo en curso al cerrar o recargar.
- CRUD de tareas, selección, tiempo acumulado, marcado y archivado.
- Tiempo estimado por tarea con parada automática y aviso.
- Pomodoro configurable con fondo de descanso.
- Reportes diarios, semanales y mensuales.
- BD en `userData` y empaquetado con electron-builder.

### Antes de commitear
- Incluir los archivos nuevos `js/alerts-logic.js` y `js/pomodoro-logic.js` (sin seguimiento todavía).
- `build/icon.ico` está en `.gitignore` (`build/`): un clon limpio no puede generar el instalador con icono.

### Limitaciones conocidas
- El guardado al cerrar no cubre cierres forzosos (finalizar el proceso, cuelgue, corte de luz) ni está garantizado al apagar o cerrar sesión en Windows. No hay autoguardado periódico.
- La fase del Pomodoro se reinicia al reabrir la app.

### Bugs abiertos
| # | Ubicación | Problema |
|---|---|---|
| B5 | `reports-logic.js` `renderBarChart` | El bucle genera 8 barras para "semana" y 31 para "mes". Los días sin actividad devuelven `date: null` → etiqueta `undefined` en el eje X. |
| B9 | `taskController.js` `completeTask` | Al cerrar la sesión se sobrescribe `completionDate` con hoy aunque la tarea se marcara otro día. |
| B10 | Reportes | Las tareas marcadas pero no archivadas ya cuentan, y si se desmarcan desaparecen. |
| B12 | `html/index.html` | `normalize.css` se carga después de los estilos propios (su `main { display: block }` gana al `flex` propio). |
| B13 | `taskPanel-logic.js` `enableSaveBtn` | `playSound(7)` seguido de otro sonido en el mismo clic: el primero siempre se corta. |
| B14 | `stopwatch-logic.js`, `finishSessionTrackBtn` | `if (!completedTasks) return;` nunca se cumple; usar `.length`. |
| B15 | `focusTimeInSec` | Se guardan decimales en una columna `INTEGER`. |
| B16 | `html/index.html` | `#reports-window` no tiene `.hide` inicial (hoy no se ve porque queda fuera del área visible). |
| B17 | `taskPanel-logic.js` `enableDeleteConfirmMessage` | Cada clic en borrar añade otra vez los listeners de YEP/NOP. |
| B18 | Reloj grande | En pantallas pequeñas (p. ej. 1366×768) los dígitos a 35rem desbordan y ocultan los controles; hay que reducirlos a mano. |

### Código muerto o sin uso
- `markTaskAsIncomplete` / `incomplete-task` / `setTaskAsIncomplete`.
- `getTaskName` / `get-task-name`.
- Variable `database` en `main.js`; dependencia `update-electron-app`; dos audios `.wav`, fuente `MADE TOMMY`, `assets/icons/sleeping_icon.png`.

### Deuda técnica
- Estado global compartido y lógica acoplada al DOM: migrar a módulos ES o centralizar el estado.
- Sin validación de payloads ni try/catch en `ipcMain.handle`.
- `renderBarChart` hace hasta 31 llamadas IPC: sustituir por `BETWEEN` + `GROUP BY completionDate`.
- Para reportes reales por día haría falta una tabla de sesiones (`focusSessions(taskId, start, end)`).
- Sin tests en el repositorio.
