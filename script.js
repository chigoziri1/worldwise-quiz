// let cities = ["Abuja", "Cairo", "Paris", "Berlin", "Buenos Aires"];
// const random = cities[Math.floor(Math.random() * cities.length)]

// questions array is loaded from questions.js

const displayEl = document.querySelector(".question");
const inputEl = document.querySelector("input");
const answerEl = document.querySelector("p");
const btn = document.querySelector("#enter-btn");
const exitBtn = document.querySelector("#exit-btn");
const span = document.querySelector(".error");
const optionEl = document.querySelector(".options");
const scoreEl = document.querySelector("#score");
const globalRankEl = document.querySelector("#global-rank");
const rankTierEl = document.querySelector("#rank-tier");
const rankNoteEl = document.querySelector("#rank-note");
const correctEl = document.querySelector("#correct-count");
const wrongEl = document.querySelector("#wrong-count");
const timerEl = document.querySelector("#timer");
const timerWrapEl = document.querySelector(".timer");
const progressEl = document.querySelector("#progress");
const quizModeEl = document.querySelector("#quiz-mode");
const exitModalEl = document.querySelector("#exit-modal");
const cancelExitBtn = document.querySelector("#cancel-exit-btn");
const confirmExitBtn = document.querySelector("#confirm-exit-btn");
const summaryModalEl = document.querySelector("#summary-modal");
const summaryDescEl = document.querySelector("#summary-modal-desc");
const summaryScoreEl = document.querySelector("#summary-score");
const summaryRankEl = document.querySelector("#summary-rank");
const summaryTierEl = document.querySelector("#summary-tier");
const summaryNoteEl = document.querySelector("#summary-note");
const summaryHomeBtn = document.querySelector("#summary-home-btn");

const rawMode = new URLSearchParams(window.location.search).get("mode");
const quizMode =
  rawMode === "region" || rawMode === "flags" || rawMode === "animals"
    ? rawMode
    : "capitals";

const QUIZ_CONFIG = {
  capitals: {
    label: "Capitals Quiz",
    title: "World Capitals Quiz",
    seenKey: "randomQSeen",
    pool: questions,
  },
  region: {
    label: "Region Quiz",
    title: "Region Quiz — World Capitals Quiz",
    seenKey: "randomQRegionSeen",
    pool: questions,
  },
  flags: {
    label: "Flags Quiz",
    title: "Flags Quiz — World Capitals Quiz",
    seenKey: "randomQFlagsSeen",
    pool: questions,
  },
  animals: {
    label: "Animals Quiz",
    title: "Rare Animals Quiz — World Capitals Quiz",
    seenKey: "randomQAnimalsSeen",
    pool: animals,
  },
};

const currentQuiz = QUIZ_CONFIG[quizMode];
const SEEN_KEY = currentQuiz.seenKey;
const QUESTION_TIME = 10;
const ROUND_LENGTH = 7;
const ANSWER_POINTS = 5;
const EXIT_PENALTY = 10;

function getCountryName(item) {
  const prefix = "Capital of ";
  return item.question.startsWith(prefix)
    ? item.question.slice(prefix.length)
    : item.question;
}

const allCapitals = [
  ...new Set(questions.map((item) => item.answer).filter(Boolean)),
];
const allRegions = [
  ...new Set(questions.map((item) => item.region).filter(Boolean)),
];
const allCountries = [
  ...new Set(questions.map(getCountryName).filter(Boolean)),
];
const allAnimals = [
  ...new Set(animals.map((item) => item.answer).filter(Boolean)),
];

function getCorrectAnswer(item) {
  if (quizMode === "region") return item.region;
  if (quizMode === "flags") return getCountryName(item);
  return item.answer;
}

function getOptionPool() {
  if (quizMode === "region") return allRegions;
  if (quizMode === "flags") return allCountries;
  if (quizMode === "animals") return allAnimals;
  return allCapitals;
}

document.title = currentQuiz.title;
if (quizModeEl) quizModeEl.textContent = currentQuiz.label;

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function loadSeen() {
  try {
    const saved = JSON.parse(localStorage.getItem(SEEN_KEY));
    if (Array.isArray(saved)) return new Set(saved);
  } catch {
    // Ignore malformed history and start fresh.
  }
  return new Set();
}

function saveSeen(seenSet) {
  localStorage.setItem(SEEN_KEY, JSON.stringify([...seenSet]));
}

function pickUnseenBalanced(pool, count, seen) {
  const byRegion = new Map();

  for (const item of pool) {
    const region = item.region || "Other";
    if (!byRegion.has(region)) byRegion.set(region, []);
    byRegion.get(region).push(item);
  }

  const picked = [];
  const chosenQuestions = new Set();

  // Pick 1 unseen question from each distinct region first.
  for (const regionItems of shuffle([...byRegion.values()])) {
    if (picked.length >= count) break;
    let candidates = regionItems.filter((item) => !seen.has(item.question));
    if (candidates.length === 0) {
      // Region exhausted: clear only this region's history and reshuffle it.
      regionItems.forEach((item) => seen.delete(item.question));
      candidates = regionItems;
    }
    const pick = shuffle(candidates)[0];
    picked.push(pick);
    chosenQuestions.add(pick.question);
    seen.add(pick.question);
  }

  // Fallback if fewer regions exist than requested count.
  if (picked.length < count) {
    const remaining = shuffle(
      pool.filter((item) => !chosenQuestions.has(item.question)),
    );
    for (const item of remaining) {
      if (picked.length >= count) break;
      picked.push(item);
      seen.add(item.question);
    }
  }

  return picked;
}

function pickRoundQuestions(pool, count) {
  const seen = loadSeen();

  if (quizMode === "animals") {
    const easyPool = pool.filter((item) => item.rarity === "easy");
    const rarePool = pool.filter((item) => item.rarity === "rare");
    const easyCount = Math.min(
      easyPool.length,
      Math.random() < 0.5 ? 3 : 4,
    );
    const rareCount = count - easyCount;
    const picked = [
      ...pickUnseenBalanced(easyPool, easyCount, seen),
      ...pickUnseenBalanced(rarePool, rareCount, seen),
    ];
    saveSeen(seen);
    return shuffle(picked);
  }

  const picked = pickUnseenBalanced(pool, count, seen);
  saveSeen(seen);
  return shuffle(picked);
}

function saveResults() {
  saveQuizResults({ score: totalScore, correctCount, wrongCount });
}

const roundQuestions = pickRoundQuestions(currentQuiz.pool, ROUND_LENGTH);
let currentIndex = 0;
let randomQ;
let streak = 0;
let score = 0;
let { score: totalScore, correctCount, wrongCount } = loadQuizResults();
let isLocked = false;
let timeLeft = QUESTION_TIME;
let timerId = null;
let nextQuestionTimeoutId = null;
let pausedNextStep = false;
let lastFocusedEl = null;

function stopTimer() {
  if (timerId !== null) {
    clearInterval(timerId);
    timerId = null;
  }
}

function updateTimerUI() {
  timerEl.textContent = timeLeft;
  timerWrapEl.classList.toggle("low", timeLeft <= 3);
}

function resumeTimer() {
  stopTimer();
  updateTimerUI();
  if (timeLeft <= 0) return;
  timerId = setInterval(() => {
    timeLeft -= 1;
    updateTimerUI();
    if (timeLeft <= 0) {
      handleTimeout();
    }
  }, 1000);
}

function startTimer() {
  timeLeft = QUESTION_TIME;
  resumeTimer();
}

function lockAndGetButtons() {
  isLocked = true;
  btn.disabled = true;
  stopTimer();
  const optionButtons = Array.from(optionEl.querySelectorAll("button"));
  optionButtons.forEach((button) => {
    button.disabled = true;
  });
  const correctAnswer = getCorrectAnswer(randomQ);
  const rightBtn = optionButtons.find(
    (button) =>
      button.textContent.toLowerCase() === correctAnswer.toLowerCase(),
  );
  return { optionButtons, rightBtn };
}

function formatSignedScore(value) {
  if (value > 0) return `+${value}`;
  return String(value);
}

function showRoundSummary() {
  stopTimer();
  isLocked = true;
  if (exitBtn) exitBtn.disabled = true;

  if (summaryDescEl) {
    summaryDescEl.textContent = `You finished all ${roundQuestions.length} questions.`;
  }
  if (summaryScoreEl) {
    summaryScoreEl.textContent = formatSignedScore(score);
    summaryScoreEl.classList.toggle("positive", score > 0);
    summaryScoreEl.classList.toggle("negative", score < 0);
  }
  renderRankDisplay(summaryRankEl, summaryTierEl, totalScore, summaryNoteEl);

  if (summaryModalEl) {
    summaryModalEl.hidden = false;
    if (summaryHomeBtn) summaryHomeBtn.focus();
  } else {
    window.location.href = "index.html";
  }
}

function scheduleNextStep() {
  nextQuestionTimeoutId = setTimeout(() => {
    inputEl.value = "";
    currentIndex += 1;
    if (currentIndex >= roundQuestions.length) {
      showRoundSummary();
      return;
    }
    randomGenerator();
  }, 1500);
}

function applyScoreDelta(delta) {
  score += delta;
  totalScore += delta;
  if (delta > 0) {
    correctCount += 1;
  } else if (delta < 0) {
    wrongCount += 1;
  }
  saveResults();
  updateResultPanel();
}

function handleTimeout() {
  streak = 0;
  if (isLocked) return;

  const { rightBtn } = lockAndGetButtons();
  applyScoreDelta(-ANSWER_POINTS);
  if (rightBtn) rightBtn.classList.add("correct");

  scheduleNextStep();
}

function updateResultPanel() {
  scoreEl.textContent = score;
  // correctEl.textContent = correctCount;
  // wrongEl.textContent = wrongCount;
  scoreEl.classList.toggle("positive", score > 0);
  scoreEl.classList.toggle("negative", score < 0);
  renderRankDisplay(globalRankEl, rankTierEl, totalScore, rankNoteEl);
}

const animalImageCache = new Map();

function fetchAnimalImage(wikiTitle) {
  if (animalImageCache.has(wikiTitle)) {
    return animalImageCache.get(wikiTitle);
  }

  const promise = fetch(
    `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(wikiTitle)}`,
  )
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    })
    .then((data) => {
      const src =
        (data.thumbnail && data.thumbnail.source) ||
        (data.originalimage && data.originalimage.source);
      if (!src) throw new Error("No animal image available");
      return src;
    });

  animalImageCache.set(wikiTitle, promise);
  return promise;
}

if (quizMode === "animals") {
  roundQuestions.forEach((item) => {
    fetchAnimalImage(item.wiki).catch(() => {});
  });
}

function renderAnimalVisual(item, questionIndex) {
  const animalFrame = document.createElement("div");
  animalFrame.className = "animal-frame";

  const statusEl = document.createElement("span");
  statusEl.className = "animal-status";
  statusEl.textContent = "Loading photo...";
  animalFrame.appendChild(statusEl);

  const startIfCurrent = () => {
    if (
      currentIndex !== questionIndex ||
      isLocked ||
      (exitModalEl && !exitModalEl.hidden)
    ) {
      return;
    }
    startTimer();
  };

  fetchAnimalImage(item.wiki)
    .then((src) => {
      if (currentIndex !== questionIndex) return;
      const img = document.createElement("img");
      img.className = "animal-img";
      img.alt = "Rare animal";
      img.addEventListener("load", () => {
        if (currentIndex !== questionIndex) return;
        animalFrame.replaceChildren(img);
        startIfCurrent();
      });
      img.addEventListener("error", () => {
        if (currentIndex !== questionIndex) return;
        statusEl.textContent = "Photo unavailable";
        startIfCurrent();
      });
      img.src = src;
    })
    .catch(() => {
      if (currentIndex !== questionIndex) return;
      statusEl.textContent = "Photo unavailable offline";
      startIfCurrent();
    });

  return animalFrame;
}

function renderFlagVisual(item) {
  const flagFrame = document.createElement("div");
  flagFrame.className = "flag-frame";

  const flagImg = document.createElement("img");
  flagImg.className = "flag-img";
  flagImg.src = `https://flagcdn.com/w320/${item.code}.png`;
  flagImg.srcset = `https://flagcdn.com/w640/${item.code}.png 2x`;
  flagImg.alt = "Country flag";
  flagImg.loading = "eager";

  flagImg.addEventListener("error", () => {
    flagFrame.textContent = `Flag code: ${item.code.toUpperCase()}`;
    flagFrame.classList.add("flag-fallback");
  });

  flagFrame.appendChild(flagImg);
  return flagFrame;
}

function renderQuestionPrompt(item, questionIndex) {
  displayEl.textContent = "";

  const highlightEl = document.createElement("em");
  highlightEl.className = "question-highlight";

  if (quizMode === "animals") {
    const promptLine = document.createElement("div");
    highlightEl.textContent = "animal";
    promptLine.append("Which ", highlightEl, " is this?");
    displayEl.append(promptLine, renderAnimalVisual(item, questionIndex));
    return;
  }

  if (quizMode === "flags") {
    const promptLine = document.createElement("div");
    highlightEl.textContent = "flag";
    promptLine.append("Which country does this ", highlightEl, " belong to?");
    displayEl.append(promptLine, renderFlagVisual(item));
    return;
  }

  if (quizMode === "region") {
    highlightEl.textContent = item.answer;
    displayEl.append("What region is ", highlightEl, " in?");
    return;
  }

  highlightEl.textContent = getCountryName(item);
  displayEl.append("What is the Capital of ", highlightEl, "?");
}

function getMacroRegion(region) {
  if (!region) return "Other";
  if (region.includes("Africa")) return "Africa";
  if (region.includes("Europe")) return "Europe";
  if (region.includes("Asia") || region === "Middle East") return "Asia";
  if (region.includes("America") || region === "Caribbean") return "Americas";
  return region;
}

function getColorSimilarity(colorsA = [], colorsB = []) {
  const setA = new Set(colorsA);
  const setB = new Set(colorsB);
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersection = 0;
  for (const color of setA) {
    if (setB.has(color)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  const jaccard = intersection / union;
  const exactMatchBonus =
    intersection === setA.size && setA.size === setB.size ? 0.3 : 0;
  return jaccard + exactMatchBonus;
}

function getEditDistance(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j += 1) dp[0][j] = j;

  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost,
      );
    }
  }
  return dp[a.length][b.length];
}

function getNameSimilarity(nameA, nameB) {
  const a = nameA.toLowerCase();
  const b = nameB.toLowerCase();
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 0;

  const editSim = 1 - getEditDistance(a, b) / maxLen;

  let prefixLen = 0;
  while (
    prefixLen < Math.min(a.length, b.length) &&
    a[prefixLen] === b[prefixLen]
  ) {
    prefixLen += 1;
  }
  const prefixSim = Math.min(prefixLen, 5) / 5;

  const stopWords = new Set(["and", "the"]);
  const wordsA = new Set(
    a.split(/[\s-]+/).filter((w) => w.length > 2 && !stopWords.has(w)),
  );
  const wordsB = new Set(
    b.split(/[\s-]+/).filter((w) => w.length > 2 && !stopWords.has(w)),
  );
  let sharedWords = 0;
  for (const word of wordsA) {
    if (wordsB.has(word)) sharedWords += 1;
  }
  const wordBonus = sharedWords > 0 ? 0.5 : 0;

  return Math.min(1, editSim * 0.55 + prefixSim * 0.35 + wordBonus);
}

function scoreFlagDistractor(target, candidate) {
  const colorScore = getColorSimilarity(target.colors, candidate.colors) * 5;

  let regionScore = 0;
  if (candidate.region === target.region) {
    regionScore = 3;
  } else if (
    getMacroRegion(candidate.region) === getMacroRegion(target.region)
  ) {
    regionScore = 1.5;
  }

  const nameScore =
    getNameSimilarity(getCountryName(target), getCountryName(candidate)) * 6;

  return colorScore + regionScore + nameScore;
}

function pickFlagDistractors(target, count = 3) {
  const targetCountry = getCountryName(target);
  const ranked = questions
    .filter((item) => getCountryName(item) !== targetCountry)
    .map((candidate) => ({
      country: getCountryName(candidate),
      score: scoreFlagDistractor(target, candidate) + Math.random() * 1.1,
    }))
    .sort((a, b) => b.score - a.score);

  return ranked.slice(0, count).map((entry) => entry.country);
}

function pickAnimalDistractors(target, count = 3) {
  const others = animals.filter((item) => item.answer !== target.answer);
  const sameGroupSameRarity = shuffle(
    others.filter(
      (item) =>
        item.region === target.region && item.rarity === target.rarity,
    ),
  );
  const sameGroupOtherRarity = shuffle(
    others.filter(
      (item) =>
        item.region === target.region && item.rarity !== target.rarity,
    ),
  );
  const fallback = shuffle(
    others.filter((item) => item.region !== target.region),
  );
  return [...sameGroupSameRarity, ...sameGroupOtherRarity, ...fallback]
    .slice(0, count)
    .map((item) => item.answer);
}

function randomGenerator() {
  randomQ = roundQuestions[currentIndex];
  if (progressEl) {
    progressEl.textContent = `Question ${currentIndex + 1} / ${roundQuestions.length}`;
  }
  stopTimer();
  timeLeft = QUESTION_TIME;
  updateTimerUI();
  renderQuestionPrompt(randomQ, currentIndex);

  const correctAnswer = getCorrectAnswer(randomQ);
  let distractors;
  if (quizMode === "flags") {
    distractors = pickFlagDistractors(randomQ, 3);
  } else if (quizMode === "animals") {
    distractors = pickAnimalDistractors(randomQ, 3);
  } else {
    distractors = shuffle(
      getOptionPool().filter((option) => option !== correctAnswer),
    ).slice(0, 3);
  }
  const options = shuffle([correctAnswer, ...distractors]);

  const element = document.createElement("div");
  element.classList.add("grid");

  options.forEach((option) => {
    const optionBtn = document.createElement("button");
    optionBtn.type = "button";
    optionBtn.textContent = option;
    optionBtn.addEventListener("click", () => {
      inputEl.value = option;
      checkAnswer();
    });
    element.appendChild(optionBtn);
  });

  optionEl.innerHTML = "";
  optionEl.appendChild(element);
  isLocked = false;
  btn.disabled = false;
  if (quizMode !== "animals") {
    startTimer();
  }
}

function showFloatingMessage(message) {
  const toastEl = document.createElement("div");
  toastEl.className = "floating-toast";
  toastEl.setAttribute("role", "status");
  toastEl.setAttribute("aria-live", "polite");
  toastEl.textContent = message;
  document.body.appendChild(toastEl);

  const removeToast = () => toastEl.remove();
  toastEl.addEventListener("animationend", removeToast, { once: true });
  setTimeout(removeToast, 2600);
}

function checkAnswer() {
  if (isLocked) return;

  const userAnswer = inputEl.value.trim();

  if (!userAnswer) {
    span.textContent = "Input box cannot be empty!";
    setTimeout(() => {
      span.innerText = "";
    }, 7000);
    console.log("no!!");
    return;
  }

  const { optionButtons, rightBtn } = lockAndGetButtons();
  const chosenBtn = optionButtons.find(
    (button) => button.textContent.toLowerCase() === userAnswer.toLowerCase(),
  );
  const correctAnswer = getCorrectAnswer(randomQ);

  if (userAnswer.toLowerCase() === correctAnswer.toLowerCase()) {
    streak += 1;
    applyScoreDelta(ANSWER_POINTS);
    answerEl.textContent = userAnswer;
    if (rightBtn) rightBtn.classList.add("correct");

    if (streak % 3 === 0) {
      applyScoreDelta(3);
      showFloatingMessage("+3 pts! 3-in-a-row streak bonus!");
    }
  } else {
    streak = 0;
    applyScoreDelta(-ANSWER_POINTS);
    if (rightBtn) rightBtn.classList.add("correct");
    if (chosenBtn) chosenBtn.classList.add("wrong");
  }

  scheduleNextStep();
}

function openExitModal() {
  if (!exitModalEl || !exitModalEl.hidden) return;

  lastFocusedEl = document.activeElement;
  stopTimer();
  if (nextQuestionTimeoutId !== null) {
    clearTimeout(nextQuestionTimeoutId);
    nextQuestionTimeoutId = null;
    pausedNextStep = true;
  }

  exitModalEl.hidden = false;
  if (cancelExitBtn) cancelExitBtn.focus();
}

function closeExitModal() {
  if (!exitModalEl || exitModalEl.hidden) return;

  exitModalEl.hidden = true;
  if (pausedNextStep) {
    pausedNextStep = false;
    scheduleNextStep();
  } else if (!isLocked) {
    resumeTimer();
  }

  if (lastFocusedEl instanceof HTMLElement) {
    lastFocusedEl.focus();
  }
  lastFocusedEl = null;
}

function confirmExitQuiz() {
  stopTimer();
  if (nextQuestionTimeoutId !== null) {
    clearTimeout(nextQuestionTimeoutId);
    nextQuestionTimeoutId = null;
  }
  pausedNextStep = false;
  applyScoreDelta(-EXIT_PENALTY);
  window.location.href = "index.html";
}

btn.addEventListener("click", checkAnswer);
if (exitBtn) exitBtn.addEventListener("click", openExitModal);
if (cancelExitBtn) cancelExitBtn.addEventListener("click", closeExitModal);
if (confirmExitBtn) confirmExitBtn.addEventListener("click", confirmExitQuiz);
if (exitModalEl) {
  exitModalEl.addEventListener("click", (event) => {
    if (event.target === exitModalEl) closeExitModal();
  });
}
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && exitModalEl && !exitModalEl.hidden) {
    closeExitModal();
  }
});
updateResultPanel();
randomGenerator();
