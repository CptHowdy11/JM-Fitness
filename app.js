const STORAGE_KEY = "jm-fitness-state-v1";
const WEEKLY_GOAL = 4;
const EXERCISE_SUGGESTIONS = [
  "Back squat", "Bench press", "Deadlift", "Overhead press", "Pull-up",
  "Barbell row", "Lunge", "Leg press", "Lat pulldown", "Bicep curl"
];

const defaultState = { workouts: [], preferences: { theme: "light" } };
let state = loadState();
let exerciseSequence = 0;

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved || !Array.isArray(saved.workouts)) return structuredClone(defaultState);
    return {
      workouts: saved.workouts,
      preferences: { ...defaultState.preferences, ...saved.preferences }
    };
  } catch {
    return structuredClone(defaultState);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function localDateValue(date = new Date()) {
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

function parseLocalDate(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function startOfWeek(date = new Date()) {
  const result = new Date(date);
  const day = (result.getDay() + 6) % 7;
  result.setHours(0, 0, 0, 0);
  result.setDate(result.getDate() - day);
  return result;
}

function thisWeeksWorkouts() {
  const start = startOfWeek();
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  return state.workouts.filter((workout) => {
    const date = parseLocalDate(workout.date);
    return date >= start && date < end;
  });
}

function workoutStats(workout) {
  return workout.exercises.reduce((stats, exercise) => {
    const sets = Number(exercise.sets) || 0;
    const reps = Number(exercise.reps) || 0;
    const weight = Number(exercise.weight) || 0;
    stats.sets += sets;
    stats.volume += sets * reps * weight;
    return stats;
  }, { sets: 0, volume: 0 });
}

function formatNumber(value) {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[character]);
}

function makeId() {
  return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function showView(viewName) {
  document.querySelectorAll(".view").forEach((view) => view.classList.toggle("is-active", view.id === `${viewName}-view`));
  document.querySelectorAll("[data-view-link]").forEach((link) => link.classList.toggle("is-active", link.dataset.viewLink === viewName));
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (viewName === "log" && document.querySelectorAll(".exercise-card").length === 0) resetWorkoutForm();
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]').content = theme === "dark" ? "#111713" : "#f4f7f1";
  document.getElementById("theme-label").textContent = theme === "dark" ? "Light mode" : "Dark mode";
}

function toggleTheme() {
  state.preferences.theme = state.preferences.theme === "dark" ? "light" : "dark";
  applyTheme(state.preferences.theme);
  saveState();
}

function addExercise(values = {}) {
  exerciseSequence += 1;
  const id = `exercise-${exerciseSequence}`;
  const card = document.createElement("article");
  card.className = "panel exercise-card";
  card.dataset.exerciseId = id;
  card.innerHTML = `
    <label>Exercise
      <input name="exercise-name" list="exercise-suggestions" placeholder="e.g. Bench press" maxlength="60" required value="${escapeHtml(values.name || "")}" />
    </label>
    <label>Sets<input name="sets" type="number" min="1" max="99" inputmode="numeric" required value="${values.sets || 3}" /></label>
    <label>Reps<input name="reps" type="number" min="1" max="999" inputmode="numeric" required value="${values.reps || 8}" /></label>
    <label>Weight (lb)<input name="weight" type="number" min="0" max="9999" step="0.5" inputmode="decimal" required value="${values.weight ?? 0}" /></label>
    <button class="delete-button remove-exercise" type="button" aria-label="Remove exercise">×</button>`;
  card.querySelector(".remove-exercise").addEventListener("click", () => {
    if (document.querySelectorAll(".exercise-card").length > 1) card.remove();
    else showToast("A workout needs at least one exercise.");
  });
  document.getElementById("exercise-list").append(card);
}

function resetWorkoutForm() {
  document.getElementById("workout-form").reset();
  document.getElementById("workout-date").value = localDateValue();
  document.getElementById("exercise-list").innerHTML = "";
  addExercise();
}

function collectExercises() {
  return [...document.querySelectorAll(".exercise-card")].map((card) => ({
    id: makeId(),
    name: card.querySelector('[name="exercise-name"]').value.trim(),
    sets: Number(card.querySelector('[name="sets"]').value),
    reps: Number(card.querySelector('[name="reps"]').value),
    weight: Number(card.querySelector('[name="weight"]').value)
  }));
}

function renderWorkoutList(workouts, includeDelete = false) {
  if (!workouts.length) {
    return `<div class="empty-state"><div class="empty-state-icon">↗</div><h3>No workouts yet</h3><p>Log your first session and your progress will show up here.</p><button class="button button-primary" data-view-link="log">Log a workout</button></div>`;
  }
  const cards = workouts.map((workout) => {
    const date = parseLocalDate(workout.date);
    const stats = workoutStats(workout);
    return `<article class="workout-card">
      <div class="date-block"><span>${date.toLocaleDateString("en-US", { month: "short" })}</span><strong>${date.getDate()}</strong></div>
      <div><h3>${escapeHtml(workout.name)}</h3><p class="workout-meta">${workout.exercises.length} exercise${workout.exercises.length === 1 ? "" : "s"} · ${stats.sets} sets · ${formatNumber(stats.volume)} lb volume</p></div>
      ${includeDelete ? `<button class="delete-button" data-delete-workout="${workout.id}" aria-label="Delete ${escapeHtml(workout.name)}">×</button>` : ""}
    </article>`;
  }).join("");
  return `<div class="workout-list">${cards}</div>`;
}

function renderDashboard() {
  const weekly = thisWeeksWorkouts();
  const totals = weekly.reduce((result, workout) => {
    const stats = workoutStats(workout);
    result.sets += stats.sets;
    result.volume += stats.volume;
    return result;
  }, { sets: 0, volume: 0 });
  document.getElementById("weekly-workouts").textContent = weekly.length;
  document.getElementById("weekly-sets").textContent = totals.sets;
  document.getElementById("weekly-volume").textContent = formatNumber(totals.volume);
  document.getElementById("goal-count").textContent = `${Math.min(weekly.length, WEEKLY_GOAL)} / ${WEEKLY_GOAL}`;
  const progress = Math.min((weekly.length / WEEKLY_GOAL) * 100, 100);
  document.getElementById("goal-progress").style.width = `${progress}%`;
  const progressTrack = document.querySelector(".progress-track");
  progressTrack.setAttribute("aria-valuenow", Math.min(weekly.length, WEEKLY_GOAL));

  const start = startOfWeek();
  const completedDates = new Set(weekly.map((workout) => workout.date));
  document.getElementById("week-dots").innerHTML = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start);
    date.setDate(date.getDate() + index);
    const done = completedDates.has(localDateValue(date));
    const label = date.toLocaleDateString("en-US", { weekday: "narrow" });
    return `<div class="day-dot ${done ? "is-done" : ""}"><span>${done ? "✓" : date.getDate()}</span>${label}</div>`;
  }).join("");

  const sorted = [...state.workouts].sort((a, b) => b.date.localeCompare(a.date));
  document.getElementById("recent-workouts").innerHTML = renderWorkoutList(sorted.slice(0, 3));
}

function renderHistory() {
  const sorted = [...state.workouts].sort((a, b) => b.date.localeCompare(a.date));
  document.getElementById("history-workouts").innerHTML = renderWorkoutList(sorted, true);
}

function renderAll() {
  renderDashboard();
  renderHistory();
  bindDynamicNavigation();
}

function bindDynamicNavigation() {
  document.querySelectorAll("[data-view-link]").forEach((element) => {
    if (element.dataset.navigationBound) return;
    element.dataset.navigationBound = "true";
    element.addEventListener("click", (event) => {
      event.preventDefault();
      showView(element.dataset.viewLink);
    });
  });
}

let toastTimer;
function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 2600);
}

function initialize() {
  const today = new Date();
  document.getElementById("today-label").textContent = today.toLocaleDateString("en-US", {
    weekday: "long", month: "long", day: "numeric"
  });
  const datalist = document.createElement("datalist");
  datalist.id = "exercise-suggestions";
  datalist.innerHTML = EXERCISE_SUGGESTIONS.map((name) => `<option value="${name}"></option>`).join("");
  document.body.append(datalist);
  applyTheme(state.preferences.theme);
  resetWorkoutForm();
  renderAll();

  document.getElementById("theme-toggle").addEventListener("click", toggleTheme);
  document.getElementById("mobile-theme-toggle").addEventListener("click", toggleTheme);
  document.getElementById("add-exercise").addEventListener("click", () => addExercise());
  document.getElementById("workout-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const workout = {
      id: makeId(),
      date: document.getElementById("workout-date").value,
      name: document.getElementById("workout-name").value.trim(),
      notes: document.getElementById("workout-notes").value.trim(),
      exercises: collectExercises()
    };
    state.workouts.push(workout);
    saveState();
    resetWorkoutForm();
    renderAll();
    showView("dashboard");
    showToast("Workout saved. Nice work.");
  });
  document.getElementById("history-workouts").addEventListener("click", (event) => {
    const button = event.target.closest("[data-delete-workout]");
    if (!button) return;
    const workout = state.workouts.find((item) => item.id === button.dataset.deleteWorkout);
    if (!workout || !confirm(`Delete “${workout.name}”? This cannot be undone.`)) return;
    state.workouts = state.workouts.filter((item) => item.id !== workout.id);
    saveState();
    renderAll();
    showToast("Workout deleted.");
  });
}

initialize();
