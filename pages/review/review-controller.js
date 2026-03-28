const { readActiveDeckId } = require("../../utils/learning-store");
const {
  getReviewQueue,
  getReviewWaveMeta,
  applyReviewAction,
  getStatesForDeck
} = require("../../utils/progress-repository");
const { getDeckById } = require("../../utils/deck-store");
const { enrichMonster } = require("../../utils/ui-presenter");

function shuffle(items) {
  const next = items.slice();

  for (let index = next.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    const temp = next[index];
    next[index] = next[swapIndex];
    next[swapIndex] = temp;
  }

  return next;
}

function buildOptions(deckId, monster) {
  const deck = getDeckById(deckId);
  const allStates = getStatesForDeck(deckId, deck ? deck.cards || [] : []);

  const distractors = [];
  const seenMeanings = {
    [monster.meaning]: true
  };

  // 干扰项优先从“正在活跃的词”里抽，不够再去全库补，避免早期词少时一眼排除。
  const activePool = allStates.filter(
    (item) => item.id !== monster.id && (item.status === 1 || item.status === 2)
  );
  const globalPool = allStates.filter(
    (item) => item.id !== monster.id && item.status !== 1 && item.status !== 2
  );

  [activePool, globalPool].forEach((pool) => {
    pool.forEach((item) => {
      if (distractors.length >= 3 || seenMeanings[item.meaning] || !item.meaning) {
        return;
      }
      seenMeanings[item.meaning] = true;
      distractors.push({
        id: item.id,
        meaning: item.meaning,
        correct: false
      });
    });
  });

  // 如果全库都凑不齐 4 个选项，就补占位释义，至少保证页面结构不炸。
  while (distractors.length < 3) {
    distractors.push({
      id: `fallback-${distractors.length}`,
      meaning: `释义 ${distractors.length + 1}`,
      correct: false
    });
  }

  return shuffle(
    [
      {
        id: monster.id,
        meaning: monster.meaning,
        correct: true
      }
    ].concat(distractors)
  ).map((item, index) =>
    Object.assign({}, item, {
      optionKey: `option-${index}`
    })
  );
}

class ReviewController {
  constructor() {
    this.deckId = "";
  }

  fetchDataPayload(deckIdParam) {
    const nextDeck = getDeckById(deckIdParam || readActiveDeckId());

    if (!nextDeck) {
      this.deckId = "";
      return {
        deckId: "",
        reviewQueue: [],
        waveMeta: {
          waveNumber: 0,
          totalWaves: 0,
          currentWaveCount: 0,
          totalDueCount: 0
        },
        currentMonster: null,
        options: [],
        revealMeaning: false,
        locked: false
      };
    }

    this.deckId = nextDeck.id;
    const reviewQueue = getReviewQueue(this.deckId);
    const waveMeta = getReviewWaveMeta(this.deckId);
    const currentMonster = enrichMonster(reviewQueue[0] || null);

    return {
      deckId: this.deckId,
      reviewQueue,
      waveMeta,
      currentMonster,
      options: currentMonster ? buildOptions(this.deckId, currentMonster) : [],
      revealMeaning: false,
      locked: false
    };
  }

  submitAnswer(currentMonster, isCorrect, isCrit = false) {
    if (!currentMonster) {
      return null;
    }

    const actionResult = applyReviewAction(this.deckId, currentMonster.id, isCorrect ? "known" : "unknown", isCrit);

    if (!actionResult) {
      return null;
    }

    const nextMonster = actionResult.nextMonster;
    const result = actionResult.result;
    const mergedResult = Object.assign({}, result, {
      previousDisplayLevel: currentMonster.displayLevel,
      isCrit
    });

    return {
      locked: true,
      currentMonster,
      nextMonster,
      result: mergedResult,
      isCorrect,
      isCrit
    };
  }
}

module.exports = new ReviewController();
