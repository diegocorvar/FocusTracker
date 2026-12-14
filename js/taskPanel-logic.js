/* =============================================================================
ON PAGE LOAD
============================================================================= */

loadPendingTasks();

async function loadPendingTasks() {
    const tasks = await window.electronAPI.requestIncompleteTasks();
    if (!tasks) return;

    for(let task of tasks){
        await addTaskToPanel(addNewTaskBtn, task.id, task.name);
    }
    toggleShowFinishFocusTrackBtn();
}

/* =============================================================================
ADD NEW TASK BTN
============================================================================= */

addNewTaskBtn.addEventListener("click", () => {
    const taskOptions = prepareNewTask();
    taskOptions.style.setProperty("--element-size", 1);
});

function prepareNewTask() {
    const newPendingTask = openTaskOptions(addNewTaskBtn);
    downPanelScroll();
    enableSaveBtn(newPendingTask, saveNewTask);
    enableDeleteBtn(newPendingTask);
    return newPendingTask;
}

function downPanelScroll() {
    taskContainer.scrollTop = taskContainer.scrollHeight;
}

/* =============================================================================
TASK OPTIONS CONTROLLER
============================================================================= */

function openTaskOptions(referenceElement, taskName = '', taskId = '', estimatedTimeInSec = 0) {
    const taskOptions = `
        <li id ="${taskId}" class="task selected task-options hide-by-size">
            <input required title="Click to edit" spellcheck="false" class="task-text-inpt" type="text" placeholder="Insert task name">
            <input title="Estimated time in minutes (optional)" class="task-text-inpt task-estimate-inpt" type="number" min="0" step="1" placeholder="Min">
            <div class="task-options-container">
                <div class="delete-task-btn-container">
                    <div class="popup-message hide-by-size">
                        <div class="warning-message-container">
                            <span class="warning-message-text">Are you sure?</span>
                            <div>
                                <button class="decision-btn afirmative-btn">YEP</button>
                                <button class="decision-btn negative-btn">NOP</button>
                            </div>
                        </div>
                    </div>
                    <img
                        class="task-icon task-settings-btn delete-task-btn"  
                        title="Delete task" 
                        src="../assets/icons/delete_task_icon.png"
                    >
                </div>
                <img
                    class="task-icon task-settings-btn save-task-btn"
                    title="Save changes"
                    src="../assets/icons/save_task_changes_icon.png"
                >
            </div>
        </li>
    `;

    referenceElement.insertAdjacentHTML("beforebegin", taskOptions);
    const openedOptions = referenceElement.previousElementSibling;

    // User text is assigned as a property so it is never parsed as HTML
    openedOptions.querySelector(".task-text-inpt").value = taskName;
    const estimateInput = openedOptions.querySelector(".task-estimate-inpt");
    if (estimatedTimeInSec > 0) estimateInput.value = Math.round(estimatedTimeInSec / 60);
    estimateInput.dataset.initialValue = estimateInput.value;

    focusOnTaskOptions(openedOptions.querySelector(".task-text-inpt"));
    return openedOptions;
}

/* --------------------------------------------------------------------------
WHITIN TASK OPTIONS: SAVE TASK BUTTON
-------------------------------------------------------------------------- */

function enableSaveBtn(task, btnBehavior) {
    const saveBtn = task.querySelector(".save-task-btn");
    const taskInput = task.querySelector(".task-text-inpt");

    saveBtn.addEventListener("click", async () => {
        playSound(7);
        const taskName = taskInput.value;
        const estimateInput = task.querySelector(".task-estimate-inpt");
        if (taskName.trim() === ""){
            showErrorOnElement(taskInput);
        }
        else if (!estimateInput.checkValidity()){
            showErrorOnElement(estimateInput);
        }
        else{
            const taskId = await btnBehavior(task);
            exitTaskOptions(task, taskId, taskName);
        }

        if (task.id) playSound(SAVE_TASK_CHANGES_SOUND);
        else playSound(SAVE_NEW_TASK_SOUND);
    });
}


/* --------------------------------------------------------------------------
WHITIN TASK OPTIONS: DELETE TASK BUTTON
-------------------------------------------------------------------------- */

function enableDeleteBtn(task) {
    const deleteBtn = task.querySelector(".delete-task-btn");

    deleteBtn.addEventListener("click", async () => {
        const warningMessage = task.querySelector(".popup-message");
        warningMessage.style.setProperty("--element-size", 1);
        enableDeleteConfirmMessage(task);
        playSound(BASE_CLICK_SOUND);
    });
}

/* --------------------------------------------------------------------------
WHITIN TASK OPTIONS: WARNING MESSAGE FOR DELETE TASK BUTTON
-------------------------------------------------------------------------- */

function enableDeleteConfirmMessage(task) {
    const warningMessage = task.querySelector(".popup-message");
    const confirmDeleteBtn = task.querySelector(".afirmative-btn");
    const cancelDeleteBtn = task.querySelector(".negative-btn");

    confirmDeleteBtn.addEventListener("click", async () => {
        if(task.id) {
            if(!(await deleteTask(task))) {
                console.log("error deleting the task");
                return
            }
            estimatedLimitNotified.delete(task.id);
            if(currentSelectedTask?.id === task.id) {
                currentSelectedTask = null;
                taskOnFocusP.textContent = "Something";
            } 
        } 
            
        
        exitTaskOptions(task);
        playSound(DELETE_TASK_SOUND);
    });
    cancelDeleteBtn.addEventListener("click", () => {
        playSound(BASE_CLICK_SOUND);
        warningMessage.style.setProperty("--element-size", 0);
    })
}

/* --------------------------------------------------------------------------
TASK OPTIONS LOGIC
-------------------------------------------------------------------------- */

function exitTaskOptions(task, taskId = null, taskName = null) {
    switchElementsAvailability(renableElements);

    task.style.setProperty("--element-size", 0);
    if (taskId !== null) setTimeout(() => addTaskToPanel(task, taskId, taskName), 200);
    setTimeout(() => task.remove(), 250);
}

function focusOnTaskOptions(task) {
    switchElementsAvailability(disableElements);
    task.focus();
}

function switchElementsAvailability(switchFunction) {
    switchFunction(document.querySelectorAll(".task:not(.task-options)"));
    switchFunction(document.querySelectorAll(".action-btn"));
    switchFunction(document.querySelectorAll(".nav-options-container"));
    switchFunction(document.querySelectorAll(".clock-container"));
    switchFunction(document.querySelectorAll(".pomodoro-container"));
}

function renableElements(elementList) {
    for (let element of elementList) {
        element.classList.remove("disable-interaction");
    }
}

function disableElements(elementList) {
    for (let element of elementList) {
        element.classList.add("disable-interaction");
    }
}

function showErrorOnElement(element) {
    element.classList.add("error");
    element.focus();
    setTimeout(() => element.classList.remove("error"), 200);
}

/* =============================================================================
ADD TASK TO PANEL
============================================================================= */

async function addTaskToPanel(referenceElement, taskId, taskName) {
    const task = `
        <li id="${taskId}" class="task">
            <div>
                <input class="task-checkbox" type="checkbox">
                <span class="task-text"></span>
            </div>
            <div>
                <span class="task-estimate hide" title="Focused / estimated time"></span>
                <img 
                    class="task-icon task-settings-btn" 
                    src="../assets/icons/task_options_icon.png"
                >
            </div>
        </li>
    `;

    referenceElement.insertAdjacentHTML("beforebegin", task);
    const taskAdded = referenceElement.previousElementSibling;
    taskAdded.querySelector(".task-text").textContent = taskName;
    enableTaskFeatures(taskAdded);

    const storedTask = await getTask(taskAdded);
    taskAdded.dataset.focusTime = storedTask.focusTimeInSec;
    taskAdded.dataset.estimatedTime = storedTask.estimatedTimeInSec ?? 0;
    updateTaskEstimateBadge(taskAdded);

    if (storedTask.completionDate){
        taskAdded.classList.add("finished");
        taskAdded.querySelector(".task-checkbox").checked = true;
    }

    // An edited task is rendered as a new element: keep it as the selected one
    if (currentSelectedTask?.id === taskAdded.id) {
        currentSelectedTask = taskAdded;
        taskAdded.classList.add("selected");
    }

    return taskAdded;
}

function addFocusTimeToTask(task, focusTimeInSec) {
    task.dataset.focusTime = Number(task.dataset.focusTime) + focusTimeInSec;
    updateTaskEstimateBadge(task);
}

// "05:00" for a new task, "03:20 / 05:00" once it has focus time
function updateTaskEstimateBadge(task) {
    const badge = task.querySelector(".task-estimate");
    const estimate = Number(task.dataset.estimatedTime);
    badge.classList.toggle("hide", !(estimate > 0));
    if (!(estimate > 0)) return;

    // The margin absorbs floating point error (299.9999 must read as 05:00)
    const focused = Math.floor(Number(task.dataset.focusTime) + 0.001);
    badge.textContent = focused > 0
        ? `${formatDuration(focused)} / ${formatDuration(estimate)}`
        : formatDuration(estimate);
    badge.classList.toggle("over-limit", focused >= estimate);
}

function enableTaskFeatures(task) {
    enableSettingsBtn(task);
    enableToSelectTask(task);
    enableCheckBoxTask(task);
}

function enableSettingsBtn(task) {
    const taskSettingsBtn = task.querySelector(".task-settings-btn");
    const taskName = task.querySelector(".task-text").textContent;

    taskSettingsBtn.addEventListener("click", (event) => {
        // Editing a task must not select it
        event.stopPropagation();
        const estimate = Number(task.dataset.estimatedTime);
        const taskOptions = openTaskOptions(task, taskName, task.id, estimate);
        taskOptions.style.setProperty("--element-size", 1);
        enableSaveBtn(taskOptions, renameTask);
        enableDeleteBtn(taskOptions);
        playSound(BASE_CLICK_SOUND);
        task.remove();
    });
}

function enableToSelectTask(task) {
    task.addEventListener("click", () => {
        if (task.classList.contains("selected")) return;
        if (task.classList.contains("finished")) return;
        playSound(BASE_CLICK_SOUND);
    });
    task.addEventListener("click", () => {
        const checkBoxTask = task.querySelector(".task-checkbox");

        if (checkBoxTask.checked) return;

        if (currentSelectedTask) {
            currentSelectedTask.classList.remove("selected");
        } 
        task.classList.add("selected");
        currentSelectedTask = task; 
    });
}

function enableCheckBoxTask(task) {
    const checkBoxTask = task.querySelector(".task-checkbox");

    checkBoxTask.addEventListener("click", async () => {
        if (!checkBoxTask.checked) {
            if (await removeFinishDateOf(task)){
                task.classList.remove("finished");
                playSound(BASE_CLICK_SOUND);
            }
        }
        else {
            if (await setFinishDateTo(task)) {
                task.classList.add("finished");
                playSound(6);
            }
                
        }
        if(currentSelectedTask === task) {
            currentSelectedTask.classList.remove("selected");
            currentSelectedTask = null;
            taskOnFocusP.textContent = "Something";
        }
        toggleShowFinishFocusTrackBtn();
    });
}

function toggleShowFinishFocusTrackBtn() {
    const completedTasks = document.querySelectorAll(".finished");

    if(completedTasks.length) {
        finishSessionTrackBtn.classList.remove("hide");
    }
    else {
        finishSessionTrackBtn.classList.add("hide");
    }
}

/* =============================================================================
DATABASE QUERIES
============================================================================= */

async function renameTask(task) {
    const taskId = task.id
    const taskName = task.querySelector(".task-text-inpt").value;
    const data = {
        name: taskName,
        id: parseInt(taskId, 10),
        estimatedTimeInSec: readEstimatedTimeInSec(task)
    }
    const updatedTaskId = await window.electronAPI.sendTaskToRename(data);

    // A new estimate re-arms the time limit alert
    const estimateInput = task.querySelector(".task-estimate-inpt");
    if (estimateInput.value !== estimateInput.dataset.initialValue)
        estimatedLimitNotified.delete(taskId);

    return updatedTaskId;
}

function readEstimatedTimeInSec(task) {
    return Number(task.querySelector(".task-estimate-inpt").value) * 60;
}

async function saveNewTask(task) {
    const taskName = task.querySelector(".task-text-inpt").value;
    const data = {name: taskName, estimatedTimeInSec: readEstimatedTimeInSec(task)};
    const id = await window.electronAPI.sendTaskToInsert(data);
    return id;
}

async function deleteTask(task) {
    const taskId = parseInt(task.id, 10);
    const data = {id: taskId};
    const result = await window.electronAPI.sendTaskToDelete(data);
    return result;
}

async function setTaskAsComplete(task) {
    const taskId = parseInt(task.id, 10);
    const data = {id: taskId};
    const result = await window.electronAPI.sendTaskToComplete(data);
    if (!result) console.log("setTaskAsComplete failed");
    return result;
}

async function setTaskAsIncomplete(task) {
    const taskId = parseInt(task.id, 10);
    const data = {id: taskId};
    const result = await window.electronAPI.sendTaskToIncomplete(data);
    if (!result) console.log("setTaskAsIncomplete failed");
    return result;
}

async function setFinishDateTo(task) {
    const taskId = parseInt(task.id, 10);
    const data = {id: taskId};
    const result = await window.electronAPI.sendTaskToSetFinishDate(data);
    if (!result) console.log("setFinishDateTo failed");
    return result;
}

async function removeFinishDateOf(task) {
    const taskId = parseInt(task.id, 10);
    const data = {id: taskId};
    const result = await window.electronAPI.sendTaskToRemoveFinishDate(data);
    if (!result) console.log("removeFinishDateOf failed");
    return result;
}

async function getTask(task) {
    const taskId = parseInt(task.id, 10);
    const data = {id: taskId};
    const result = await window.electronAPI.requestTask(data);
    if (!result) console.log("getTask failed");
    return result;
}