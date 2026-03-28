# CloudBase V2 Pre-Integration Checklist

## Status Note (2026-03-17)

- This file originally described the state before runtime integration.
- The repository has now moved one step forward:
  - local execution remains the source of interaction logic
  - app launch attempts cloud/local snapshot reconciliation
  - local mutations queue background CloudBase sync
- Full V2 cloud-function-driven runtime is still not enabled.
- Therefore:
  - this checklist is still valid as the target direction
  - but the repo is no longer in a pure "pre-integration" state

## Goal

Prepare the current local-first monster system for CloudBase V2 without switching runtime yet.

This checklist is aligned with:
- [cloudbase-v2-migration-gap-list.md](/C:/Users/Administrator.WIN-VINBB9TCF7F/Desktop/IELTS%20project/docs/cloudbase-v2-migration-gap-list.md)
- current code in `utils/plan-store.js`, `utils/srs.js`, `utils/learning-store.js`

---

## 1. Runtime Strategy

- Keep current runtime local-first for execution logic until CloudBase collections and functions are fully ready.
- Current bridge stage is allowed:
  - startup cloud/local reconciliation
  - background cloud persistence after local mutation
- Do not replace current page logic with direct cloud reads/writes page by page yet.
- Keep Wave-level local settlement as the only accepted write pattern.

---

## 2. CloudBase V2 Contracts Prepared

Prepared files:
- [utils/cloudbase/config.js](/C:/Users/Administrator.WIN-VINBB9TCF7F/Desktop/IELTS%20project/utils/cloudbase/config.js)
- [utils/cloudbase/client.js](/C:/Users/Administrator.WIN-VINBB9TCF7F/Desktop/IELTS%20project/utils/cloudbase/client.js)
- [utils/cloudbase/mappers.js](/C:/Users/Administrator.WIN-VINBB9TCF7F/Desktop/IELTS%20project/utils/cloudbase/mappers.js)

Prepared collection contracts:
- `user_config`
- `word_progress`
- `daily_history`
- `review_wave_logs`

Prepared function contracts:
- `initDailyTask`
- `processBattleWave`
- `addExtraBatch`

---

## 3. Current Local State Ready To Map

The following local sources are already stable enough to map to CloudBase:

- `readUserSettings()` -> `user_config`
- `readCurrentPlan()` -> `user_config.currentPlanId / isPlanActive`
- `readWordStates()` -> `word_progress`
- `readDailyHistory()` -> `daily_history`
- stored review wave metadata -> `review_wave_logs`

---

## 4. Non-Negotiable Logic To Preserve

- Review always has higher priority than learning new words.
- Plan size must remain a multiple of 10.
- Extra exploration is fixed at `+10`.
- Failed review cannot bypass the Lv.2 anchor rules.
- Day 7 / final mastery is the only valid path into `status: 3`.
- Learning-page "unknown" never enters the mistake archive.
- Review-wave writes must be batch-settled, not answer-by-answer.

---

## 5. Next Concrete Integration Steps

### Step 1

Create CloudBase environments:
- `dev`
- `prod`

Then set:
- `CLOUDBASE_ENABLED`
- `CLOUDBASE_ENV_ID`

in [utils/cloudbase/config.js](/C:/Users/Administrator.WIN-VINBB9TCF7F/Desktop/IELTS%20project/utils/cloudbase/config.js)

### Step 2

Implement cloud collections:
- `user_config`
- `word_progress`
- `daily_history`

### Step 3

Implement cloud functions:
1. `initDailyTask`
2. `processBattleWave`
3. `addExtraBatch`

### Step 4

Use [utils/cloudbase/mappers.js](/C:/Users/Administrator.WIN-VINBB9TCF7F/Desktop/IELTS%20project/utils/cloudbase/mappers.js) to migrate local state into first-pass cloud documents.

### Step 5

Switch read path in this order:
1. `user_config`
2. `word_progress`
3. `daily_history`

### Step 6

Only after the above is stable, switch Wave settlement from local-only to:
- local settlement
- batch cloud submission
- retry queue on failure

---

## 6. Risks To Watch

- stale local state overriding cloud state
- direct page calls to `wx.cloud` instead of going through the adapter
- non-10 plan sizes entering cloud config
- page UI reading mixed local + cloud state during rollout
- review queue and current plan diverging across day boundary

---

## 7. Ready Signal

CloudBase integration can begin when all of the following are true:

- UI and copy are functionally stable
- monster icon assets are stable enough for release
- current local logic has passed real-device regression
- CloudBase collections are created
- the 3 core cloud functions have confirmed request/response contracts
