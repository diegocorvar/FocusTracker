/* =============================================================================
ON PAGE LOAD
============================================================================= */

loadLastSesionTime();

async function loadLastSesionTime() {
    const sesionTime = await getCurrentSesionFocusTime();

    hours = sesionTime.hours;
    minutes = sesionTime.minutes;
    seconds = sesionTime.seconds;

    updateStopwatch();

    totalMiliseconds = calculateMiliseconds(seconds, minutes, hours);
} 

function calculateMiliseconds(secs = 0, mins = 0, hrs = 0) {
    return (secs * 1000) + (mins * 60000) + (hrs * 3600000);
}

/* =============================================================================
SOUNDS CONTROLLER
============================================================================= */

startStopBtn.addEventListener("click", () => playSound(BASE_CLICK_SOUND));
restartTimeBtn.addEventListener("click", () => playSound(BASE_CLICK_SOUND));
finishSessionTrackBtn.addEventListener("click", () => playSound(3));
addNewTaskBtn.addEventListener("click", () => playSound(BASE_CLICK_SOUND));

alertDismissBtn.addEventListener("click", () => playSound(BASE_CLICK_SOUND));

function playSound(sound) {
    Sounds.forEach(audio => {
        audio.pause();
        audio.currentTime = 0;
    });
    Sounds[sound].play();
}

/* =============================================================================
START STOP BUTTON
============================================================================= */

startStopBtn.addEventListener("click", () => toggleStopwatch());

const PLAY_ICON = 'play_icon.png';
const PAUSE_ICON = 'pause_icon.png';

let timerTimeoutId = null;
let estimateDeadline = Infinity;
let pendingSave = Promise.resolve();    // database writes that may still be running

function toggleStopwatch() {
    if (stopwatchRunning) return stopStopwatch();

    // Pressing play during a break ends it: the stopwatch only ever counts focus time
    if (isPomodoroOnBreak()) endPomodoroBreak();
    startStopwatch();
}

function startStopwatch() {
    dismissAlert();
    changeBtnIcon(startStopBtn, PAUSE_ICON);
    stopwatchRunning = true;
    startTime = Date.now();
    estimateDeadline = getEstimateDeadline(currentSelectedTask, startTime);

    if (currentSelectedTask)
        taskOnFocusP.textContent = currentSelectedTask.querySelector(".task-text").textContent;

    toggleStopwatchUI();
    renderPomodoro();
    timer();
}

// All the state is updated before the first await, so a second click or a deadline
// arriving while the database is being written can't count the same time twice.
async function stopStopwatch({ endTime = Date.now() } = {}) {
    if (!stopwatchRunning) return;

    clearTimeout(timerTimeoutId);
    stopwatchRunning = false;

    const elapsedMs = Math.max(0, endTime - startTime);
    totalMiliseconds += elapsedMs;
    showStopwatchTime(totalMiliseconds);

    changeBtnIcon(startStopBtn, PLAY_ICON);
    toggleStopwatchUI();
    consumePomodoroFocus(elapsedMs);

    const writes = [updateCurrentSesionFocusTime(hours, minutes, seconds)];
    if (currentSelectedTask) {
        const focusTimeInSec = elapsedMs / 1000;
        addFocusTimeToTask(currentSelectedTask, focusTimeInSec);
        writes.push(increaseTaskFocusTime(currentSelectedTask, focusTimeInSec));
    }

    const save = Promise.all(writes)
        .catch(error => console.error("Saving focus time failed", error));
    pendingSave = Promise.all([pendingSave, save]);
    await save;
}

function changeBtnIcon(button, icon) {
    button.querySelector('.btn-icon').src = `../assets/icons/${icon}`;
}

/* =============================================================================
ON APP CLOSE OR RELOAD
============================================================================= */

// Closing the window: the main process waits for this answer
window.electronAPI.onBeforeClose(async () => {
    await saveRunningFocusTime();
    window.electronAPI.sendReadyToClose();
});

// Reloading the page: the writes are sent before the page is discarded
window.addEventListener("beforeunload", () => saveRunningFocusTime());

// A break never counts, because the stopwatch is stopped during it. The end time is
// capped so that neither does the time past a focus block not yet processed.
function saveRunningFocusTime() {
    stopStopwatch({ endTime: Math.min(Date.now(), getNextDeadline()) });
    return pendingSave;
}

/* =============================================================================
RESTART BUTTON
============================================================================= */

restartTimeBtn.addEventListener("click", () => {
    restartStopwatch();
    
});

function restartStopwatch() {
    restartTimeCounters();
    restartTimeSpans();
    updateCurrentSesionFocusTime(0, 0, 0);
}

function restartTimeSpans() {
    updateStopwatchDigits(0, secSpan);
    updateStopwatchDigits(0, minSpan);
    updateStopwatchDigits(0, hrSpan);
}

function restartTimeCounters() {
    totalMiliseconds = 0;
    miliseconds = 0;
    seconds = 0;
    minutes = 0;
    hours = 0;
    startTime = undefined;
}

/* =============================================================================
FINISH FOCUS SESSION TRACK BUTTON
============================================================================= */

finishSessionTrackBtn.addEventListener("click", async () => {
    const completedTasks = document.querySelectorAll(".finished");

    if (!completedTasks) return;

    for(let task of completedTasks) {
        if(await setTaskAsComplete(task)) task.remove();
    }
    restartStopwatch();
    toggleShowFinishFocusTrackBtn();
})

/* =============================================================================
TIME CONTROLLER
============================================================================= */

function timer() {
    if (!stopwatchRunning) return;

    const now = Date.now();
    if (now >= getNextDeadline()) {
        handleFocusDeadline();
        return;
    }

    showStopwatchTime(totalMiliseconds + (now - startTime));
    renderPomodoro(now - startTime);

    timerTimeoutId = setTimeout(timer, 10);
}

function showStopwatchTime(timeInMs) {
    miliseconds = timeInMs;

    hours = Math.floor(miliseconds / 3600000);
    minutes = Math.floor((miliseconds % 3600000) / 60000);
    seconds = Math.floor((miliseconds % 60000) / 1000);

    updateStopwatch();
}

function updateStopwatch() {
    updateStopwatchDigits(seconds, secSpan);
    updateStopwatchDigits(minutes, minSpan);
    updateStopwatchDigits(hours, hrSpan);
}

function updateStopwatchDigits(timeUnit, currentDigits) {
    const newDigits = getTimerDigits(timeUnit);
    currentDigits.textContent = newDigits;
}

function getTimerDigits(timeUnit) {
    return String(timeUnit).padStart(2, '0');
}

// 325 -> "05:25" (minutes are not wrapped into hours: 90 minutes -> "90:00")
function formatDuration(timeInSecs) {
    return `${getTimerDigits(Math.floor(timeInSecs / 60))}:${getTimerDigits(timeInSecs % 60)}`;
}

/* =============================================================================
DEADLINES: TASK ESTIMATED TIME AND POMODORO FOCUS BLOCK
============================================================================= */

// Moment at which the task reaches its estimate, or Infinity if it must not be stopped
function getEstimateDeadline(task, segmentStart) {
    if (!task) return Infinity;

    const estimate = Number(task.dataset.estimatedTime);
    if (!(estimate > 0) || estimatedLimitNotified.has(task.id)) return Infinity;

    const remaining = Math.max(0, estimate - Number(task.dataset.focusTime));
    return segmentStart + (remaining * 1000);
}

function getNextDeadline() {
    return Math.min(estimateDeadline, getPomodoroFocusDeadline(startTime));
}

async function handleFocusDeadline() {
    const deadline = getNextDeadline();
    const reachedEstimate = estimateDeadline <= deadline;
    const focusBlockEnded = getPomodoroFocusDeadline(startTime) <= deadline;

    const messages = [];
    if (reachedEstimate) {
        estimatedLimitNotified.add(currentSelectedTask.id);
        const taskName = currentSelectedTask.querySelector(".task-text").textContent;
        messages.push(`"${taskName}" reached its estimated time.`);
    }
    if (focusBlockEnded) messages.push("Focus block finished. Time for a break.");

    // Stops exactly at the deadline, saving the focus time before any break starts
    await stopStopwatch({ endTime: deadline });
    if (focusBlockEnded) startPomodoroBreak();

    showAlert(reachedEstimate ? "TIME IS UP" : "BREAK TIME", messages.join(" "));
}

/* =============================================================================
UI CONTROLLER
============================================================================= */

function toggleStopwatchUI() {
    if (stopwatchRunning){
        switchToBigClock();
    } 
    else{
        switchToSmallClock();
    } 
}

function switchToSmallClock() {
    pomodoroContainer.classList.remove("compact");
    hideElements([
        taskOnFocusContainer,
        clockSizeContainer
    ]);
    unhideElements([
        taskContainer,
        restartTimeBtn,
        finishSessionTrackBtn,
        navMenu
    ]);
    changeClockSize('10rem');
    changeBackgroundColor('rgb(22,22,22)');
    toggleShowFinishFocusTrackBtn();
}

function switchToBigClock() {
    pomodoroContainer.classList.add("compact");
    pomodoroSettingsPanel.classList.add("hide");
    hideElements([
        taskContainer,
        restartTimeBtn,
        finishSessionTrackBtn,
        navMenu
    ]);
    unhideElements([
        taskOnFocusContainer,
        clockSizeContainer
    ]);
    changeClockSize(`${currentClockSize}rem`);
    changeBackgroundColor('rgb(19,19,19)');
}

function changeClockSize(size){
    document.documentElement.style.setProperty('--clock-size', size);
}

function changeBackgroundColor(color){
    document.documentElement.style.setProperty('--main-bg-color2', color);
}

function hideElements(elements) {
    for(const element of elements) {
        element.classList.add("hide");
    }
}

function unhideElements(elements) {
    for(const element of elements) {
        element.classList.remove("hide");
    }
}

/* =============================================================================
CLOCK SIZE CONTROLLER
============================================================================= */

enlargeClockBtn.addEventListener("click", () => {
    changeClockSize(`${currentClockSize + 1}rem`);
    currentClockSize++;
});

shrinkClockBtn.addEventListener("click", () => {
    changeClockSize(`${currentClockSize - 1}rem`);
    currentClockSize--;
});

/* =============================================================================
DATABASE QUERIES
============================================================================= */

async function increaseTaskFocusTime(task, focusTimeInSec) {
    const data = {
        id: parseInt(task.id, 10),
        focusTimeInSec: focusTimeInSec
    }
    const result = await window.electronAPI.sendTaskToIncreseFocusTime(data);
    if (!result) console.log("increaseTaskFocusTime failed");
    return result;
}

async function updateCurrentSesionFocusTime(hours, minutes, seconds) {
    const data = {
        hours: hours,
        minutes: minutes,
        seconds: seconds
    }
    const result = await window.electronAPI.sendTimeToUpdateFocusTime(data);
    if (!result) console.log("updateCurrentSesionFocusTime failed");
    return result;
}

async function getCurrentSesionFocusTime() {
    const time = await window.electronAPI.requestCurrentFocusTime();
    if (!time) console.log("getCurrentSesionFocusTime failed");
    return time;
}

