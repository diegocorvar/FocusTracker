const { app, BrowserWindow, ipcMain, Notification } = require("electron/main");
const path = require("node:path");
const {
    insertNewTask,
    updateTaskName,
    deleteTask,
    completeTask,
    markTaskAsIncomplete,
    getIncompleteTasks,
    getTaskName,
    increaseFocusTime,
    updateCurrentFocusTime,
    getCurrentFocusTime,
    setTaskFinishDate,
    removeTaskFinishDate,
    searchTask,
    searchCompletedTasksByDay,
    getTotalFocusTimePerDay
} = require('./taskController.js');

const { initializeDatabase } = require('./database.js');

let database = null;

function createWindow() {
    const win = new BrowserWindow({
        width: 1920,
        height: 1080,
        autoHideMenuBar: true,

        webPreferences: {
            preload: path.join(__dirname, "preload.js"),
            // Keeps the stopwatch and Pomodoro deadlines on time while minimized
            backgroundThrottling: false,
        },
    });

    saveBeforeClosing(win);
    win.loadFile("./html/index.html");
    win.maximize();
}

const CLOSE_TIMEOUT_MS = 3000;
let isQuitting = false;

app.on("before-quit", () => {
    isQuitting = true;
});

// Holds the window open until the renderer has written the running focus time.
// The timeout guarantees that a hung renderer can't keep the app from closing.
function saveBeforeClosing(win) {
    let saving = false;

    win.on("close", (event) => {
        event.preventDefault();
        if (saving) return;
        saving = true;

        const finishClosing = () => {
            clearTimeout(timeout);
            ipcMain.removeListener("ready-to-close", onReady);
            win.destroy();
            // Preventing "close" cancels an ongoing quit (Cmd+Q), so it is resumed here
            if (isQuitting) app.quit();
        };
        const onReady = (readyEvent) => {
            if (readyEvent.sender === win.webContents) finishClosing();
        };
        const timeout = setTimeout(finishClosing, CLOSE_TIMEOUT_MS);

        ipcMain.on("ready-to-close", onReady);
        win.webContents.send("app-before-close");
    });
}

// Windows only shows toast notifications for apps with an AppUserModelID
app.setAppUserModelId(app.isPackaged ? "com.diegoat.focustracker" : process.execPath);

// The renderer already shows an in-app alert, so the native one is only for background use
function showBackgroundNotification(sender, { title, body }) {
    const win = BrowserWindow.fromWebContents(sender);
    if (!win || (win.isFocused() && !win.isMinimized())) return false;

    win.flashFrame(true);
    win.once("focus", () => win.flashFrame(false));

    if (!Notification.isSupported()) return false;
    new Notification({ title, body, silent: true }).show();
    return true;
}

app.whenReady().then(async () => {
    try {
        database = await initializeDatabase();
        console.log("FocusTracker database is ready");
    } catch (error) {
        console.error("Error trying to initialize database", error);
    }
    createWindow();

    app.on("activate", () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
        app.quit();
    }
});

ipcMain.handle('insert-task', async (event, taskData) => {
    const generatedId = await insertNewTask(taskData);
    return generatedId;
});

ipcMain.handle('rename-task', async (event, taskData) => {
    const result = await updateTaskName(taskData);
    return result;
});

ipcMain.handle('delete-task', async (event, taskData) => {
    const result = await deleteTask(taskData);
    return result;
});

ipcMain.handle('complete-task', async (event, taskData) => {
    const result = await completeTask(taskData);
    return result;
});

ipcMain.handle('incomplete-task', async (event, taskData) => {
    const result = await markTaskAsIncomplete(taskData);
    return result;
});

ipcMain.handle('get-incomplete-tasks-ids', async () => {
    const result = await getIncompleteTasks();
    return result;
});

ipcMain.handle('get-task-name', async (event, filterData) => {
    const result = await getTaskName(filterData);
    return result;
});

ipcMain.handle('increase-task-focus-time', async (event, data) => {
    const result = await increaseFocusTime(data);
    return result;
});

ipcMain.handle('update-current-focus-time', async (event, data) => {
    const result = await updateCurrentFocusTime(data);
    return result;
});

ipcMain.handle('get-current-focus-time', async (event, data) => {
    const result = await getCurrentFocusTime(data);
    return result;
});

ipcMain.handle('set-task-finish-date', async (event, data) => {
    const result = await setTaskFinishDate(data);
    return result;
});

ipcMain.handle('remove-task-finish-date', async (event, data) => {
    const result = await removeTaskFinishDate(data);
    return result;
});

ipcMain.handle('get-task', async (event, data) => {
    const result = await searchTask(data);
    return result;
});

ipcMain.handle('get-completed-tasks-by-day', async (event, data) => {
    const result = await searchCompletedTasksByDay(data);
    return result;
});

ipcMain.handle('get-total-focus-time-per-day', async (event, data) => {
    const result = await getTotalFocusTimePerDay(data);
    return result;
});

ipcMain.handle('show-notification', (event, data) => {
    return showBackgroundNotification(event.sender, data);
});
