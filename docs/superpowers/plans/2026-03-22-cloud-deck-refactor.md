# Cloud Deck Refactor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move official deck card payloads out of the app runtime path so the home page no longer initializes all official decks into one oversized local storage item, while preserving existing learning behavior.

**Architecture:** Keep `deck_catalog` in cloud as the full source of official deck cards. Convert local official deck definitions to lightweight metadata only, make deck sync persist cloud official decks separately, and change home-page progress building to read existing local state only instead of creating state for every card in every deck.

**Tech Stack:** WeChat Mini Program, CloudBase, local storage (`wx.setStorageSync`), existing `deck-store` / `learning-store` / `plan-store` modules, node-based test scripts.

---

## File Structure

- `utils/deck-store.js`
  - Keep official deck metadata only.
  - Split local official metadata from cloud-fetched card payloads.
  - Provide a way to read full cards for a deck only when they already exist in cloud storage.
- `utils/cloudbase/deck-sync.js`
  - Keep syncing `deck_catalog`, but persist the normalized cloud decks in a shape that supports metadata-only homepage usage and full-card learning-page usage.
- `utils/learning-store.js`
  - Add a lightweight deck progress path for homepage cards that reads existing state only and does not initialize missing word states.
- `utils/plan-store.js`
  - Add a read-only snapshot/state accessor that does not write storage.
  - Keep existing learning-path methods unchanged for actual study/review flows.
- `pages/home/home.js`
  - Switch homepage deck rendering to the new lightweight progress path.
- `pages/index/index-controller.js`
  - Ensure entering a deck still gets a full card set from cloud/local source before building a plan.
- `tests/deck-store-runtime.test.js`
  - New tests for official deck metadata vs cloud-backed full cards.
- `tests/home-deck-progress.test.js`
  - New tests for “homepage progress read does not initialize all word states”.
- `tests/index-controller-cloud-deck.test.js`
  - New tests for “entering official cloud deck still loads cards and can build plan”.

### Task 1: Add failing test for homepage storage explosion path

**Files:**
- Create: `tests/home-deck-progress.test.js`
- Modify: `utils/learning-store.js`
- Modify: `utils/plan-store.js`

- [ ] **Step 1: Write the failing test**

Create a node test that stubs `wx` storage and verifies homepage progress building does not call the writing path when given large official decks. The test should exercise the same path as homepage rendering:

```js
const { buildDeckProgressSummary } = require("../utils/learning-store");

const deck = {
  id: "cet4",
  cardCount: 500,
  cards: new Array(500).fill(null).map((_, index) => ({
    word: `w${index}`,
    phonetic: "/t/",
    meaning: "test",
    type: "名词",
    example: "test",
    collocation: "test",
    mnemonic: "test"
  }))
};

let writeCount = 0;
global.wx = {
  storage: {},
  getStorageSync(key) { return this.storage[key]; },
  setStorageSync(key, value) { writeCount += 1; this.storage[key] = value; },
  removeStorageSync(key) { delete this.storage[key]; }
};

const result = buildDeckProgressSummary(deck);

if (writeCount !== 0) {
  throw new Error(`expected no writes, got ${writeCount}`);
}
if (result.progressPercent !== 0) {
  throw new Error("expected zero progress on fresh deck");
}
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node tests/home-deck-progress.test.js`

Expected: FAIL because the current homepage progress path writes `monster_word_states_v2`.

- [ ] **Step 3: Add minimal read-only snapshot helpers**

In `utils/plan-store.js`, add read-only helpers that compute deck snapshot from existing `wordStates` only:
- `getExistingStatesForDeck(deckId)`
- `getDeckSnapshotReadOnly(deckId)`

Do **not** call `upsertCardState()` or `saveWordStates()` in this path.

- [ ] **Step 4: Add lightweight homepage progress function**

In `utils/learning-store.js`, add:

```js
function buildDeckProgressSummary(deck) {
  const snapshot = getDeckSnapshotReadOnly(deck.id);
  const total = deck.cardCount || 0;
  const activated = snapshot.activatedCount || 0;

  return Object.assign({}, deck, {
    masteredCount: snapshot.masteredCount,
    mistakeCount: snapshot.mistakeCount,
    activeLearningCount: snapshot.activeLearningCount,
    progressPercent: total ? Math.min(100, Math.round((activated / total) * 100)) : 0
  });
}
```

- [ ] **Step 5: Re-run tests**

Run:
- `node tests/home-deck-progress.test.js`
- `node --check utils/learning-store.js`
- `node --check utils/plan-store.js`

Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add tests/home-deck-progress.test.js utils/learning-store.js utils/plan-store.js
git commit -m "refactor: avoid homepage word state initialization"
```

### Task 2: Split official deck metadata from full card payloads

**Files:**
- Modify: `utils/deck-store.js`
- Create: `tests/deck-store-runtime.test.js`

- [ ] **Step 1: Write the failing test**

Create a test that verifies:
- `getOfficialDecksForDisplay()` returns official deck metadata with `cardCount`, but does not need local `data/*.js` payloads.
- `getDeckById("cet4")` can still resolve to a full deck with `cards` after cloud decks have been saved.

Use storage-backed cloud decks in the test:

```js
saveCloudDecks([{ id: "cet4", title: "四级高频题库", cards: [{ word: "ability", ... }] }]);
```

Then assert:
- display deck exists
- display deck `cardCount` is correct
- runtime deck `cards.length === 1`

- [ ] **Step 2: Run test to verify it fails**

Run: `node tests/deck-store-runtime.test.js`

Expected: FAIL because current store still hard-requires local deck payloads for official decks.

- [ ] **Step 3: Convert official local config to metadata-only**

In `utils/deck-store.js`:
- remove `require("../data/cet4")`, `require("../data/cet6")`, `require("../data/gaokao")`, `require("../data/zhongkao")`
- optionally keep `ielts` local cards only as emergency fallback, or make all five metadata-only in one pass
- replace `words` on official local configs with:
  - `id`
  - `label`
  - `title`
  - `description`
  - `badge`
  - `cardCount`
  - `available`

- [ ] **Step 4: Separate display deck building from full deck building**

Add two clear paths:
- `buildDeckMetadata(config, category)`
- `buildDeckRuntime(config, category)` for decks that actually carry cards

Homepage-facing `getOfficialDecksForDisplay()` should prefer metadata + cloud metadata and must not require local card arrays.

- [ ] **Step 5: Ensure deck detail lookup still returns full cards**

Update `getDeckById(deckId)` so official deck detail resolution prefers cloud deck payloads first. If a cloud official deck exists, return its full `cards`.

- [ ] **Step 6: Re-run tests**

Run:
- `node tests/deck-store-runtime.test.js`
- `node tests/deck-store-metadata.test.js`
- `node --check utils/deck-store.js`

Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add tests/deck-store-runtime.test.js tests/deck-store-metadata.test.js utils/deck-store.js
git commit -m "refactor: move official deck payloads behind cloud runtime"
```

### Task 3: Switch homepage to lightweight progress path

**Files:**
- Modify: `pages/home/home.js`
- Modify: `utils/learning-store.js`
- Test: `tests/home-deck-progress.test.js`

- [ ] **Step 1: Write or extend failing assertion**

Extend the homepage test to assert that homepage deck rendering uses `buildDeckProgressSummary()` rather than the heavy state-building path.

- [ ] **Step 2: Run test to verify it fails**

Run: `node tests/home-deck-progress.test.js`

Expected: FAIL until homepage code is switched.

- [ ] **Step 3: Update homepage rendering**

In `pages/home/home.js`, change:

```js
getOfficialDecksForDisplay().map(buildDeckProgress)
```

to:

```js
getOfficialDecksForDisplay().map(buildDeckProgressSummary)
```

Do the same for cloud/custom deck display if the goal is overview-only statistics.

- [ ] **Step 4: Re-run tests**

Run:
- `node tests/home-deck-progress.test.js`
- `node --check pages/home/home.js`

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add pages/home/home.js tests/home-deck-progress.test.js utils/learning-store.js
git commit -m "refactor: use lightweight deck progress on home page"
```

### Task 4: Preserve learning-page deck entry with cloud-backed cards

**Files:**
- Modify: `pages/index/index-controller.js`
- Modify: `utils/deck-store.js`
- Create: `tests/index-controller-cloud-deck.test.js`

- [ ] **Step 1: Write the failing test**

Create a test for entering an official cloud-backed deck:
- save cloud deck `cet4` with full cards
- simulate deck resolution in study page
- verify plan build receives a non-empty `cards` array

- [ ] **Step 2: Run test to verify it fails if deck resolution is metadata-only**

Run: `node tests/index-controller-cloud-deck.test.js`

Expected: FAIL until the study-page path explicitly resolves the full deck payload.

- [ ] **Step 3: Update study entry path**

Ensure the study page does not depend on homepage metadata arrays. It should call `getDeckById(activeDeckId)` or equivalent and always resolve a full deck with cards before:
- `buildLearningPool`
- `appendLearningPool`
- `activateNextWave`

- [ ] **Step 4: Re-run tests**

Run:
- `node tests/index-controller-cloud-deck.test.js`
- `node tests/index-controller.test.js`
- `node --check pages/index/index-controller.js`

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add tests/index-controller-cloud-deck.test.js tests/index-controller.test.js pages/index/index-controller.js utils/deck-store.js
git commit -m "fix: resolve full cloud deck payload for study flow"
```

### Task 5: Final regression and remove runtime dependency on local big decks

**Files:**
- Modify: `utils/deck-store.js`
- Optionally modify: `data/cet4.js`, `data/cet6.js`, `data/gaokao.js`, `data/zhongkao.js`
- Test: existing suite

- [ ] **Step 1: Verify runtime no longer depends on local large official deck files**

Check that `utils/deck-store.js` no longer imports full local payloads for `cet4/cet6/gaokao/zhongkao`.

- [ ] **Step 2: Run regression suite**

Run:
- `node tests/deck-store-runtime.test.js`
- `node tests/home-deck-progress.test.js`
- `node tests/index-controller-cloud-deck.test.js`
- `node tests/index-controller.test.js`
- `node tests/plan-store.test.js`
- `node tests/progress-repository.test.js`
- `node tests/deck-store-metadata.test.js`
- `node tests/gaokao-deck.test.js`
- `node tests/zhongkao-deck.test.js`
- `node --check utils/deck-store.js`
- `node --check utils/learning-store.js`
- `node --check utils/plan-store.js`
- `node --check pages/home/home.js`
- `node --check pages/index/index-controller.js`

Expected: PASS

- [ ] **Step 3: Manual verification**

Verify on device:
- home page opens without `setStorageSync:fail exceed storage item max length`
- official decks display normally
- entering `cet4/cet6/gaokao/zhongkao` still shows cards
- learning progress still writes and restores correctly

- [ ] **Step 4: Commit**

```bash
git add utils/deck-store.js utils/learning-store.js utils/plan-store.js pages/home/home.js pages/index/index-controller.js tests
git commit -m "refactor: move official decks to cloud-backed runtime"
```

## Notes

- Do **not** touch `boot`, `lazyCodeLoading`, or cloud function deployment flow.
- Do **not** bundle unrelated refactors into this work.
- The first success criterion is narrow: home page must stop writing giant all-deck state on first render.
- Only after that is stable should local large deck source files be moved out of the runtime package path.
