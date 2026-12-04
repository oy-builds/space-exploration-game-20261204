// The world: everything the game simulates. A fresh world is a fresh survey of
// the Vela system: the ship at Harbor Station, seven uncharted planets, a belt
// of drifting asteroids, and — once four planets are charted — the wreck of the
// Astraea broadcasting a signal from beyond the far orbit.
import {
  ASTEROIDS, FUEL, HULL, MISSION_SECONDS, PLANETS, SHIP, STAR, STATION, STATION_DEF, WRECK,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

export const EVENT_NONE = 0;
export const EVENT_SCANNED = 1 << 0;
export const EVENT_HARVESTED = 1 << 1;
export const EVENT_SIGNAL = 1 << 2;
export const EVENT_DOCKED = 1 << 3;
export const EVENT_HIT = 1 << 4;
export const EVENT_OVER = 1 << 5;
export const EVENT_WIN = 1 << 6;

/** How many planets must be charted before the wreck's signal shows. */
export const SIGNAL_AFTER_SCANS = 4;

function planetFromDef(def, index) {
  const x = Math.cos(def.angle) * def.orbit;
  const y = Math.sin(def.angle) * def.orbit;
  return {
    index,
    name: def.name,
    x,
    y,
    radius: def.radius,
    colour: def.colour,
    ring: def.ring,
    resource: def.resource,
    value: def.value,
    blurb: def.blurb,
    scanned: false,
    harvested: false,
    /** Slow orbital drift so the map is alive, radians per second. */
    drift: 0.004 + index * 0.0006,
    angle: def.angle,
    orbit: def.orbit,
  };
}

/** Build a fresh world from a seeded generator. */
export function createWorld(random) {
  const stars = [];
  for (let i = 0; i < 420; i += 1) {
    const angle = random.next() * Math.PI * 2;
    const dist = 260 + random.next() * 4400;
    stars.push({
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist,
      size: random.range(0.6, 2.2),
      twinkle: random.range(0, Math.PI * 2),
      layer: random.next() < 0.5 ? 0.25 : 0.6,
    });
  }
  const asteroids = [];
  for (let i = 0; i < ASTEROIDS.count; i += 1) {
    const angle = random.next() * Math.PI * 2;
    const orbit = random.range(ASTEROIDS.minOrbit, ASTEROIDS.maxOrbit);
    asteroids.push({
      x: Math.cos(angle) * orbit,
      y: Math.sin(angle) * orbit,
      radius: random.range(ASTEROIDS.minRadius, ASTEROIDS.maxRadius),
      vx: random.range(-9, 9),
      vy: random.range(-9, 9),
      spin: random.range(-0.6, 0.6),
      angle: random.range(0, Math.PI * 2),
      shade: random.range(0.35, 0.7),
    });
  }
  const world = {
    random,
    screen: SCREEN_TITLE,
    time: 0,
    timeLeft: MISSION_SECONDS,
    ship: null,
    planets: PLANETS.map(planetFromDef),
    station: {
      name: STATION_DEF.name,
      x: Math.cos(STATION_DEF.angle) * STATION_DEF.orbit,
      y: Math.sin(STATION_DEF.angle) * STATION_DEF.orbit,
      radius: STATION_DEF.radius,
    },
    wreck: {
      name: WRECK.name,
      x: Math.cos(WRECK.angle) * WRECK.orbit,
      y: Math.sin(WRECK.angle) * WRECK.orbit,
      radius: WRECK.radius,
      revealed: false,
      recovered: false,
    },
    asteroids,
    stars,
    fuel: FUEL.start,
    hull: HULL.max,
    credits: 0,
    scans: 0,
    harvests: 0,
    log: [],
    /** The channel in progress: { kind: 'scan'|'harvest'|'dock', target, done, total } or null. */
    channel: null,
    /** Transient banner across the top of the playfield: { text, sub, until } or null. */
    banner: null,
    /** Exhaust particles the renderer draws. */
    particles: [],
    /** The mouse waypoint, in world coordinates, or null. */
    waypoint: null,
    /** Seconds since the last fuel warning bleep. */
    fuelWarnAt: -99,
    overReason: '',
    winStats: null,
  };
  resetShip(world);
  return world;
}

/** Put the ship back at the station, facing out into the system. */
export function resetShip(world) {
  const s = world.station;
  world.ship = {
    x: s.x + 70,
    y: s.y + 40,
    vx: 0,
    vy: 0,
    angle: Math.atan2(-s.y, -s.x) + Math.PI / 2,
    thrusting: false,
    braking: false,
  };
}

/** Add a line to the ship's log, newest first, capped at the last 40. */
export function addLog(world, text) {
  const sol = 1 + Math.floor(world.time / 60);
  const clock = Math.max(0, Math.floor(world.timeLeft));
  const mm = String(Math.floor(clock / 60)).padStart(2, '0');
  const ss = String(clock % 60).padStart(2, '0');
  world.log.unshift({ sol, stamp: `${mm}:${ss}`, text });
  if (world.log.length > 40) world.log.length = 40;
}

/** Show a banner until `seconds` from now. */
export function showBanner(world, text, sub, seconds) {
  world.banner = { text, sub, until: world.time + seconds };
}

/** How many planets are charted. */
export function scannedCount(world) {
  return world.planets.filter((p) => p.scanned).length;
}

/** How many planets are harvested. */
export function harvestedCount(world) {
  return world.planets.filter((p) => p.harvested).length;
}

/** The current objective line for the HUD. */
export function objectiveLine(world) {
  if (!world.wreck.revealed) {
    return `CHART THE SYSTEM — ${scannedCount(world)}/${PLANETS.length} planets scanned (${SIGNAL_AFTER_SCANS} to catch the signal)`;
  }
  if (!world.wreck.recovered) {
    return `SIGNAL FOUND — reach the ${WRECK.name} and scan it`;
  }
  return `SIGNAL RECOVERED — return to ${STATION_DEF.name} and dock to complete the survey`;
}

/** True once every objective is done and the ship is home. */
export function missionComplete(world) {
  return world.wreck.recovered && scannedCount(world) === PLANETS.length;
}

/** Distance between two points. */
export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** The nearest planet within `range` of the ship's edge, or null. */
export function nearestPlanetInRange(world, range) {
  let best = null;
  let bestDist = Infinity;
  for (const planet of world.planets) {
    const d = distance(world.ship.x, world.ship.y, planet.x, planet.y) - planet.radius;
    if (d < range && d < bestDist) {
      best = planet;
      bestDist = d;
    }
  }
  return best;
}

/** True when the ship is close enough to dock at the station. */
export function nearStation(world) {
  return distance(world.ship.x, world.ship.y, world.station.x, world.station.y) < STATION.dockRadius;
}

/** True when the ship is close enough to scan the wreck. */
export function nearWreck(world) {
  if (!world.wreck.revealed || world.wreck.recovered) return false;
  return distance(world.ship.x, world.ship.y, world.wreck.x, world.wreck.y) - world.wreck.radius < 90;
}
