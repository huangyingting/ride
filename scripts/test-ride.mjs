// Plays the whole ride without a picture and without a browser: npm run test:ride
import * as K from "../public/game/js/track.js";
import { Ride } from "../public/game/js/ride.js";
import { pilot } from "../public/game/js/pilot.js";

K.setTerrain(() => -999);

export function play({ leap = 1, limit = 300 } = {}) {
  const log = [];
  const R = new Ride({
    event: (name, _force, data) => {
      if (name === "crash") {
        log.push(`fell at ${Math.round(R.r.s)} m (${data})`);
      }
    },
  });
  let t = 0;
  let top = 0;
  R.start();
  while (!R.done && t < limit) {
    pilot(R, 1 / 60, { leap });
    R.update(1 / 60);
    t += 1 / 60;
    top = Math.max(top, R.r.v);
  }
  return {
    finished: !!R.done,
    seconds: +R.time.toFixed(1),
    falls: R.falls,
    longestJump: +R.best.toFixed(1),
    topSpeed: Math.round(top * 3.6),
    at: Math.round(R.r.s),
    of: Math.round(K.FINISH),
    log,
  };
}

let bad = 0;
for (const [name, leap] of [
  ["with the great leap", 1],
  ["on the wall all the way", 0],
]) {
  const r = play({ leap });
  console.log(
    `${name}: ${r.finished ? "finish" : "STUCK"} at ${r.at} of ${r.of} m in ${r.seconds} s, ${r.falls} falls, longest jump ${r.longestJump} m, top speed ${r.topSpeed} km/h`
  );
  for (const l of r.log) console.log("  " + l);
  if (!r.finished || r.falls > 2) bad = 1;
}
process.exitCode = bad;
