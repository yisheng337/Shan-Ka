const test = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const path = require("node:path");

const controllerPath = path.resolve(__dirname, "../pages/index/index-controller.js");

function withIndexControllerMocks() {
  const originalLoad = Module._load;
  let readCurrentPlanCount = 0;

  Module._load = function patchedLoad(request, parent, isMain) {
    if (parent && parent.filename === controllerPath) {
      if (request === "../../utils/deck-store") {
        return {
          getDeckById(deckId) {
            if (deckId !== "cet4") {
              return null;
            }

            return {
              id: "cet4",
              label: "四级",
              title: "四级高频题库",
              cards: [
                { id: "new-1", word: "able" },
                { id: "new-2", word: "accept" }
              ]
            };
          }
        };
      }

      if (request === "../../utils/learning-store") {
        return {
          saveActiveDeckId() {}
        };
      }

      if (request === "../../utils/ui-presenter") {
        return {
          buildLearningFeedback() {
            return {};
          }
        };
      }

      if (request === "../../utils/progress-repository") {
        return {
          DEFAULT_WAVE_SIZE: 10,
          readCurrentPlan() {
            readCurrentPlanCount += 1;

            if (readCurrentPlanCount === 1) {
              return {
                deckId: "cet4",
                dailyGoal: 10
              };
            }

            return null;
          },
          getLearningWordsForDeck() {
            return [];
          },
          getDeckSnapshot() {
            return {
              todayCount: 0,
              planCompletedCount: 0,
              mistakeCount: 0,
              todayWrongCount: 0,
              planTargetCount: 0
            };
          },
          countDueReview() {
            return 0;
          },
          markWordKnown() {},
          markWordUnknown() {},
          appendLearningPool() {},
          isPlanCompleted() {
            return false;
          }
        };
      }
    }

    return originalLoad.apply(this, arguments);
  };

  delete require.cache[controllerPath];

  return {
    load() {
      return require(controllerPath);
    },
    restore() {
      Module._load = originalLoad;
      delete require.cache[controllerPath];
    }
  };
}

test("fetchDataPayload redirects to plan when plan disappears after queue rebuild", function () {
  const mocked = withIndexControllerMocks();

  try {
    const controller = mocked.load();
    controller.deckId = "cet4";
    const payload = controller.fetchDataPayload();

    assert.equal(payload.redirectToPlan, true);
    assert.equal(payload.completed, false);
    assert.equal(payload.planTargetCount, 0);
    assert.equal(payload.planCompletedCount, 0);
  } finally {
    mocked.restore();
  }
});
