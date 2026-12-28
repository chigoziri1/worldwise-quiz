const globalRankEl = document.querySelector("#global-rank");
const rankTierEl = document.querySelector("#rank-tier");
const rankNoteEl = document.querySelector("#rank-note");

renderRankDisplay(
  globalRankEl,
  rankTierEl,
  loadQuizResults().score,
  rankNoteEl,
);
