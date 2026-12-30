# My Task Manager

A clean, modern, and responsive **Dynamic Task Manager (To-Do List)** web application built with **HTML5**, **CSS3**, and **Vanilla JavaScript**. It helps users organize daily tasks efficiently with instant filtering, real-time statistics, completion progress tracking, and automatic browser **LocalStorage** persistence.

---

## Live Links

- **GitHub Repository:** `https://github.com/your-username/my-task-manager` *(replace with your repository URL)*
- **Live Demo:** `https://your-username.github.io/my-task-manager/` *(replace with your deployed URL)*

---

## Features

- **Add Tasks Seamlessly:** Create new tasks using the **Add Task** button or by pressing the **Enter** key.
- **Input Validation:** Rejects empty and whitespace-only tasks with clear inline feedback.
- **Mark Complete & Animate:** Toggle tasks as completed using accessible custom checkboxes with smooth checkmark and pulse animations.
- **Delete Individual Tasks:** Remove any task directly from the list with its delete icon button.
- **Smart Filters:** Switch between **All**, **Active**, and **Completed** views with live badge counts.
- **Clear Completed:** Remove all completed tasks in a single click (automatically disabled when none are completed).
- **Live Task Statistics & Progress Bar:** Displays **Total Tasks**, **Remaining**, **Completed**, and a real-time completion percentage bar.
- **Automatic LocalStorage Persistence:** Saves every change automatically and restores tasks when the page is refreshed or reopened.
- **Resilient Error Handling:** Safely recovers from corrupted or invalid LocalStorage data without crashing.
- **XSS-Safe Rendering:** Displays all user-entered task text safely using `textContent` and DOM creation APIs (never `innerHTML`).
- **Friendly Empty States:** Context-aware empty-state messages for an empty list, all tasks completed, or no completed tasks yet.
- **Fully Responsive Design:** Adapts smoothly across desktop, laptop, tablet, and mobile screens using CSS Grid, Flexbox, and media queries.

---

## Technologies Used

- **HTML5** — Semantic markup and accessible form/list structure
- **CSS3** — Custom properties, Flexbox, Grid, smooth transitions, keyframe animations, and responsive media queries
- **Vanilla JavaScript (ES6+)** — State management, event delegation, safe DOM manipulation, and `localStorage` API
- **Google Fonts** — *Plus Jakarta Sans* and *Inter*
- **Inline SVG Icons** — Crisp, lightweight vector icons

---

## Project Folder Structure

```text
To-do-list-P2/
├── index.html   # Semantic HTML structure and UI layout
├── style.css    # Design system, visual styles, animations, and responsiveness
├── app.js       # Task state, LocalStorage persistence, filtering, and DOM logic
└── README.md    # Project documentation
```

The JavaScript file is linked in `index.html` using the `defer` attribute so the HTML document finishes parsing before `app.js` executes.

---

## Running Locally with VS Code Live Server

1. **Clone or download** this repository to your computer.
2. **Open the project folder** in **Visual Studio Code**.
3. Install the **Live Server** extension by *Ritwick Dey* from the VS Code Extensions Marketplace (if not already installed).
4. Right-click `index.html` in the Explorer sidebar and select **"Open with Live Server"** (or click **"Go Live"** in the bottom-right status bar).
5. Your default browser will open the application automatically (typically at `http://127.0.0.1:5500/`).

---

## How Tasks Are Saved and Loaded (LocalStorage)

All tasks are stored in memory inside a JavaScript array named `tasks`, where each task follows this structure:

```json
{
  "id": 1,
  "text": "Complete assignment",
  "done": false
}
```

Tasks are persisted under the LocalStorage key `myTaskManager.tasks.v1`:

1. **Saving (`save()`):**
   - Whenever a task is added, completed, deleted, or cleared, `save()` serializes the `tasks` array using `JSON.stringify(tasks)` and writes it via `localStorage.setItem()`.
   - If LocalStorage is unavailable or full, the call is caught inside a `try/catch` block and a non-blocking notice is shown to the user.

2. **Loading (`load()`):**
   - When the application starts, `load()` reads the stored string with `localStorage.getItem()`.
   - If no saved data exists yet, a first-time visitor starts with an empty `tasks` array.
   - Existing data is parsed with `JSON.parse()` inside a `try/catch` block.
   - Every parsed entry is validated (non-empty `text`, boolean `done`, unique integer `id`). Invalid entries are safely filtered out, duplicate/missing IDs are repaired, and corrupted JSON resets the list cleanly to `[]` without crashing the application.

3. **Rendering (`render()`):**
   - Rebuilds the visible task list directly from the `tasks` array and active filter using `document.createElement()` and `textContent` to guarantee safe rendering of user input.

---

## License

This project is open source and available for portfolio and educational use.
