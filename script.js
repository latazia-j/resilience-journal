// Resilience Journal app
// Stores entries in localStorage under "resilience-journal-entries"

const form = document.getElementById("entry-form");
const dateInput = document.getElementById("date-input");
const moodInput = document.getElementById("mood-input");
const noteInput = document.getElementById("note-input");
const formMessage = document.getElementById("form-message");

const entriesList = document.getElementById("entries-list");
const entriesHint = document.getElementById("entries-hint");
const statCount = document.getElementById("stat-count");
const statAverage = document.getElementById("stat-average");
const statStreak = document.getElementById("stat-streak");
const statCurrentStreak = document.getElementById("stat-current-streak");
const streakBadge = document.getElementById("streak-badge");

const newPromptBtn = document.getElementById("new-prompt-btn");
const promptText = document.getElementById("prompt-text");
const clearAllBtn = document.getElementById("clear-all-btn");

const filterMoodSelect = document.getElementById("filter-mood");
const searchInput = document.getElementById("search-input");
const exportPdfBtn = document.getElementById("export-pdf-btn");

const STORAGE_KEY = "resilience-journal-entries";

// Use today as default date
const today = new Date();
dateInput.value = today.toISOString().slice(0, 10);

// Example prompts
const PROMPTS = [
  "What is one thing you handled better than you would have a year ago?",
  "What challenge did you face today, and how did you get through it?",
  "Who or what helped you feel a bit stronger today?",
  "What would you like to thank your past self for?",
  "What did you learn about yourself today?",
  "Name one boundary you protected today, even if it was small.",
  "What is one kind thing you said or thought about yourself?",
];

let entries = loadEntries();
let currentMoodFilter = "all";
let currentSearchTerm = "";

// Initial render
renderEntries();
updateStats();

// --- Event listeners ---

form.addEventListener("submit", (e) => {
  e.preventDefault();

  const date = dateInput.value;
  const mood = parseInt(moodInput.value, 10);
  const note = noteInput.value.trim();

  if (!date || !mood || !note) {
    showFormMessage("Please fill in all fields.", true);
    return;
  }

  if (mood < 1 || mood > 5) {
    showFormMessage("Mood must be between 1 and 5.", true);
    return;
  }

  const newEntry = {
    id: Date.now(),
    date,
    mood,
    note,
  };

  entries.unshift(newEntry); // newest first
  saveEntries();
  renderEntries();
  updateStats();

  form.reset();
  dateInput.value = today.toISOString().slice(0, 10);
  showFormMessage("Entry saved.", false);
});

newPromptBtn.addEventListener("click", () => {
  const randomIndex = Math.floor(Math.random() * PROMPTS.length);
  promptText.textContent = PROMPTS[randomIndex];
});

clearAllBtn.addEventListener("click", () => {
  if (!entries.length) return;

  const confirmClear = window.confirm(
    "Clear all entries? This cannot be undone."
  );
  if (!confirmClear) return;

  entries = [];
  saveEntries();
  renderEntries();
  updateStats();
});

filterMoodSelect.addEventListener("change", () => {
  currentMoodFilter = filterMoodSelect.value;
  renderEntries();
});

searchInput.addEventListener("input", () => {
  currentSearchTerm = searchInput.value.toLowerCase();
  renderEntries();
});
exportPdfBtn.addEventListener("click", () => {
  window.print();
});

// --- Functions ---

function loadEntries() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.error("Failed to load entries", e);
    return [];
  }
}

function saveEntries() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

function getFilteredEntries() {
  let filtered = [...entries];

  if (currentMoodFilter !== "all") {
    const moodNumber = parseInt(currentMoodFilter, 10);
    filtered = filtered.filter((entry) => entry.mood === moodNumber);
  }

  if (currentSearchTerm.trim() !== "") {
    filtered = filtered.filter((entry) =>
      entry.note.toLowerCase().includes(currentSearchTerm)
    );
  }

  return filtered;
}

function renderEntries() {
  entriesList.innerHTML = "";

  if (!entries.length) {
    entriesHint.style.display = "block";
    entriesHint.textContent =
      "No entries yet. Start by adding how you feel today.";
    return;
  }

  const listToRender = getFilteredEntries();

  if (!listToRender.length) {
    entriesHint.style.display = "block";
    entriesHint.textContent = "No entries match your filters yet.";
    return;
  }

  entriesHint.style.display = "none";

  listToRender.forEach((entry) => {
    const li = document.createElement("li");
    li.className = "entry-item";

    const left = document.createElement("div");
    const right = document.createElement("div");
    right.className = "entry-actions";

    const meta = document.createElement("div");
    meta.className = "entry-meta";
    meta.textContent = formatDate(entry.date);

    const mood = document.createElement("div");
    mood.className = "entry-mood";
    mood.textContent = `Mood: ${entry.mood}/5`;

    const note = document.createElement("div");
    note.className = "entry-note";
    note.textContent = entry.note;

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "delete-btn";
    deleteBtn.type = "button";
    deleteBtn.textContent = "Delete";
    deleteBtn.addEventListener("click", () => deleteEntry(entry.id));

    left.appendChild(meta);
    left.appendChild(mood);
    left.appendChild(note);

    right.appendChild(deleteBtn);

    li.appendChild(left);
    li.appendChild(right);

    entriesList.appendChild(li);
  });
}

function deleteEntry(id) {
  entries = entries.filter((e) => e.id !== id);
  saveEntries();
  renderEntries();
  updateStats();
}

function updateStats() {
  const count = entries.length;
  statCount.textContent = count;

  if (!count) {
    statAverage.textContent = "–";
    statStreak.textContent = "0";
    statCurrentStreak.textContent = "0";
    updateStreakBadge(0);
    renderMoodGraph([]);
    return;
  }

  const sum = entries.reduce((total, entry) => total + entry.mood, 0);
  const avg = sum / count;
  statAverage.textContent = avg.toFixed(1);

  const longestStreak = calculateStreak(entries);
  const currentStreak = calculateCurrentStreak(entries);

  statStreak.textContent = String(longestStreak);
  statCurrentStreak.textContent = String(currentStreak);

  updateStreakBadge(currentStreak);
  renderMoodGraph(entries);
}

function calculateStreak(entriesList) {
  if (!entriesList.length) return 0;

  // Unique dates sorted ascending (YYYY-MM-DD)
  const uniqueDates = Array.from(
    new Set(entriesList.map((e) => e.date))
  ).sort();

  if (!uniqueDates.length) return 0;

  let currentStreak = 1;
  let maxStreak = 1;

  for (let i = 1; i < uniqueDates.length; i++) {
    const prev = uniqueDates[i - 1];
    const curr = uniqueDates[i];

    const diffDays = daysBetween(prev, curr);

    if (diffDays === 1) {
      currentStreak += 1;
      if (currentStreak > maxStreak) maxStreak = currentStreak;
    } else if (diffDays > 1) {
      currentStreak = 1;
    }
  }

  return maxStreak;
}

function daysBetween(dateStr1, dateStr2) {
  const d1 = new Date(dateStr1);
  const d2 = new Date(dateStr2);
  const msPerDay = 1000 * 60 * 60 * 24;
  return Math.round((d2 - d1) / msPerDay);
}
function calculateCurrentStreak(entriesList) {
  if (!entriesList.length) return 0;

  const datesSet = new Set(entriesList.map((e) => e.date));
  let streak = 0;

  const cursor = new Date();
  while (true) {
    const iso = cursor.toISOString().slice(0, 10);
    if (datesSet.has(iso)) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }

  return streak;
}

function updateStreakBadge(currentStreak) {
  if (!streakBadge) return;

  streakBadge.classList.remove("strong");

  if (currentStreak <= 0) {
    streakBadge.textContent =
      "No streak yet – starting with one small entry is still progress.";
  } else if (currentStreak === 1) {
    streakBadge.textContent =
      "✨ 1-day streak – you showed up today. That counts.";
    streakBadge.classList.add("strong");
  } else {
    streakBadge.textContent = `🔥 ${currentStreak}-day streak – you’ve journaled ${currentStreak} days in a row.`;
    streakBadge.classList.add("strong");
  }
}

function renderMoodGraph(entriesList) {
  const container = document.getElementById("mood-graph-bars");
  if (!container) return;

  container.innerHTML = "";

  if (!entriesList.length) {
    const msg = document.createElement("div");
    msg.className = "mood-bar-label";
    msg.textContent = "No mood data yet.";
    container.appendChild(msg);
    return;
  }

  // Group moods by date
  const byDate = {};
  entriesList.forEach((entry) => {
    if (!byDate[entry.date]) byDate[entry.date] = [];
    byDate[entry.date].push(entry.mood);
  });

  const dates = Object.keys(byDate).sort(); // oldest → newest
  const lastSevenDates = dates.slice(-7);

  lastSevenDates.forEach((dateStr) => {
    const moods = byDate[dateStr];
    const avg =
      moods.reduce((total, m) => total + m, 0) / (moods.length || 1);

    const barWrapper = document.createElement("div");
    barWrapper.style.flex = "1";

    const valueLabel = document.createElement("div");
    valueLabel.className = "mood-bar-value";
    valueLabel.textContent = avg.toFixed(1);

    const bar = document.createElement("div");
    bar.className = "mood-bar";
    bar.style.height = `${(avg / 5) * 100}%`;

    const inner = document.createElement("div");
    inner.className = "mood-bar-inner";
    bar.appendChild(inner);

    const label = document.createElement("div");
    label.className = "mood-bar-label";
    label.textContent = formatShortDate(dateStr);

    barWrapper.appendChild(valueLabel);
    barWrapper.appendChild(bar);
    barWrapper.appendChild(label);

    container.appendChild(barWrapper);
  });
}

function formatShortDate(dateStr) {
  try {
    const [year, month, day] = dateStr.split("-");
    return `${day}/${month}`;
  } catch {
    return dateStr;
  }
}

function formatDate(dateStr) {
  try {
    const [year, month, day] = dateStr.split("-");
    return `${day}/${month}/${year}`;
  } catch {
    return dateStr;
  }
}

function showFormMessage(msg, isError) {
  formMessage.textContent = msg;
  formMessage.style.color = isError ? "#f97373" : "#f9a8d4";
  setTimeout(() => {
    formMessage.textContent = "";
  }, 3000);
}
