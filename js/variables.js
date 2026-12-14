const monthsAbbreviations = [
    "JAN",
    "FEB",
    "MAR",
    "APR",
    "MAY",
    "JUN",
    "JUL",
    "AUG",
    "SEP",
    "OCT",
    "NOV",
    "DEC"
]

const A_DAY = 1;
const SEVEN_DAYS = 7;
const THIRY_DAYS = 30;

/* =============================================================================
AUDIOS
============================================================================= */

const BASE_CLICK_SOUND = 1;
const DELETE_TASK_SOUND = 8;
const SAVE_NEW_TASK_SOUND = 7;
const SAVE_TASK_CHANGES_SOUND = 9;
const ALERT_SOUND = 10;

const Sounds = [
    new Audio('../assets/audio/click-sound-1.mp3'),
    new Audio('../assets/audio/click-sound-2.mp3'),
    new Audio('../assets/audio/click-sound-3.mp3'),
    new Audio('../assets/audio/click-sound-4.mp3'),
    new Audio('../assets/audio/click-sound-5.mp3'),
    new Audio('../assets/audio/click-sound-6.mp3'),
    new Audio('../assets/audio/click-sound-7.mp3'),
    new Audio('../assets/audio/click-sound-8.mp3'),
    new Audio('../assets/audio/click-sound-9.mp3'),
    new Audio('../assets/audio/click-sound-10.mp3'),
    new Audio('../assets/audio/Email-Notification-Mail-Click.wav')
];

/* =============================================================================
BUTTONS
============================================================================= */

const startStopBtn = document.getElementById("start-stop-btn");
const restartTimeBtn = document.getElementById("restart-time-btn");
const finishSessionTrackBtn = document.getElementById("finish-track-btn");
const enlargeClockBtn = document.getElementById("enlarge-clock-size-btn");
const shrinkClockBtn = document.getElementById("shrink-clock-size-btn");
const addNewTaskBtn = document.getElementById("add-new-task");
const stopwatchNavBtn = document.getElementById("show-stopwatch-window");
const reportsNavBtn = document.getElementById("show-reports-window");
const previousIntervalBtn = document.getElementById("previous-time-interval-btn");
const nextIntervalBtn = document.getElementById("next-time-interval-btn");
const dailyIntervalOptionBtn = document.getElementById("day-interval-option-btn");
const weeklyIntervalOptionBtn = document.getElementById("week-interval-option-btn");
const monthlyIntervalOptionBtn = document.getElementById("month-interval-option-btn");
const pomodoroToggleBtn = document.getElementById("pomodoro-toggle-btn");
const pomodoroPlayBtn = document.getElementById("pomodoro-play-btn");
const pomodoroSkipBtn = document.getElementById("pomodoro-skip-btn");
const pomodoroResetBtn = document.getElementById("pomodoro-reset-btn");
const pomodoroSettingsBtn = document.getElementById("pomodoro-settings-btn");
const pomodoroSaveBtn = document.getElementById("pomodoro-save-btn");
const alertDismissBtn = document.getElementById("alert-dismiss-btn");

/* =============================================================================
INPUTS
============================================================================= */

const pomodoroFocusInput = document.getElementById("pomodoro-focus-inpt");
const pomodoroBreakInput = document.getElementById("pomodoro-break-inpt");

/* =============================================================================
SPANS
============================================================================= */

const secSpan = document.getElementById("seconds-text");
const minSpan = document.getElementById("minutes-text");
const hrSpan = document.getElementById("hours-text");
const taskOnFocusP = document.getElementById("task-on-focus");
const timeIntervalText = document.getElementById("current-interval-text");
const timeIntervalTitle = document.querySelectorAll(".time-interval-option-text")[0];
const pomodoroPhaseSpan = document.getElementById("pomodoro-phase");
const pomodoroTimeSpan = document.getElementById("pomodoro-time");
const alertTitleSpan = document.getElementById("alert-title");
const alertMessageSpan = document.getElementById("alert-message");

/* =============================================================================
CONTAINERS
============================================================================= */

const taskContainer = document.getElementsByClassName("tasks-container")[0];
const taskOnFocusContainer = document.getElementsByClassName("task-on-focus-container")[0];
const navMenu = document.getElementById("nav-menu");
const clockSizeContainer = document.getElementsByClassName("clock-size-options")[0];
const stopwatchWindow = document.getElementById("stopwatch-window");
const reportsWindow = document.getElementById("reports-window");
const chartTaskListPanel = document.querySelector(".chart-data-list-panel");
const chartTasksContainer = document.querySelector(".chart-data-list-container");
const inactivityMsgContainer = document.querySelector(".inactivity-message-container");
const pomodoroContainer = document.querySelector(".pomodoro-container");
const pomodoroSettingsPanel = document.querySelector(".pomodoro-settings");
const alertToast = document.querySelector(".alert-toast");

/* =============================================================================
CHARTS
============================================================================= */

let myPieChart = null;
let myBarChart = null;

/* =============================================================================
GLOBAL VARIABLES
============================================================================= */

let stopwatchRunning = false;

let totalMiliseconds = 0;
let miliseconds = 0;
let seconds = 0;
let minutes = 0;
let hours = 0;
let startTime = undefined;

let currentClockSize = 35;

let  currentSelectedTask = null;

let currentIntervalType = "DAY";

// Task ids that already triggered their estimated time alert
const estimatedLimitNotified = new Set();

