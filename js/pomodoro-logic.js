/* =============================================================================
POMODORO STATE
============================================================================= */

const FOCUS_PHASE = "FOCUS";
const BREAK_PHASE = "BREAK";
const POMODORO_STORAGE_KEY = "pomodoroSettings";
const DEFAULT_POMODORO_SETTINGS = { enabled: false, focusMinutes: 25, breakMinutes: 5 };

let pomodoroSettings = loadPomodoroSettings();
let pomodoroPhase = FOCUS_PHASE;
let pomodoroRemainingMs = getPhaseDurationMs(FOCUS_PHASE);
let breakEndTime = null;        // only set while the break is counting down
let breakIntervalId = null;

/* =============================================================================
ON PAGE LOAD
============================================================================= */

renderPomodoro();

/* =============================================================================
SETTINGS PERSISTENCE
============================================================================= */

function loadPomodoroSettings() {
    try {
        const stored = JSON.parse(localStorage.getItem(POMODORO_STORAGE_KEY));
        return { ...DEFAULT_POMODORO_SETTINGS, ...stored };
    } catch {
        return { ...DEFAULT_POMODORO_SETTINGS };
    }
}

function savePomodoroSettings() {
    localStorage.setItem(POMODORO_STORAGE_KEY, JSON.stringify(pomodoroSettings));
}

function getPhaseDurationMs(phase) {
    const minutes = phase === BREAK_PHASE
        ? pomodoroSettings.breakMinutes
        : pomodoroSettings.focusMinutes;
    return minutes * 60000;
}

/* =============================================================================
FOCUS PHASE (driven by the main stopwatch)
============================================================================= */

function getPomodoroFocusDeadline(segmentStart) {
    if (!pomodoroSettings.enabled || pomodoroPhase !== FOCUS_PHASE) return Infinity;
    return segmentStart + pomodoroRemainingMs;
}

function consumePomodoroFocus(elapsedMs) {
    if (pomodoroSettings.enabled && pomodoroPhase === FOCUS_PHASE)
        pomodoroRemainingMs = Math.max(0, pomodoroRemainingMs - elapsedMs);
    renderPomodoro();
}

/* =============================================================================
BREAK PHASE (has its own countdown, the stopwatch stays stopped)
============================================================================= */

function isPomodoroOnBreak() {
    return pomodoroSettings.enabled && pomodoroPhase === BREAK_PHASE;
}

// Leaves the phase full and paused
function resetPomodoroPhase(phase) {
    clearInterval(breakIntervalId);
    breakEndTime = null;
    pomodoroPhase = phase;
    pomodoroRemainingMs = getPhaseDurationMs(phase);
    renderPomodoro();
}

function startPomodoroBreak() {
    resetPomodoroPhase(BREAK_PHASE);
    resumePomodoroBreak();
}

function resumePomodoroBreak() {
    breakEndTime = Date.now() + pomodoroRemainingMs;
    breakIntervalId = setInterval(tickPomodoroBreak, 200);
    renderPomodoro();
}

function pausePomodoroBreak() {
    pomodoroRemainingMs = Math.max(0, breakEndTime - Date.now());
    clearInterval(breakIntervalId);
    breakEndTime = null;
    renderPomodoro();
}

function tickPomodoroBreak() {
    if (Date.now() < breakEndTime) {
        renderPomodoro();
        return;
    }
    endPomodoroBreak();
    showAlert("BREAK OVER", "Press play to start the next focus block.");
}

function endPomodoroBreak() {
    resetPomodoroPhase(FOCUS_PHASE);
}

/* =============================================================================
UI CONTROLLER
============================================================================= */

function renderPomodoro(elapsedFocusMs = 0) {
    let remainingMs = pomodoroRemainingMs;
    if (breakEndTime !== null) remainingMs = breakEndTime - Date.now();
    else if (pomodoroPhase === FOCUS_PHASE) remainingMs -= elapsedFocusMs;

    const onBreak = isPomodoroOnBreak();
    const running = onBreak ? breakEndTime !== null : stopwatchRunning;

    pomodoroTimeSpan.textContent = formatDuration(Math.max(0, Math.ceil(remainingMs / 1000)));
    pomodoroPhaseSpan.textContent = pomodoroPhase;
    pomodoroToggleBtn.textContent = pomodoroSettings.enabled ? "POMODORO ON" : "POMODORO OFF";
    pomodoroContainer.classList.toggle("pomodoro-off", !pomodoroSettings.enabled);
    document.body.classList.toggle("pomodoro-break", onBreak);
    startStopBtn.title = onBreak ? "Skip break and start focusing" : "Start/stop stopwatch";

    const icon = running ? PAUSE_ICON : PLAY_ICON;
    if (!pomodoroPlayBtn.querySelector(".btn-icon").src.endsWith(icon))
        changeBtnIcon(pomodoroPlayBtn, icon);
}

/* =============================================================================
BUTTONS
============================================================================= */

pomodoroToggleBtn.addEventListener("click", async () => {
    playSound(BASE_CLICK_SOUND);
    await stopStopwatch();
    pomodoroSettings.enabled = !pomodoroSettings.enabled;
    savePomodoroSettings();
    resetPomodoroPhase(FOCUS_PHASE);
});

pomodoroPlayBtn.addEventListener("click", () => {
    playSound(BASE_CLICK_SOUND);
    if (!isPomodoroOnBreak()) toggleStopwatch();
    else if (breakEndTime !== null) pausePomodoroBreak();
    else resumePomodoroBreak();
});

pomodoroSkipBtn.addEventListener("click", async () => {
    playSound(BASE_CLICK_SOUND);
    dismissAlert();
    if (isPomodoroOnBreak()) {
        endPomodoroBreak();
        return;
    }
    await stopStopwatch();
    startPomodoroBreak();
});

pomodoroResetBtn.addEventListener("click", async () => {
    playSound(BASE_CLICK_SOUND);
    dismissAlert();
    await stopStopwatch();
    resetPomodoroPhase(FOCUS_PHASE);
});

/* --------------------------------------------------------------------------
INTERVAL SETTINGS
-------------------------------------------------------------------------- */

pomodoroSettingsBtn.addEventListener("click", () => {
    playSound(BASE_CLICK_SOUND);
    pomodoroFocusInput.value = pomodoroSettings.focusMinutes;
    pomodoroBreakInput.value = pomodoroSettings.breakMinutes;
    pomodoroSettingsPanel.classList.toggle("hide");
});

pomodoroSaveBtn.addEventListener("click", () => {
    const invalidInput = [pomodoroFocusInput, pomodoroBreakInput]
        .find(input => input.value === "" || !input.checkValidity());

    if (invalidInput) {
        playSound(BASE_CLICK_SOUND);
        showErrorOnElement(invalidInput);
        return;
    }

    const previousDurationMs = getPhaseDurationMs(pomodoroPhase);
    pomodoroSettings.focusMinutes = Number(pomodoroFocusInput.value);
    pomodoroSettings.breakMinutes = Number(pomodoroBreakInput.value);
    savePomodoroSettings();

    // Only a change to the current phase restarts its countdown
    if (getPhaseDurationMs(pomodoroPhase) !== previousDurationMs) {
        const breakWasRunning = breakEndTime !== null;
        resetPomodoroPhase(pomodoroPhase);
        if (breakWasRunning) resumePomodoroBreak();
    }

    playSound(SAVE_TASK_CHANGES_SOUND);
    pomodoroSettingsPanel.classList.add("hide");
});
