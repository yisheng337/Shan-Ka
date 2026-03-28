const { getDeckById } = require("../../utils/deck-store");
const { saveActiveDeckId } = require("../../utils/learning-store");
const { buildLearningFeedback } = require("../../utils/ui-presenter");
const {
  DEFAULT_WAVE_SIZE,
  readCurrentPlan,
  getLearningWordsForDeck,
  getDeckSnapshot,
  countDueReview,
  markWordKnown,
  markWordUnknown,
  appendLearningPool,
  isPlanCompleted
} = require("../../utils/progress-repository");

class IndexController {
  constructor() {
    this.deckId = "";
    this.words = [];
    this.currentIndex = 0;
  }

  init(deckId) {
    const nextDeck = getDeckById(deckId);

    if (!nextDeck) {
      this.deckId = "";
      this.words = [];
      this.currentIndex = 0;
      return null;
    }

    this.deckId = nextDeck.id;
    saveActiveDeckId(this.deckId);
    return this.fetchDataPayload();
  }

  fetchDataPayload() {
    const deck = getDeckById(this.deckId);

    if (!deck) {
      this.words = [];
      this.currentIndex = 0;
      return null;
    }

    const reviewDueCount = countDueReview(deck.id);
    let currentPlan = readCurrentPlan();
    let validPlan = currentPlan && currentPlan.deckId === deck.id ? currentPlan : null;

    if (reviewDueCount > 0) {
      this.words = [];
      this.currentIndex = 0;

      const snapshot = getDeckSnapshot(deck.id, deck.cards || []);
      const planTargetCount = snapshot.planTargetCount || (validPlan ? validPlan.dailyGoal : 0);
      const planCompletedCount = snapshot.planCompletedCount || 0;

      return Object.assign({
        deckId: deck.id,
        activeDeckLabel: deck.label,
        activeDeckTitle: deck.title,
        currentWord: null,
        isFlipped: false,
        completed: true,
        todayCount: snapshot.todayCount,
        masteredCount: planCompletedCount,
        mistakeCount: snapshot.mistakeCount,
        unknownCount: snapshot.todayWrongCount,
        progressPercent: planTargetCount ? Math.min(100, Math.round((planCompletedCount / planTargetCount) * 100)) : 0,
        planTargetCount,
        planCompletedCount,
        forceReview: true,
        reviewDueCount
      }, buildLearningFeedback("complete", null));
    }

    this.words = getLearningWordsForDeck(deck.id, deck.cards || []);
    currentPlan = readCurrentPlan();
    validPlan = currentPlan && currentPlan.deckId === deck.id ? currentPlan : null;

    if (!validPlan && !this.words.length) {
      this.currentIndex = 0;
      const snapshot = getDeckSnapshot(deck.id, deck.cards || []);

      return Object.assign({
        deckId: deck.id,
        activeDeckLabel: deck.label,
        activeDeckTitle: deck.title,
        currentWord: null,
        isFlipped: false,
        completed: false,
        todayCount: snapshot.todayCount,
        masteredCount: snapshot.planCompletedCount || 0,
        mistakeCount: snapshot.mistakeCount,
        unknownCount: snapshot.todayWrongCount,
        progressPercent: 0,
        planTargetCount: 0,
        planCompletedCount: 0,
        forceReview: false,
        reviewDueCount: 0,
        redirectToPlan: true
      }, buildLearningFeedback("idle", null));
    }

    if (this.currentIndex >= this.words.length) {
      this.currentIndex = 0;
    }

    const snapshot = getDeckSnapshot(deck.id, deck.cards || []);
    const currentWord = this.words[this.currentIndex] || null;
    const completed = !this.words.length;
    const planTargetCount = snapshot.planTargetCount || (validPlan ? validPlan.dailyGoal : 0);
    const planCompletedCount = snapshot.planCompletedCount || 0;

    return Object.assign({
      deckId: deck.id,
      activeDeckLabel: deck.label,
      activeDeckTitle: deck.title,
      currentWord,
      isFlipped: false,
      completed,
      todayCount: snapshot.todayCount,
      masteredCount: planCompletedCount,
      mistakeCount: snapshot.mistakeCount,
      unknownCount: snapshot.todayWrongCount,
      progressPercent: planTargetCount ? Math.min(100, Math.round((planCompletedCount / planTargetCount) * 100)) : 0,
      planTargetCount,
      planCompletedCount,
      forceReview: false,
      reviewDueCount: 0
    }, buildLearningFeedback(completed ? "complete" : "idle", currentWord));
  }

  flipCard(isAlreadyFlipped) {
    const nextFlipped = !isAlreadyFlipped;
    const currentWord = this.words[this.currentIndex] || null;
    return Object.assign({
      isFlipped: nextFlipped
    }, buildLearningFeedback(nextFlipped ? "revealed" : "idle", currentWord));
  }

  swipeCard(deltaX) {
    if (Math.abs(deltaX) < 40 || !this.words.length) {
      return null;
    }

    const direction = deltaX > 0 ? -1 : 1;
    this.currentIndex = (this.currentIndex + direction + this.words.length) % this.words.length;
    const currentWord = this.words[this.currentIndex];

    return Object.assign({
      currentWord,
      isFlipped: false
    }, buildLearningFeedback("idle", currentWord));
  }

  answerWord(isKnown, currentWord) {
    if (!currentWord) {
      return null;
    }

    if (isKnown) {
      markWordKnown(this.deckId, currentWord.id || currentWord.word);
    } else {
      markWordUnknown(this.deckId, currentWord.id || currentWord.word);
    }

    const payload = this.fetchDataPayload();
    const feedback = buildLearningFeedback(isKnown ? "known" : "unknown", currentWord);

    return { ...payload, ...feedback, isTransitioning: false };
  }

  appendExtraWave() {
    const deck = getDeckById(this.deckId);
    const currentPlan = readCurrentPlan();

    if (!deck || !Array.isArray(deck.cards) || !deck.cards.length) {
      return null;
    }

    const validPlan = currentPlan && currentPlan.deckId === deck.id ? currentPlan : null;

    if (!validPlan || !isPlanCompleted(deck.id)) {
      return null;
    }

    if (countDueReview(deck.id) > 0) {
      return null;
    }

    const result = appendLearningPool(deck.id, deck.cards, DEFAULT_WAVE_SIZE);
    if (!result) {
      return null;
    }

    this.currentIndex = 0;
    return this.fetchDataPayload();
  }
}

module.exports = new IndexController();
