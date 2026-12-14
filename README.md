# FocusTracker

A desktop focus timer for Windows. Create tasks, start the stopwatch on one of them, work in optional Pomodoro cycles, and review where your time went. Built with Electron and vanilla JavaScript; your data stays on your machine.

**[Download the latest release](https://github.com/diegocorvar/FocusTracker/releases/latest)**

## Key Features (v1.1.0)

### Stopwatch and tasks
- Create, edit, delete and select tasks. Focus time goes to the selected task.
- Check off a task to mark it as done, then end the focus track (flag button) to archive the checked tasks and reset the clock.
- The clock value is restored the next time you open the app.

### Estimated time per task
- Set an optional estimate in minutes. The task shows the estimate, then `focused / estimated` once it has time on it.
- When the task reaches its estimate, the stopwatch pauses and an alert appears.
- Press play to resume and keep counting past the estimate. Changing the estimate re-arms the alert.

### Pomodoro module
- Optional focus/break cycle below the clock, off by default. Lengths are configurable (25/5 minutes by default).
- The focus block counts down only while the stopwatch runs.
- The break starts automatically and turns the background into a dark blue gradient. You can pause or skip it.
- Break time is never added to tasks or reports.

### Big clock mode
- Starting the stopwatch switches to a large clock that shows the current task and, with Pomodoro on, a mini phase timer.
- Two buttons at the top shrink or enlarge the digits.

### Save on close and reload
- Closing or reloading the app saves the running focus time first.

### Reports
- `DAY`: pie chart of focus time per task, with a task list.
- `WEEK` and `MONTH`: bar chart of total minutes per day.
- Charts are drawn with Chart.js. Reports include tasks you have checked off.

### Notifications
- When a time limit or a break ends while the window is in the background, a Windows notification is shown.

## Screenshots

### Stopwatch, tasks and Pomodoro
![STOPWATCH view with the clock, the Pomodoro module and tasks showing estimated time](docs/screenshots/focus-mode.png)

### Big clock, running
![Large running clock with the current task and the mini Pomodoro timer](docs/screenshots/big-clock-running.png)

### Break
![STOPWATCH view during a BREAK with the dark blue background](docs/screenshots/break-mode.png)

### Reports
![REPORTS view for a DAY with a pie chart and the list of tasks](docs/screenshots/reports.png)

## Tech Stack

| Area | Technology |
|---|---|
| Runtime | Electron 42 |
| UI | HTML, CSS and vanilla JavaScript (no framework, no bundler) |
| Database | SQLite (`sqlite3` with the `sqlite` promise wrapper) |
| Charts | Chart.js 4 and `chartjs-plugin-autocolors` |
| Preferences | `localStorage` (Pomodoro settings) |
| Packaging | electron-builder (NSIS installer, Windows x64) |

The renderer has no direct Node.js access: it talks to the main process through a `contextBridge` preload script, and all SQL queries are parameterized.

## Installation & Usage

### Install on Windows
1. Download `FocusTracker.Setup.1.1.0.exe` from [GitHub Releases](https://github.com/diegocorvar/FocusTracker/releases/tag/v1.1.0).
2. Run it and follow the installer.

The installer is not code-signed, so Windows SmartScreen may warn you. Choose **More info → Run anyway**.

### Run from source
Requires Node.js, npm and Git.

```bash
git clone https://github.com/diegocorvar/FocusTracker.git
cd FocusTracker
npm install
npm start
```

### Build

| Command | Result |
|---|---|
| `npm start` | Runs the app from source |
| `npm run pack` | Unpacked build in `dist/`, without an installer |
| `npm run dist` | NSIS installer in `dist/` |

The app icon (`build/icon.ico`) is not in the repository, so builds from a fresh clone do not use it.

### Basic use
1. Click **New Task**, enter a name and, optionally, an estimate in minutes.
2. Select the task and press play.
3. Press pause to stop and save the time.
4. Check off finished tasks and open `REPORTS`.

## Data & Notes

### Where your data lives
Tasks, focus time and the clock value are stored in a SQLite file in Electron's `userData` folder:

```
%APPDATA%\focustracker\data.db
```

Pomodoro settings are stored in the app's `localStorage`, in the same folder. The installed app and `npm start` share this data, so do not run both at the same time.

Older versions run from source stored data in `db/data.db`. It is not migrated automatically.

### Known limitations
**Saving**
- A forced close (ending the process, a crash, a power cut) loses the time of the running segment, and saving is not guaranteed when Windows shuts down or signs out. There is no periodic autosave.
- The Pomodoro phase and remaining time reset when the app is reopened.

**Reports**
- All of a task's focus time is assigned to a single date, its completion date, not to the days you worked on it.
- Tasks that are not checked off do not appear. Unchecking a task removes it from reports.
- Ending a focus track sets the completion date to that day, even if you checked the task earlier.
- `WEEK` shows 8 days and `MONTH` shows 31, and days without activity are labeled `undefined`.

**Display and platform**
- On small screens (for example 1366×768) the big clock overflows and hides the controls. Use the shrink button to reduce it.
- Only Windows x64 builds are provided.
