const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const progressUserConfigPath = path.resolve(__dirname, "../utils/cloudbase/progress-user-config.js");

function withProgressUserConfigModule() {
  delete require.cache[progressUserConfigPath];

  return {
    load() {
      return require(progressUserConfigPath);
    },
    restore() {
      delete require.cache[progressUserConfigPath];
    }
  };
}

test("sanitizeUserConfigDoc removes cloud id fields", function () {
  const mocked = withProgressUserConfigModule();

  try {
    const moduleApi = mocked.load();
    const result = moduleApi.sanitizeUserConfigDoc({
      _id: "doc-1",
      _openid: "openid-a",
      scope: "default"
    });

    assert.deepEqual(result, {
      scope: "default"
    });
  } finally {
    mocked.restore();
  }
});

test("getNormalizedActivation prefers activated state from top-level or nested activation", function () {
  const mocked = withProgressUserConfigModule();

  try {
    const moduleApi = mocked.load();
    const result = moduleApi.getNormalizedActivation({
      activationStatus: "pending",
      activation: {
        activationStatus: "activated",
        inviteCode: "IELTS2026A",
        inviteCodeId: "invite-1",
        activatedAt: 123,
        updatedAt: 456
      },
      updatedAt: 100
    });

    assert.deepEqual(result, {
      activationStatus: "activated",
      inviteCode: "IELTS2026A",
      inviteCodeId: "invite-1",
      activatedAt: 123,
      updatedAt: 456
    });
  } finally {
    mocked.restore();
  }
});

test("mergeUserConfigDoc preserves activated state when incoming doc falls back to pending", function () {
  const mocked = withProgressUserConfigModule();
  const originalNow = Date.now;
  Date.now = function () {
    return 999;
  };

  try {
    const moduleApi = mocked.load();
    const result = moduleApi.mergeUserConfigDoc(
      {
        _id: "usercfg_openid-a",
        activationStatus: "activated",
        inviteCode: "IELTS2026A",
        inviteCodeId: "invite-1",
        activatedAt: 111,
        updatedAt: 222,
        activation: {
          activationStatus: "activated",
          inviteCode: "IELTS2026A",
          inviteCodeId: "invite-1",
          activatedAt: 111,
          updatedAt: 222
        }
      },
      {
        activationStatus: "pending",
        activation: {
          activationStatus: "pending",
          updatedAt: 333
        }
      }
    );

    assert.equal(result.activationStatus, "activated");
    assert.equal(result.inviteCode, "IELTS2026A");
    assert.equal(result.inviteCodeId, "invite-1");
    assert.equal(result.activatedAt, 111);
    assert.deepEqual(result.activation, {
      activationStatus: "activated",
      inviteCode: "IELTS2026A",
      inviteCodeId: "invite-1",
      activatedAt: 111,
      updatedAt: 999
    });
  } finally {
    Date.now = originalNow;
    mocked.restore();
  }
});
