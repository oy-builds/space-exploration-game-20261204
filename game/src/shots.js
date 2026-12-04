// The screenshot scenes behind ?shot=cover|scan|discovery|complete. Each one
// plays the real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot (turn toward the target, burn while on course,
// brake on arrival), so the frame is what a real game looks like and the same
// seed always gives the same frame.
import { SCAN, STEP } from './config.js';
import { SCREEN_PLAY, SCREEN_WIN, addLog, distance } from './world.js';
import { stepAsteroids, stepParticles, stepPlanets, stepShip, wrapAngle } from './physics.js';
import { stepChannel, tryStartDock, tryStartHarvest, tryStartScan } from './scan.js';

const SAMPLE = STEP;

/** Steer toward (tx, ty): turn to face it, burn while on course, brake when the
 *  ship is moving away from it or too fast to stop — a bounce off an asteroid
 *  can leave the ship flying the wrong way at full speed, and the brake is what
 *  brings it back. */
function steerToward(world, tx, ty) {
  const ship = world.ship;
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (dist < 40) return { thrust: false, brake: speed > 30, left: false, right: false };
  const ux = dx / dist;
  const uy = dy / dist;
  /** Velocity toward the target; negative means flying away from it. */
  const toward = ship.vx * ux + ship.vy * uy;
  const wantAngle = Math.atan2(dy, dx);
  const diff = wrapAngle(wantAngle - ship.angle);
  const controls = { thrust: false, brake: false, left: diff < -0.08, right: diff > 0.08 };
  const desiredSpeed = Math.min(320, 60 + dist * 0.5);
  if (toward < -40 && speed > 60) {
    controls.brake = true;
  } else if (speed > desiredSpeed + 30) {
    controls.brake = true;
  } else if (Math.abs(diff) < 0.6) {
    controls.thrust = true;
  }
  return controls;
}

/** One simulated step with the given controls (or the autopilot's, when null). */
function simStep(world, controls) {
  if (world.channel) controls = { thrust: false, brake: false, left: false, right: false };
  stepShip(world, controls, SAMPLE);
  stepPlanets(world, SAMPLE);
  stepAsteroids(world, SAMPLE);
  stepParticles(world, SAMPLE);
  stepChannel(world, SAMPLE);
  world.time += SAMPLE;
  world.timeLeft -= SAMPLE;
}

/** Fly until the ship is within `range` of the live target, or `maxSeconds` pass. */
function flyTo(world, getTarget, range, maxSeconds) {
  const steps = Math.floor(maxSeconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const target = getTarget();
    const d = distance(world.ship.x, world.ship.y, target.x, target.y);
    if (d <= range) return true;
    simStep(world, steerToward(world, target.x, target.y));
  }
  const target = getTarget();
  return distance(world.ship.x, world.ship.y, target.x, target.y) <= range;
}

/** Fly to a planet and finish scanning it. */
function scanPlanet(world, planet) {
  if (!flyTo(world, () => planet, planet.radius + SCAN.range - 20, 90)) return false;
  if (!tryStartScan(world)) return false;
  for (let i = 0; i < 8 / SAMPLE && world.channel; i += 1) simStep(world, null);
  return planet.scanned;
}

/** Fly to a planet and finish harvesting it. */
function harvestPlanet(world, planet) {
  if (!flyTo(world, () => planet, planet.radius + 50, 90)) return false;
  if (!tryStartHarvest(world)) return false;
  for (let i = 0; i < 8 / SAMPLE && world.channel; i += 1) simStep(world, null);
  return planet.harvested;
}

/** Fly home, dock and refuel. */
function dockAndRefuel(world) {
  if (!flyTo(world, () => world.station, 70, 120)) return false;
  if (!tryStartDock(world)) return false;
  for (let i = 0; i < 8 / SAMPLE && world.channel; i += 1) simStep(world, null);
  return world.fuel > 90;
}

/** Begin a staged scene: launch the survey from the station. */
function beginScene(world) {
  world.screen = SCREEN_PLAY;
  addLog(world, 'Survey launched from Harbor Station. Chart the seven planets of Vela.');
}

function byName(world, name) {
  return world.planets.find((p) => p.name === name);
}

/**
 * Set `world` to the named scene (cover, scan, discovery or complete; any other
 * name is the title) and return the screen to draw over it.
 */
export function stageShot(name, world, seed) {
  if (name === 'cover') {
    beginScene(world);
    scanPlanet(world, byName(world, 'Keth'));
    scanPlanet(world, byName(world, 'Mirell'));
    // Mid-flight to Voss, engine burning, two discoveries already in the log.
    const voss = byName(world, 'Voss');
    flyTo(world, () => voss, voss.radius + 260, 60);
    for (let i = 0; i < 12; i += 1) {
      simStep(world, { thrust: true, brake: false, left: false, right: false });
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'scan') {
    beginScene(world);
    scanPlanet(world, byName(world, 'Keth'));
    const mirell = byName(world, 'Mirell');
    flyTo(world, () => mirell, mirell.radius + SCAN.range - 30, 90);
    tryStartScan(world);
    // Stop the channel just past halfway: the scan ring and progress bar read.
    for (let i = 0; i < 0.9 / SAMPLE && world.channel; i += 1) simStep(world, null);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'discovery') {
    beginScene(world);
    scanPlanet(world, byName(world, 'Keth'));
    scanPlanet(world, byName(world, 'Mirell'));
    scanPlanet(world, byName(world, 'Voss'));
    scanPlanet(world, byName(world, 'Ilyra'));
    // The fourth chart reveals the wreck; fly out and recover its signal.
    flyTo(world, () => world.wreck, world.wreck.radius + 60, 120);
    tryStartScan(world);
    for (let i = 0; i < 8 / SAMPLE && world.channel; i += 1) simStep(world, null);
    // Drift during the channel can carry the ship off; close back in so the
    // wreck sits in frame beside the ship for the shot.
    flyTo(world, () => world.wreck, world.wreck.radius + 130, 20);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'complete') {
    beginScene(world);
    scanPlanet(world, byName(world, 'Keth'));
    harvestPlanet(world, byName(world, 'Keth'));
    scanPlanet(world, byName(world, 'Mirell'));
    dockAndRefuel(world);
    scanPlanet(world, byName(world, 'Voss'));
    scanPlanet(world, byName(world, 'Ilyra'));
    harvestPlanet(world, byName(world, 'Ilyra'));
    scanPlanet(world, byName(world, 'Nerun'));
    scanPlanet(world, byName(world, 'Solace'));
    dockAndRefuel(world);
    scanPlanet(world, byName(world, 'Tarn'));
    flyTo(world, () => world.wreck, world.wreck.radius + 60, 120);
    tryStartScan(world);
    for (let i = 0; i < 8 / SAMPLE && world.channel; i += 1) simStep(world, null);
    // Bring the archive home.
    dockAndRefuel(world);
    if (world.winStats) {
      world.screen = SCREEN_WIN;
      return { screen: SCREEN_WIN };
    }
    return { screen: SCREEN_PLAY };
  }
  return { screen: SCREEN_PLAY };
}
