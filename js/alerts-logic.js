/* =============================================================================
ALERTS: in-app message, sound and native notification when in background
============================================================================= */

alertDismissBtn.addEventListener("click", () => dismissAlert());

function showAlert(title, message) {
    alertTitleSpan.textContent = title;
    alertMessageSpan.textContent = message;
    alertToast.style.setProperty("--element-size", 1);
    playSound(ALERT_SOUND);
    sendNativeNotification(title, message);
}

function dismissAlert() {
    alertToast.style.setProperty("--element-size", 0);
}

/* =============================================================================
MAIN PROCESS REQUESTS
============================================================================= */

async function sendNativeNotification(title, body) {
    await window.electronAPI.showNotification({ title, body });
}
