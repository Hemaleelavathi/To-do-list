"use strict";

const STORAGE_KEY = "myTaskManager.tasks.v1";
const SVG_NS = "http://www.w3.org/2000/svg";

// Application State
let tasks = [];
let currentFilter = "all";
let nextId = 1;
let lastAddedId = null;
let lastCompletedId = null;

// DOM References
const taskForm = document.getElementById("task-form");
const taskInput = document.getElementById("task-input");
const inputError = document.getElementById("input-error");
const taskList = document.getElementById("task-list");
const filterGroup = document.querySelector(".filter-group");
const filterButtons = document.querySelectorAll(".filter-btn");
const clearCompletedBtn = document.getElementById("clear-completed-btn");

const totalCountEl = document.getElementById("total-count");
const activeCountEl = document.getElementById("active-count");
const completedCountEl = document.getElementById("completed-count");
const filterCountAllEl = document.getElementById("filter-count-all");
const filterCountActiveEl = document.getElementById("filter-count-active");
const filterCountCompletedEl = document.getElementById("filter-count-completed");

const progressLabelEl = document.getElementById("progress-label");
const progressPercentEl = document.getElementById("progress-percent");
const progressBarContainer = document.getElementById("progress-bar-container");
const progressFillEl = document.getElementById("progress-fill");

const emptyStateEl = document.getElementById("empty-state");
const emptyIconEl = document.getElementById("empty-icon");
const emptyTitleEl = document.getElementById("empty-title");
const emptySubtitleEl = document.getElementById("empty-subtitle");

const remainingSummaryEl = document.getElementById("remaining-summary");
const syncStatusEl = document.querySelector(".sync-status");
const syncStatusTextEl = document.getElementById("sync-status-text");
const storageNoticeEl = document.getElementById("storage-notice");
const storageNoticeTextEl = document.getElementById("storage-notice-text");

const currentDateEl = document.getElementById("current-date");
const footerYearEl = document.getElementById("footer-year");

/**
 * Show a non-blocking banner message when LocalStorage data was recovered
 * or storage is unavailable.
 */
function showStorageNotice(message) {
  storageNoticeTextEl.textContent = message;
  storageNoticeEl.hidden = false;
}

/**
 * Hide the storage notice banner.
 */
function hideStorageNotice() {
  storageNoticeTextEl.textContent = "";
  storageNoticeEl.hidden = true;
}

/**
 * Update the subtle persistence status indicator in the board footer.
 */
function updateSyncStatus(isSaved) {
  if (isSaved) {
    syncStatusEl.classList.remove("is-warning");
    syncStatusTextEl.textContent = "Saved locally";
  } else {
    syncStatusEl.classList.add("is-warning");
    syncStatusTextEl.textContent = "Not persisted";
  }
}

/**
 * Compute the next unique numeric ID based on existing tasks.
 */
function syncNextId() {
  let maxId = 0;
  for (const task of tasks) {
    if (task.id > maxId) {
      maxId = task.id;
    }
  }
  nextId = maxId + 1;
}

/**
 * Validate and sanitize tasks loaded from LocalStorage.
 * Returns { validTasks, hadInvalidEntries }.
 */
function sanitizeLoadedTasks(parsed) {
  if (!Array.isArray(parsed)) {
    return { validTasks: [], hadInvalidEntries: true };
  }

  const seenIds = new Set();
  const validTasks = [];
  let hadInvalidEntries = false;

  for (const item of parsed) {
    const isObject = item !== null && typeof item === "object" && !Array.isArray(item);
    const hasValidText = isObject && typeof item.text === "string" && item.text.trim().length > 0;
    const hasValidDone = isObject && typeof item.done === "boolean";
    const hasValidId =
      isObject && typeof item.id === "number" && Number.isInteger(item.id) && item.id > 0;

    if (!hasValidText || !hasValidDone) {
      hadInvalidEntries = true;
      continue;
    }

    let safeId = hasValidId ? item.id : null;
    if (safeId === null || seenIds.has(safeId)) {
      hadInvalidEntries = true;
      safeId = null;
    } else {
      seenIds.add(safeId);
    }

    validTasks.push({
      id: safeId,
      text: item.text.trim(),
      done: item.done,
    });
  }

  // Re-assign missing/duplicate IDs cleanly without colliding with existing ones.
  let maxExistingId = 0;
  for (const task of validTasks) {
    if (task.id !== null && task.id > maxExistingId) {
      maxExistingId = task.id;
    }
  }

  for (const task of validTasks) {
    if (task.id === null) {
      maxExistingId += 1;
      task.id = maxExistingId;
    }
  }

  return { validTasks, hadInvalidEntries };
}

/**
 * Save the current `tasks` array to LocalStorage using JSON.stringify().
 */
function save() {
  try {
    const serialized = JSON.stringify(tasks);
    window.localStorage.setItem(STORAGE_KEY, serialized);
    updateSyncStatus(true);
  } catch (error) {
    updateSyncStatus(false);
    showStorageNotice(
      "LocalStorage is unavailable or full. Changes will only remain until you refresh."
    );
    console.warn("Unable to save tasks to LocalStorage:", error);
  }
}

/**
 * Load tasks from LocalStorage using JSON.parse() inside try/catch.
 * Handles corrupted, missing, or invalid data gracefully without crashing.
 */
function load() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      tasks = [];
      nextId = 1;
      updateSyncStatus(true);
      hideStorageNotice();
      return;
    }

    const parsed = JSON.parse(raw);
    const { validTasks, hadInvalidEntries } = sanitizeLoadedTasks(parsed);

    tasks = validTasks;
    syncNextId();

    if (hadInvalidEntries) {
      showStorageNotice(
        "Some invalid saved task data was detected and safely cleaned up."
      );
      save();
    } else {
      updateSyncStatus(true);
      hideStorageNotice();
    }
  } catch (error) {
    // Corrupted JSON or inaccessible LocalStorage
    tasks = [];
    nextId = 1;

    try {
      window.localStorage.removeItem(STORAGE_KEY);
      updateSyncStatus(true);
      showStorageNotice(
        "Saved task data was corrupted and has been safely reset to an empty list."
      );
    } catch (storageError) {
      updateSyncStatus(false);
      showStorageNotice(
        "LocalStorage is unavailable. Tasks can still be managed for this session."
      );
    }

    console.warn("Recovered from invalid LocalStorage data:", error);
  }
}

/**
 * Create an inline SVG element safely using createElementNS (no innerHTML).
 */
function createSvgIcon(viewBox, paths, strokeWidth = "2") {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", viewBox);
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", strokeWidth);
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");

  for (const spec of paths) {
    const el = document.createElementNS(SVG_NS, spec.tag);
    for (const [attr, value] of Object.entries(spec.attrs)) {
      el.setAttribute(attr, value);
    }
    svg.appendChild(el);
  }

  return svg;
}

/**
 * Create a single task list item <li> using safe DOM methods and textContent.
 */
function createTaskElement(task) {
  const li = document.createElement("li");
  li.className = "task-item";
  li.dataset.id = String(task.id);

  if (task.done) {
    li.classList.add("is-done");
  }
  if (task.id === lastAddedId) {
    li.classList.add("is-new");
  }
  if (task.id === lastCompletedId && task.done) {
    li.classList.add("is-just-completed");
  }

  // Checkbox + text wrapper
  const label = document.createElement("label");
  label.className = "task-label";

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.className = "task-checkbox-input";
  checkbox.checked = task.done;
  checkbox.setAttribute(
    "aria-label",
    task.done ? `Mark "${task.text}" as active` : `Mark "${task.text}" as completed`
  );

  const checkboxVisual = document.createElement("span");
  checkboxVisual.className = "task-checkbox-visual";
  checkboxVisual.setAttribute("aria-hidden", "true");
  const checkIcon = createSvgIcon(
    "0 0 24 24",
    [{ tag: "path", attrs: { d: "M5 13l4 4L19 7" } }],
    "3"
  );
  checkboxVisual.appendChild(checkIcon);

  const textSpan = document.createElement("span");
  textSpan.className = "task-text";
  textSpan.textContent = task.text;

  label.appendChild(checkbox);
  label.appendChild(checkboxVisual);
  label.appendChild(textSpan);

  // Delete button
  const deleteBtn = document.createElement("button");
  deleteBtn.type = "button";
  deleteBtn.className = "delete-btn";
  deleteBtn.dataset.action = "delete";
  deleteBtn.setAttribute("aria-label", `Delete task "${task.text}"`);
  deleteBtn.setAttribute("title", "Delete task");

  const trashIcon = createSvgIcon("0 0 24 24", [
    { tag: "polyline", attrs: { points: "3 6 5 6 21 6" } },
    {
      tag: "path",
      attrs: { d: "M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" },
    },
    { tag: "path", attrs: { d: "M10 11v6" } },
    { tag: "path", attrs: { d: "M14 11v6" } },
    {
      tag: "path",
      attrs: { d: "M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" },
    },
  ]);
  deleteBtn.appendChild(trashIcon);

  li.appendChild(label);
  li.appendChild(deleteBtn);

  return li;
}

/**
 * Return the subset of `tasks` matching the currently selected filter.
 */
function getFilteredTasks() {
  if (currentFilter === "active") {
    return tasks.filter((task) => !task.done);
  }
  if (currentFilter === "completed") {
    return tasks.filter((task) => task.done);
  }
  return tasks;
}

/**
 * Update statistics, filter badges, progress bar, clear button, and summary text.
 */
function updateStats() {
  const totalCount = tasks.length;
  const completedCount = tasks.filter((task) => task.done).length;
  const activeCount = totalCount - completedCount;
  const percent = totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);

  totalCountEl.textContent = String(totalCount);
  activeCountEl.textContent = String(activeCount);
  completedCountEl.textContent = String(completedCount);

  filterCountAllEl.textContent = String(totalCount);
  filterCountActiveEl.textContent = String(activeCount);
  filterCountCompletedEl.textContent = String(completedCount);

  progressPercentEl.textContent = `${percent}%`;
  progressBarContainer.setAttribute("aria-valuenow", String(percent));
  progressFillEl.style.width = `${percent}%`;
  progressFillEl.classList.toggle("has-progress", percent > 0);

  if (totalCount === 0) {
    progressLabelEl.textContent = "Ready when you are";
  } else if (activeCount === 0) {
    progressLabelEl.textContent = `All ${totalCount} ${
      totalCount === 1 ? "task" : "tasks"
    } completed — great job!`;
  } else {
    progressLabelEl.textContent = `${completedCount} of ${totalCount} tasks completed`;
  }

  if (totalCount === 0) {
    remainingSummaryEl.textContent = "No tasks on your list";
  } else if (activeCount === 0) {
    remainingSummaryEl.textContent = "All tasks completed!";
  } else {
    remainingSummaryEl.textContent = `${activeCount} active ${
      activeCount === 1 ? "task" : "tasks"
    } remaining`;
  }

  clearCompletedBtn.disabled = completedCount === 0;
}

/**
 * Update the friendly empty state message depending on the active filter.
 */
function updateEmptyState(visibleCount, totalCount) {
  if (visibleCount > 0) {
    emptyStateEl.hidden = true;
    return;
  }

  emptyIconEl.className = "empty-icon";

  if (totalCount === 0) {
    emptyTitleEl.textContent = "No tasks yet";
    emptySubtitleEl.textContent =
      "Add your first task above to start building momentum for your day.";
  } else if (currentFilter === "active") {
    emptyIconEl.classList.add("empty-icon--success");
    emptyTitleEl.textContent = "You're all caught up!";
    emptySubtitleEl.textContent =
      "Every task on your list is completed. Take a breather or add something new.";
  } else {
    emptyIconEl.classList.add("empty-icon--neutral");
    emptyTitleEl.textContent = "No completed tasks yet";
    emptySubtitleEl.textContent =
      "Check off tasks as you finish them and they will appear right here.";
  }

  emptyStateEl.hidden = false;
}

/**
 * Update the active visual state and aria-pressed attribute on filter buttons.
 */
function updateFilterButtons() {
  for (const btn of filterButtons) {
    const isActive = btn.dataset.filter === currentFilter;
    btn.classList.toggle("is-active", isActive);
    btn.setAttribute("aria-pressed", String(isActive));
  }
}

/**
 * Rebuild the task list DOM from the `tasks` array and update all UI metrics.
 */
function render() {
  const filteredTasks = getFilteredTasks();
  const fragment = document.createDocumentFragment();

  for (const task of filteredTasks) {
    fragment.appendChild(createTaskElement(task));
  }

  taskList.replaceChildren(fragment);

  updateFilterButtons();
  updateStats();
  updateEmptyState(filteredTasks.length, tasks.length);

  // Reset one-shot animation markers after render completes.
  lastAddedId = null;
  lastCompletedId = null;
}

/**
 * Display an inline validation error for empty or whitespace-only tasks.
 */
function showInputError(message) {
  inputError.textContent = message;
  inputError.classList.add("is-visible");
  taskInput.classList.remove("is-invalid");
  // Force reflow so the shake animation replays cleanly on repeated empty submits.
  void taskInput.offsetWidth;
  taskInput.classList.add("is-invalid");
  taskInput.setAttribute("aria-invalid", "true");
}

/**
 * Clear any visible input validation error.
 */
function clearInputError() {
  inputError.textContent = "";
  inputError.classList.remove("is-visible");
  taskInput.classList.remove("is-invalid");
  taskInput.removeAttribute("aria-invalid");
}

/**
 * Add a new task to the `tasks` array, save, and re-render.
 */
function addTask(rawText) {
  const text = rawText.trim();
  if (!text) {
    showInputError("Please enter a task before adding it.");
    taskInput.focus();
    return;
  }

  clearInputError();

  const newTask = {
    id: nextId,
    text,
    done: false,
  };
  nextId += 1;

  // Insert newest tasks at the top so immediate feedback is always visible.
  tasks.unshift(newTask);
  lastAddedId = newTask.id;

  // If the user is viewing Completed, switch to All so they immediately see their new task.
  if (currentFilter === "completed") {
    currentFilter = "all";
  }

  save();
  render();

  taskInput.value = "";
  taskInput.focus();
}

/**
 * Toggle the completed state of a task by ID.
 */
function toggleTask(taskId) {
  const task = tasks.find((item) => item.id === taskId);
  if (!task) {
    return;
  }

  task.done = !task.done;
  lastCompletedId = task.done ? task.id : null;

  save();
  render();
}

/**
 * Delete a task by ID.
 */
function deleteTask(taskId) {
  const index = tasks.findIndex((item) => item.id === taskId);
  if (index === -1) {
    return;
  }

  tasks.splice(index, 1);
  save();
  render();
}

/**
 * Remove all completed tasks.
 */
function clearCompletedTasks() {
  const hadCompleted = tasks.some((task) => task.done);
  if (!hadCompleted) {
    return;
  }

  tasks = tasks.filter((task) => !task.done);
  save();
  render();
}

/**
 * Render the current date pill and copyright year.
 */
function initializeMetadata() {
  const now = new Date();
  try {
    currentDateEl.textContent = now.toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  } catch (error) {
    currentDateEl.textContent = now.toDateString();
  }
  footerYearEl.textContent = String(now.getFullYear());
}

/* ==========================================================================
   Event Listeners
   ========================================================================== */

// Handle form submission (Add Task button click and Enter key press)
taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  addTask(taskInput.value);
});

// Clear validation feedback as soon as the user types
taskInput.addEventListener("input", () => {
  if (taskInput.classList.contains("is-invalid") && taskInput.value.trim().length > 0) {
    clearInputError();
  }
});

// Keyboard shortcut: Escape clears the task input and validation error
taskInput.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    taskInput.value = "";
    clearInputError();
  }
});

// Event delegation for filter buttons (All / Active / Completed)
filterGroup.addEventListener("click", (event) => {
  const button = event.target.closest(".filter-btn");
  if (!button) {
    return;
  }

  const nextFilter = button.dataset.filter;
  if (!nextFilter || nextFilter === currentFilter) {
    return;
  }

  currentFilter = nextFilter;
  render();
});

// Clear Completed button click
clearCompletedBtn.addEventListener("click", () => {
  clearCompletedTasks();
});

// Event delegation for toggling task completion checkboxes
taskList.addEventListener("change", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLInputElement) || !target.classList.contains("task-checkbox-input")) {
    return;
  }

  const taskItem = target.closest(".task-item");
  if (!taskItem) {
    return;
  }

  const taskId = Number(taskItem.dataset.id);
  if (!Number.isNaN(taskId)) {
    toggleTask(taskId);
  }
});

// Event delegation for deleting individual tasks
taskList.addEventListener("click", (event) => {
  const deleteButton = event.target.closest("[data-action='delete']");
  if (!deleteButton) {
    return;
  }

  const taskItem = deleteButton.closest(".task-item");
  if (!taskItem) {
    return;
  }

  const taskId = Number(taskItem.dataset.id);
  if (!Number.isNaN(taskId)) {
    deleteTask(taskId);
  }
});

/* ==========================================================================
   Application Initialization
   ========================================================================== */
initializeMetadata();
load();
render();
