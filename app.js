const STORAGE_KEY = "jm-fitness-state-v1";
const SYNC_KEY_STORAGE = "jm-fitness-sync-key";
const AI_PLAN_ENDPOINT = "https://jm-fitness-ai.jm-fitness-cpthowdy11.workers.dev/api/ai-plan";
const CLOUD_API_ROOT = "https://jm-fitness-ai.jm-fitness-cpthowdy11.workers.dev";
const WEEKLY_GOAL = 4;
const NUTRITION_GOALS = { calories: 2300, protein: 115, carbs: 250, fat: 75 };
const STARTING_WEIGHT = 227;
const GOAL_WEIGHT = 217;
const PLAN_EXERCISES = [
  { name: "Push-ups", sets: 3, reps: 20, weight: 0 },
  { name: "Resistance band or dumbbell rows", sets: 3, reps: 12, weight: 0 },
  { name: "Chair or goblet squats", sets: 3, reps: 12, weight: 0 },
  { name: "Step-ups or reverse lunges", sets: 2, reps: 10, weight: 0 },
  { name: "Hip hinges", sets: 3, reps: 10, weight: 0 },
  { name: "Overhead presses", sets: 2, reps: 10, weight: 0 },
  { name: "Calf raises", sets: 2, reps: 15, weight: 0 },
  { name: "Plank (seconds)", sets: 2, reps: 30, weight: 0 },
  { name: "Supported single-leg balance (seconds)", sets: 2, reps: 20, weight: 0 }
];
const EXERCISE_SUGGESTIONS = [
  ...PLAN_EXERCISES.map((item) => item.name),
  "Back squat", "Bench press", "Deadlift", "Pull-up", "Barbell row", "Lunge", "Leg press", "Lat pulldown", "Bicep curl"
];
const HISTORICAL_INSPIRATION = [
  {
    text: "Roger Bannister ran the first sub-four-minute mile in 1954, finishing in 3:59.4.",
    source: "Olympic World Library",
    url: "https://library.olympics.com/digitalCollection/DigitalCollectionAttachmentDownloadHandler.ashx?documentId=1854853&parentDocumentId=1854851&skipCopyright=true&skipWatermark=true"
  },
  {
    text: "Bob Beamon jumped 8.90 metres at the 1968 Olympics, surpassing the previous world record by 55 centimetres.",
    source: "Olympic Studies Centre",
    url: "https://oscnewsletter.olympics.com/article/11/did-you-know_lang%3Den.html"
  },
  {
    text: "At age 14, Nadia Comaneci earned the first perfect 10 in Olympic gymnastics competition at Montreal in 1976.",
    source: "Olympic World Library",
    url: "https://library.olympics.com/digitalCollection/DigitalCollectionAttachmentDownloadHandler.ashx?documentId=158773&parentDocumentId=71295&skipCopyright=true&skipWatermark=true"
  },
  {
    text: "Jesse Owens won four gold medals at the 1936 Berlin Olympic Games.",
    source: "Olympic Values Education Programme",
    url: "https://gstatic.olympics.com/s3/mc2026/documents/Education%20Programme/OVEP/English%20Toolkit/OVEP-Activity-Sheets-2023%20-%20ENGLISH%20%281%29.pdf"
  }
];

const defaultState = { workouts: [], foods: [], weights: [], preferences: { theme: "light" } };
let state = loadState();
let exerciseSequence = 0;
let adaptedWorkout = null;
let syncTimer = null;

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved || !Array.isArray(saved.workouts)) return structuredClone(defaultState);
    return {
      workouts: saved.workouts,
      foods: Array.isArray(saved.foods) ? saved.foods : [],
      weights: Array.isArray(saved.weights) ? saved.weights : [],
      preferences: { ...defaultState.preferences, ...saved.preferences }
    };
  } catch {
    return structuredClone(defaultState);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  queueCloudSync();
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

function todaysFoods() {
  const today = localDateValue();
  return state.foods.filter((food) => food.date === today);
}

function foodTotals(foods = todaysFoods()) {
  return foods.reduce((total, food) => {
    for (const key of ["calories", "protein", "carbs", "fat"]) total[key] += Number(food[key]) || 0;
    return total;
  }, { calories: 0, protein: 0, carbs: 0, fat: 0 });
}

function sortedWeights() {
  return [...state.weights].sort((a, b) => a.date.localeCompare(b.date));
}

function recentJourneyContext() {
  return {
    profile: {
      age: 74,
      height: "6 feet 1 inch",
      startingWeight: STARTING_WEIGHT,
      goalWeight: GOAL_WEIGHT,
      dailyWalkingMiles: 4,
      pushupCapacity: 40
    },
    recentWeights: sortedWeights().slice(-14).map(({ date, weight }) => ({ date, weight })),
    recentWorkouts: [...state.workouts]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 12)
      .map(({ date, name, exercises }) => ({
        date,
        name,
        exercises: exercises.slice(0, 12).map(({ name: exercise, sets, reps, weight }) => ({ exercise, sets, reps, weight }))
      })),
    recentFoods: [...state.foods]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 30)
      .map(({ date, description, calories, protein, carbs, fat }) => ({ date, description, calories, protein, carbs, fat })),
    workoutsThisWeek: thisWeeksWorkouts().length,
    todayNutrition: foodTotals()
  };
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
  const card = document.createElement("article");
  card.className = "panel exercise-card";
  card.dataset.exerciseId = `exercise-${exerciseSequence}`;
  card.innerHTML = `
    <label>Exercise
      <input name="exercise-name" list="exercise-suggestions" placeholder="e.g. Bench press" maxlength="60" required value="${escapeHtml(values.name || "")}" />
    </label>
    <label>Sets<input name="sets" type="number" min="1" max="99" inputmode="numeric" required value="${values.sets || 3}" /></label>
    <label>Goal reps<input name="reps" type="number" min="1" max="999" inputmode="numeric" required value="${values.reps || 8}" /></label>
    <label>Weight (lb)<input name="weight" type="number" min="0" max="9999" step="0.5" inputmode="decimal" required value="${values.weight ?? 0}" /></label>
    <button class="delete-button remove-exercise" type="button" aria-label="Remove exercise">&times;</button>`;
  card.querySelector(".remove-exercise").addEventListener("click", () => {
    if (document.querySelectorAll(".exercise-card").length > 1) card.remove();
    else showToast("A workout needs at least one exercise.");
  });
  document.getElementById("exercise-list").append(card);
}

function resetWorkoutForm(exercises = [{}], name = "") {
  document.getElementById("workout-form").reset();
  document.getElementById("workout-date").value = localDateValue();
  document.getElementById("workout-name").value = name;
  document.getElementById("exercise-list").innerHTML = "";
  exercises.forEach(addExercise);
}

function startPlannedWorkout() {
  resetWorkoutForm(PLAN_EXERCISES, "Balanced strength plan");
  showView("log");
  showToast("Today’s targets are ready. Adjust actual reps or weight as you go.");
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
    return `<div class="empty-state"><div class="empty-state-icon">↗</div><h3>No workouts yet</h3><p>Start your planned session and your progress will show up here.</p><button class="button button-primary" id="empty-plan-workout">Start today’s plan</button></div>`;
  }
  const cards = workouts.map((workout) => {
    const date = parseLocalDate(workout.date);
    const stats = workoutStats(workout);
    return `<article class="workout-card">
      <div class="date-block"><span>${date.toLocaleDateString("en-US", { month: "short" })}</span><strong>${date.getDate()}</strong></div>
      <div><h3>${escapeHtml(workout.name)}</h3><p class="workout-meta">${workout.exercises.length} exercises · ${stats.sets} sets · ${formatNumber(stats.volume)} lb volume</p></div>
      ${includeDelete ? `<button class="delete-button" data-delete-workout="${workout.id}" aria-label="Delete ${escapeHtml(workout.name)}">&times;</button>` : ""}
    </article>`;
  }).join("");
  return `<div class="workout-list">${cards}</div>`;
}

function renderNutrition() {
  const foods = todaysFoods();
  const totals = foodTotals(foods);
  for (const macro of ["protein", "carbs", "fat"]) {
    document.getElementById(`${macro}-label`).textContent = `${formatNumber(totals[macro])} / ${NUTRITION_GOALS[macro]} g`;
    document.getElementById(`${macro}-bar`).style.width = `${Math.min(totals[macro] / NUTRITION_GOALS[macro] * 100, 100)}%`;
  }
  document.getElementById("today-calories").textContent = formatNumber(totals.calories);
  document.getElementById("food-total-calories").textContent = formatNumber(totals.calories);
  document.getElementById("food-total-protein").textContent = `${formatNumber(totals.protein)} g`;
  document.getElementById("food-total-carbs").textContent = `${formatNumber(totals.carbs)} g`;
  document.getElementById("food-total-fat").textContent = `${formatNumber(totals.fat)} g`;

  document.getElementById("food-entries").innerHTML = foods.length ? foods.slice().reverse().map((food) => `
    <article class="food-entry">
      <div><strong>${escapeHtml(food.description)}</strong><p>${formatNumber(food.protein)} g protein · ${formatNumber(food.carbs)} g carbs · ${formatNumber(food.fat)} g fat</p></div>
      <strong>${formatNumber(food.calories)} cal</strong>
      <button class="delete-button" data-delete-food="${food.id}" aria-label="Delete ${escapeHtml(food.description)}">&times;</button>
    </article>`).join("") : `<div class="empty-state"><div class="empty-state-icon">◇</div><h3>Nothing logged today</h3><p>Use the form above or tap Speak to dictate a food name.</p></div>`;
}

function renderWeightProgress() {
  const weights = sortedWeights();
  const latest = weights.at(-1);
  const first = weights[0];
  const latestValue = latest ? Number(latest.weight) : null;
  const change = latest && first ? latestValue - Number(first.weight) : null;
  const remaining = latest ? latestValue - GOAL_WEIGHT : null;

  document.getElementById("latest-weight").textContent = latest ? `${latestValue.toFixed(1)} lb` : "—";
  document.getElementById("weight-change").textContent = change === null ? "—" : `${change > 0 ? "+" : ""}${change.toFixed(1)} lb`;
  document.getElementById("weight-to-goal").textContent = remaining === null ? "—" : remaining <= 0 ? "Goal reached" : `${remaining.toFixed(1)} lb`;

  const summary = document.getElementById("weight-summary");
  if (!latest) {
    summary.textContent = "Add today’s weight to begin tracking your trend.";
  } else {
    const progress = Math.max(0, Math.min((STARTING_WEIGHT - latestValue) / (STARTING_WEIGHT - GOAL_WEIGHT) * 100, 100));
    summary.textContent = `${progress.toFixed(0)}% of your ten-pound goal complete. Latest entry: ${parseLocalDate(latest.date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}.`;
  }

  const recent = weights.slice(-14);
  const values = recent.map((entry) => Number(entry.weight));
  const minimum = values.length ? Math.min(...values, GOAL_WEIGHT) - 1 : GOAL_WEIGHT - 1;
  const maximum = values.length ? Math.max(...values, STARTING_WEIGHT) + 1 : STARTING_WEIGHT + 1;
  const range = Math.max(maximum - minimum, 1);
  document.getElementById("weight-chart").innerHTML = recent.length
    ? recent.map((entry) => {
      const value = Number(entry.weight);
      const height = 18 + ((value - minimum) / range) * 72;
      const date = parseLocalDate(entry.date);
      return `<div class="weight-bar-item" title="${date.toLocaleDateString()} — ${value.toFixed(1)} lb">
        <span class="weight-bar-value">${value.toFixed(1)}</span>
        <div class="weight-bar" style="height:${height}%"></div>
        <small>${date.toLocaleDateString("en-US", { month: "numeric", day: "numeric" })}</small>
      </div>`;
    }).join("")
    : `<div class="weight-chart-empty">Your last 14 weigh-ins will appear here.</div>`;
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
  document.getElementById("goal-progress").style.width = `${Math.min(weekly.length / WEEKLY_GOAL * 100, 100)}%`;
  document.querySelector(".progress-track").setAttribute("aria-valuenow", Math.min(weekly.length, WEEKLY_GOAL));

  const strengthCount = weekly.filter((workout) => workout.exercises.length >= 5).length;
  document.getElementById("strength-progress").textContent = `${strengthCount} / 2`;
  const messages = [
    "The next good choice matters more than the last imperfect one.",
    "Strength preserved is progress earned.",
    "Four miles builds the base. Consistency builds the result.",
    "You do not need a perfect day—just a useful one."
  ];
  document.getElementById("motivation-message").textContent = messages[(weekly.length + new Date().getDay()) % messages.length];
  const historical = HISTORICAL_INSPIRATION[Math.floor(Date.now() / 86_400_000) % HISTORICAL_INSPIRATION.length];
  document.getElementById("history-inspiration").textContent = historical.text;
  const historicalSource = document.getElementById("history-source");
  historicalSource.textContent = `Historical feat · ${historical.source}`;
  historicalSource.href = historical.url;

  const start = startOfWeek();
  const completedDates = new Set(weekly.map((workout) => workout.date));
  document.getElementById("week-dots").innerHTML = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start);
    date.setDate(date.getDate() + index);
    const done = completedDates.has(localDateValue(date));
    return `<div class="day-dot ${done ? "is-done" : ""}"><span>${done ? "✓" : date.getDate()}</span>${date.toLocaleDateString("en-US", { weekday: "narrow" })}</div>`;
  }).join("");

  const sorted = [...state.workouts].sort((a, b) => b.date.localeCompare(a.date));
  document.getElementById("recent-workouts").innerHTML = renderWorkoutList(sorted.slice(0, 3));
  renderNutrition();
  renderWeightProgress();
}

function renderHistory() {
  const sorted = [...state.workouts].sort((a, b) => b.date.localeCompare(a.date));
  document.getElementById("history-workouts").innerHTML = renderWorkoutList(sorted, true);
}

function renderAll() {
  renderDashboard();
  renderHistory();
  bindDynamicNavigation();
  document.querySelectorAll("#empty-plan-workout").forEach((button) => button.addEventListener("click", startPlannedWorkout));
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
  toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 3000);
}

function startVoiceInput(button) {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    showToast("Speech recognition is not available in this browser. Try Safari or Chrome with microphone permission.");
    return;
  }
  const target = document.getElementById(button.dataset.voiceTarget);
  const recognition = new SpeechRecognition();
  recognition.lang = "en-US";
  recognition.interimResults = false;
  button.classList.add("is-listening");
  button.textContent = "Listening…";
  recognition.onresult = (event) => {
    const words = event.results[0][0].transcript;
    target.value = target.value ? `${target.value} ${words}` : words;
    target.dispatchEvent(new Event("input", { bubbles: true }));
  };
  recognition.onerror = () => showToast("I could not hear that. Check microphone permission and try again.");
  recognition.onend = () => {
    button.classList.remove("is-listening");
    button.textContent = "● Speak";
  };
  recognition.start();
}

async function callAI(payload) {
  const response = await fetch(AI_PLAN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "AI request failed.");
  return data;
}

function connectedSyncKey() {
  return localStorage.getItem(SYNC_KEY_STORAGE) || "";
}

async function cloudRequest(path, options = {}) {
  const key = connectedSyncKey();
  if (!key) throw new Error("Connect this device with the project sync code first.");
  const response = await fetch(`${CLOUD_API_ROOT}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "X-JM-Sync-Key": key,
      ...(options.headers || {})
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Cloud request failed.");
  return data;
}

function setSyncStatus(message) {
  const element = document.getElementById("sync-status");
  if (element) element.textContent = message;
}

function queueCloudSync() {
  if (!connectedSyncKey()) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => syncToCloud().catch(() => {
    setSyncStatus("Saved locally. Cloud backup will retry after the next change.");
  }), 900);
}

async function syncToCloud() {
  setSyncStatus("Saving an encrypted-in-transit cloud copy…");
  const result = await cloudRequest("/api/data", {
    method: "POST",
    body: JSON.stringify({
      snapshot: {
        schemaVersion: 1,
        exportedAt: new Date().toISOString(),
        state
      }
    })
  });
  setSyncStatus(`Cloud copy updated ${new Date(result.updatedAt).toLocaleString()}. Nightly Drive backup is automatic.`);
  return result;
}

async function loadFeedback() {
  const list = document.getElementById("feedback-list");
  try {
    const data = await cloudRequest("/api/feedback");
    document.getElementById("backup-status").textContent = data.lastBackup
      ? `Last Google Drive backup: ${new Date(data.lastBackup).toLocaleString()}.`
      : "Cloud sync is active. The first Google Drive backup will be created during the next nightly run.";
    list.innerHTML = data.feedback.length
      ? data.feedback.map((item) => `
        <article class="feedback-entry">
          <div class="feedback-entry-header"><strong>${escapeHtml(item.category)}</strong><span class="status-pill">${escapeHtml(item.status.replaceAll("_", " "))}</span></div>
          <p>${escapeHtml(item.message)}</p>
          ${item.agent_response ? `<p><strong>Codex:</strong> ${escapeHtml(item.agent_response)}</p>` : ""}
          <small>${new Date(item.created_at).toLocaleString()} · ${escapeHtml(item.priority)} priority${item.commit_sha ? ` · ${escapeHtml(item.commit_sha.slice(0, 8))}` : ""}</small>
        </article>`).join("")
      : `<div class="empty-state"><p>No comments have been submitted yet.</p></div>`;
  } catch (error) {
    list.innerHTML = `<div class="empty-state"><p>${escapeHtml(error.message)}</p></div>`;
  }
}

async function restoreCloudCopy() {
  if (!connectedSyncKey()) {
    showToast("Enter and save the sync code first.");
    return;
  }
  if (!confirm("Replace this browser’s current logs with the latest cloud copy?")) return;
  try {
    const data = await cloudRequest("/api/data");
    if (!data.snapshot?.state) throw new Error("No cloud backup is available yet.");
    const restored = data.snapshot.state;
    state = {
      workouts: Array.isArray(restored.workouts) ? restored.workouts : [],
      foods: Array.isArray(restored.foods) ? restored.foods : [],
      weights: Array.isArray(restored.weights) ? restored.weights : [],
      preferences: { ...defaultState.preferences, ...restored.preferences }
    };
    saveState();
    renderAll();
    showToast("Cloud copy restored to this device.");
  } catch (error) {
    showToast(error.message);
  }
}

async function requestPlanAdaptation() {
  const request = document.getElementById("adapt-request").value.trim();
  if (!request) {
    showToast("Describe what changed today first.");
    return;
  }
  const status = document.getElementById("ai-status");
  const result = document.getElementById("ai-result");
  const useButton = document.getElementById("use-adapted-workout");
  status.textContent = "Creating a safe alternative…";
  useButton.hidden = true;
  try {
    const data = await callAI({
      action: "adapt_plan",
      request,
      context: recentJourneyContext()
    });
    adaptedWorkout = { name: data.workoutName, exercises: data.workout };
    result.innerHTML = `
      <h3>${escapeHtml(data.workoutName)}</h3>
      <p>${escapeHtml(data.summary)}</p>
      <ul>${data.workout.map((item) => `<li><strong>${escapeHtml(item.name)}</strong> — ${item.sets} × ${item.reps}${item.weight ? ` at ${item.weight} lb` : ""}</li>`).join("")}</ul>
      <p><strong>Food strategy:</strong> ${escapeHtml(data.nutrition)}</p>
      <p><strong>Safety:</strong> ${escapeHtml(data.safety)}</p>`;
    result.hidden = false;
    useButton.hidden = false;
    status.textContent = `Alternative ready via ${data.provider === "gemini" ? "Gemini" : "Cloudflare AI"}. Review before using.`;
  } catch (error) {
    status.textContent = error.message || "AI could not respond. Please try again shortly.";
  }
}

async function estimateFood() {
  const description = document.getElementById("food-description").value.trim();
  const note = document.getElementById("food-ai-note");
  if (!description) {
    showToast("Describe the food first.");
    return;
  }
  note.textContent = "Estimating calories and macros…";
  try {
    const data = await callAI({ action: "estimate_food", description, context: recentJourneyContext() });
    document.getElementById("food-calories").value = data.calories;
    document.getElementById("food-protein").value = data.protein;
    document.getElementById("food-carbs").value = data.carbs;
    document.getElementById("food-fat").value = data.fat;
    note.textContent = `${data.note} Confidence: ${data.confidence}. Review before saving.`;
  } catch (error) {
    note.textContent = error.message || "Could not estimate this food. Enter the label values manually.";
  }
}

async function requestMotivation() {
  const message = document.getElementById("motivation-message");
  const original = message.textContent;
  message.textContent = "Finding the right words for today…";
  try {
    const data = await callAI({
      action: "motivate",
      context: recentJourneyContext()
    });
    message.textContent = data.message || original;
  } catch {
    message.textContent = original;
    showToast("A new message is unavailable right now.");
  }
}

function initialize() {
  const today = new Date();
  document.getElementById("today-label").textContent = today.toLocaleDateString("en-US", {
    weekday: "long", month: "long", day: "numeric"
  });
  document.getElementById("weight-date").value = localDateValue();
  const todaysWeight = state.weights.find((entry) => entry.date === localDateValue());
  if (todaysWeight) document.getElementById("weight-value").value = todaysWeight.weight;
  const datalist = document.createElement("datalist");
  datalist.id = "exercise-suggestions";
  datalist.innerHTML = EXERCISE_SUGGESTIONS.map((name) => `<option value="${escapeHtml(name)}"></option>`).join("");
  document.body.append(datalist);
  applyTheme(state.preferences.theme);
  resetWorkoutForm();
  renderAll();
  if (connectedSyncKey()) {
    document.getElementById("sync-key").value = connectedSyncKey();
    setSyncStatus("Connected. Checking cloud status…");
    queueCloudSync();
    loadFeedback();
  }

  document.getElementById("theme-toggle").addEventListener("click", toggleTheme);
  document.getElementById("mobile-theme-toggle").addEventListener("click", toggleTheme);
  document.getElementById("add-exercise").addEventListener("click", () => addExercise());
  document.getElementById("start-plan-workout").addEventListener("click", startPlannedWorkout);
  document.getElementById("dashboard-plan-workout").addEventListener("click", startPlannedWorkout);
  document.getElementById("adapt-plan").addEventListener("click", requestPlanAdaptation);
  document.getElementById("estimate-food").addEventListener("click", estimateFood);
  document.getElementById("new-motivation").addEventListener("click", requestMotivation);
  document.getElementById("connection-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const key = document.getElementById("sync-key").value.trim();
    localStorage.setItem(SYNC_KEY_STORAGE, key);
    try {
      await syncToCloud();
      await loadFeedback();
      showToast("This device is connected and backed up.");
    } catch (error) {
      localStorage.removeItem(SYNC_KEY_STORAGE);
      setSyncStatus(error.message);
    }
  });
  document.getElementById("restore-backup").addEventListener("click", restoreCloudCopy);
  document.getElementById("refresh-feedback").addEventListener("click", loadFeedback);
  document.getElementById("feedback-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const status = document.getElementById("feedback-submit-status");
    status.textContent = "Sending…";
    try {
      await cloudRequest("/api/feedback", {
        method: "POST",
        body: JSON.stringify({
          category: document.getElementById("feedback-category").value,
          priority: document.getElementById("feedback-priority").value,
          message: document.getElementById("feedback-message").value.trim(),
          permission: document.getElementById("feedback-permission").value
        })
      });
      event.target.reset();
      status.textContent = "Submitted. It will normally be reviewed overnight.";
      await loadFeedback();
    } catch (error) {
      status.textContent = error.message;
    }
  });
  document.getElementById("use-adapted-workout").addEventListener("click", () => {
    if (!adaptedWorkout) return;
    resetWorkoutForm(adaptedWorkout.exercises, adaptedWorkout.name);
    showView("log");
    showToast("Adapted workout loaded. Adjust actual results as you go.");
  });
  document.querySelectorAll("[data-voice-target]").forEach((button) => button.addEventListener("click", () => startVoiceInput(button)));

  document.getElementById("workout-form").addEventListener("submit", (event) => {
    event.preventDefault();
    state.workouts.push({
      id: makeId(),
      date: document.getElementById("workout-date").value,
      name: document.getElementById("workout-name").value.trim(),
      notes: document.getElementById("workout-notes").value.trim(),
      exercises: collectExercises()
    });
    saveState();
    resetWorkoutForm();
    renderAll();
    showView("dashboard");
    showToast("Workout saved. Nice work.");
  });

  document.getElementById("food-form").addEventListener("submit", (event) => {
    event.preventDefault();
    state.foods.push({
      id: makeId(),
      date: localDateValue(),
      description: document.getElementById("food-description").value.trim(),
      calories: Number(document.getElementById("food-calories").value),
      protein: Number(document.getElementById("food-protein").value),
      carbs: Number(document.getElementById("food-carbs").value),
      fat: Number(document.getElementById("food-fat").value)
    });
    saveState();
    event.target.reset();
    ["food-protein", "food-carbs", "food-fat"].forEach((id) => document.getElementById(id).value = 0);
    renderAll();
    showToast("Food added to today’s totals.");
  });

  document.getElementById("weight-date").addEventListener("change", (event) => {
    const existing = state.weights.find((entry) => entry.date === event.target.value);
    document.getElementById("weight-value").value = existing ? existing.weight : "";
  });

  document.getElementById("weight-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const date = document.getElementById("weight-date").value;
    const weight = Number(document.getElementById("weight-value").value);
    const existing = state.weights.find((entry) => entry.date === date);
    if (existing) existing.weight = weight;
    else state.weights.push({ id: makeId(), date, weight });
    saveState();
    renderAll();
    showToast(existing ? "Weight entry updated." : "Weight saved.");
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

  document.getElementById("food-entries").addEventListener("click", (event) => {
    const button = event.target.closest("[data-delete-food]");
    if (!button) return;
    state.foods = state.foods.filter((item) => item.id !== button.dataset.deleteFood);
    saveState();
    renderAll();
    showToast("Food entry deleted.");
  });
}

initialize();
