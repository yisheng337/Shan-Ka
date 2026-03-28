function sanitizeUserConfigDoc(doc) {
  const nextDoc = Object.assign({}, doc || {});
  delete nextDoc._id;
  delete nextDoc._openid;
  return nextDoc;
}

function normalizeActivationStatus(value) {
  return String(value || "").trim().toLowerCase() === "activated"
    ? "activated"
    : "pending";
}

function getNormalizedActivation(doc) {
  const source = doc && typeof doc === "object" ? doc : {};
  const nested =
    source.activation && typeof source.activation === "object" ? source.activation : {};
  const topStatus = normalizeActivationStatus(source.activationStatus);
  const nestedStatus = normalizeActivationStatus(nested.activationStatus);
  const activationStatus =
    topStatus === "activated" || nestedStatus === "activated" ? "activated" : "pending";

  return {
    activationStatus,
    inviteCode: String(source.inviteCode || nested.inviteCode || "").trim(),
    inviteCodeId: String(source.inviteCodeId || nested.inviteCodeId || "").trim(),
    activatedAt: Number(source.activatedAt || nested.activatedAt) || 0,
    updatedAt: Math.max(
      Number(source.updatedAt) || 0,
      Number(nested.updatedAt) || 0
    )
  };
}

function withNormalizedActivation(doc) {
  const source = doc && typeof doc === "object" ? doc : {};
  return Object.assign({}, source, getNormalizedActivation(source));
}

function mergeUserConfigDoc(existingDoc, nextDoc) {
  const existing = withNormalizedActivation(sanitizeUserConfigDoc(existingDoc));
  const incoming = withNormalizedActivation(nextDoc);
  const merged = Object.assign({}, existing, nextDoc);
  const existingActivated = existing.activationStatus === "activated";
  const nextActivated = incoming.activationStatus === "activated";

  if (existingActivated && !nextActivated) {
    merged.activationStatus = "activated";
    merged.inviteCode = existing.inviteCode;
    merged.inviteCodeId = existing.inviteCodeId;
    merged.activatedAt = existing.activatedAt;

    const existingActivation =
      existing.activation && typeof existing.activation === "object" ? existing.activation : {};
    const nextActivation =
      nextDoc.activation && typeof nextDoc.activation === "object" ? nextDoc.activation : {};
    merged.activation = Object.assign({}, nextActivation, existingActivation, {
      activationStatus: "activated",
      inviteCode: existing.inviteCode || String(existingActivation.inviteCode || "").trim(),
      inviteCodeId: existing.inviteCodeId || String(existingActivation.inviteCodeId || "").trim(),
      activatedAt: existing.activatedAt || Number(existingActivation.activatedAt) || 0,
      updatedAt: Math.max(
        Number(existing.updatedAt) || 0,
        Number(existingActivation.updatedAt) || 0,
        Number(nextActivation.updatedAt) || 0,
        Date.now()
      )
    });
  }

  return merged;
}

module.exports = {
  getNormalizedActivation,
  mergeUserConfigDoc,
  normalizeActivationStatus,
  sanitizeUserConfigDoc,
  withNormalizedActivation
};
