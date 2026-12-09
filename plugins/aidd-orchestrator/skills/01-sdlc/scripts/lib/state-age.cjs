// @ts-check
"use strict";
// Generated into each plugin's hooks/lib and the flow runtime by scripts/check/engine/sync.cjs; edit the source there.
// How long hook state outlives its last activity: a turn's marks, an open flow run's pointer.
const STATE_MAX_AGE_MS = 24 * 60 * 60 * 1000;

module.exports = { STATE_MAX_AGE_MS };
