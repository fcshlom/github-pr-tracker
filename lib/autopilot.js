const AUTOPILOT_COOLDOWN_MS = 2 * 60 * 1000;

export function shouldAutopilotUpdate(pull, { enabled, now, lastAttemptAt }) {
  if (!enabled || !pull || coolingDown(now, lastAttemptAt)) {
    return false;
  }
  if (!pull.approved || !pull.autoMerge || !pull.needsUpdate || !pull.headSha || pull.hasConflicts || pull.inMergeQueue) {
    return false;
  }
  return true;
}

// GitHub can allow a direct merge while checks are still running and review threads are open.
export function isMergeable(pull) {
  if (!pull || !pull.approved || pull.closed || pull.changesRequested || pull.needsUpdate || pull.draft || pull.hasConflicts || pull.inMergeQueue || !pull.canMerge) {
    return false;
  }
  if (pull.ciRunning || pull.ciFailed || Number(pull.unresolvedCount || 0) > 0) {
    return false;
  }
  return true;
}

// Autopilot and the ready notification also require an approval.
export function isReadyToMerge(pull) {
  return Boolean(pull?.approved && isMergeable(pull));
}

export function shouldAutopilotMerge(pull, { enabled, now, lastAttemptAt }) {
  if (!enabled || coolingDown(now, lastAttemptAt)) {
    return false;
  }
  return isReadyToMerge(pull);
}

function coolingDown(now, lastAttemptAt) {
  // ponytail: skip for 2 minutes after an attempt so one PR is not merged or updated on every refresh. Upgrade path: retry when the orchestration reports finished.
  return Boolean(lastAttemptAt) && now - lastAttemptAt < AUTOPILOT_COOLDOWN_MS;
}
