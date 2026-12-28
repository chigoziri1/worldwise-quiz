const STORAGE_KEY = "randomQResults";
const BASE_RANK = 1200;

const RANK_TIERS = [
  { min: 1700, name: "Legendary", slug: "legendary" },
  { min: 1599, name: "Master", slug: "master" },
  { min: 1499, name: "Advanced", slug: "advanced" },
  { min: 1399, name: "Intermediate", slug: "intermediate" },
  { min: 500, name: "Beginner", slug: "beginner" },
  { min: -Infinity, name: "Amateur", slug: "amateur" },
];

function loadQuizResults() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && typeof saved === "object") {
      return {
        score: Number(saved.score) || 0,
        correctCount: Number(saved.correctCount) || 0,
        wrongCount: Number(saved.wrongCount) || 0,
      };
    }
  } catch {
    // Ignore malformed localStorage data and start fresh.
  }
  return { score: 0, correctCount: 0, wrongCount: 0 };
}

function saveQuizResults(results) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(results));
}

function getGlobalRank(score) {
  return BASE_RANK + (Number(score) || 0);
}

function getRankTier(globalRank) {
  return (
    RANK_TIERS.find((tier) => globalRank >= tier.min) ||
    RANK_TIERS[RANK_TIERS.length - 1]
  );
}

function renderRankDisplay(rankEl, tierEl, score, noteEl) {
  const globalRank = getGlobalRank(score);
  const tier = getRankTier(globalRank);

  if (rankEl) {
    rankEl.textContent = globalRank;
  }
  if (tierEl) {
    tierEl.textContent = tier.name;
    tierEl.className = `rank-badge rank-${tier.slug}`;
  }
  if (noteEl) {
    const showSchoolNote = globalRank < 200;
    noteEl.textContent = showSchoolNote ? "Go back to school!" : "";
    noteEl.hidden = !showSchoolNote;
  }
}
  