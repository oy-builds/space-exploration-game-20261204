// VELA SURVEY — the loop and the rules that hold it together. Fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints
// what is there. The game moves between five screens: title, play, paused,
// mission over and mission complete.
//
// ?seed=N fixes the system's layout. ?shot=cover|scan|discovery|complete (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.
import { KEYS, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN,
  createWorld, EVENT_HIT, EVENT_SCANNED, EVENT_SIGNAL, EVENT_WIN,
  addLog, resetShip,
} from './world.js';
import { createInput, keyPressed, readShipControls } from './input.js';
import { stepAsteroids, stepParticles, stepPlanets, stepShip, wrapAngle } from './physics.js';
import { stepChannel as runChannel, tryStartDock, tryStartHarvest, tryStartScan } from './scan.js';
import { createAudio } from './audio.js';
import { actionButtonRect, createRenderer } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
/** Seconds between low-fuel alarm bleeps. */
const FUEL_ALARM_EVERY = 5;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
// Debug handle for screenshot staging and play-testing (read-only state probe).
window.__world = world;
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const audio = createAudio();

/** The waypoint autopilot: steer and burn toward the waypoint, brake on arrival
 *  or when the ship is flying the wrong way (an asteroid bounce can do that). */
function autopilotInput(world) {
  const ship = world.ship;
  const wp = world.waypoint;
  if (!wp) return { thrust: false, brake: false, left: false, right: false };
  const dx = wp.x - ship.x;
  const dy = wp.y - ship.y;
  const dist = Math.hypot(dx, dy);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (dist < 30) {
    world.waypoint = null;
    return { thrust: false, brake: speed > 30, left: false, right: false };
  }
  const ux = dx / dist;
  const uy = dy / dist;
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

/** One fixed step of play: controls, physics, channels, clock, win/lose. */
function stepPlay(dt) {
  const keys = readShipControls(input);
  const controls = world.waypoint && !keys.thrust && !keys.left && !keys.right
    ? autopilotInput(world)
    : keys;
  if (world.channel) {
    // A channel holds the ship still: no thrust while scanning, harvesting or docking.
    controls.thrust = false;
    controls.brake = false;
  }
  const events = stepShip(world, controls, dt);
  stepPlanets(world, dt);
  const hitEvents = stepAsteroids(world, dt);
  stepParticles(world, dt);
  const channelEvents = runChannel(world, dt);
  world.time += dt;
  world.timeLeft -= dt;

  if (controls.thrust) audio.startThrust();
  else audio.stopThrust();

  if (channelEvents & EVENT_SCANNED) audio.discovery();
  if (channelEvents & EVENT_SIGNAL) audio.discovery();
  if ((events | hitEvents) & EVENT_HIT) audio.hit();
  if (channelEvents & EVENT_WIN) {
    audio.win();
    world.screen = SCREEN_WIN;
    return;
  }
  if (world.hull <= 0) {
    endMission('The Kestrel broke apart in the asteroid belt.');
    return;
  }
  if (world.fuel <= 0 && Math.hypot(world.ship.vx, world.ship.vy) < 5) {
    endMission('Out of fuel, adrift between the stars.');
    return;
  }
  if (world.timeLeft <= 0) {
    endMission('The survey window closed with the system half-charted.');
    return;
  }
  if (world.fuel < 20 && world.time - world.fuelWarnAt > FUEL_ALARM_EVERY) {
    world.fuelWarnAt = world.time;
    audio.alarm();
  }
  updateStatus();
}

function endMission(reason) {
  world.overReason = reason;
  world.screen = SCREEN_OVER;
  audio.stopThrust();
  audio.lose();
}

function updateStatus() {
  const scanned = world.planets.filter((p) => p.scanned).length;
  status.textContent = `Fuel ${Math.round(world.fuel)} percent, ${world.credits} credits, `
    + `${scanned} of ${world.planets.length} planets charted, `
    + `${Math.max(0, Math.ceil(world.timeLeft))} seconds left. ${world.log[0] ? world.log[0].text : ''}`;
}

/** Start a fresh survey from the title screen. */
function launch() {
  audio.unlock();
  const fresh = createWorld(createRandom(seed));
  Object.assign(world, fresh);
  resetShip(world);
  world.screen = SCREEN_PLAY;
  addLog(world, 'Survey launched from Harbor Station. Chart the seven planets of Vela.');
  updateStatus();
}

/** Handle clicks: the action button acts, anywhere else sets a waypoint. */
function handleClicks() {
  while (input.clicks.length > 0) {
    const click = input.clicks.shift();
    audio.unlock();
    if (world.screen === SCREEN_TITLE) {
      launch();
      continue;
    }
    if (world.screen === SCREEN_PAUSED) {
      world.screen = SCREEN_PLAY;
      continue;
    }
    if (world.screen === SCREEN_OVER || world.screen === SCREEN_WIN) {
      launch();
      continue;
    }
    const rect = actionButtonRect();
    if (click.x >= rect.x && click.x <= rect.x + rect.w && click.y >= rect.y && click.y <= rect.y + rect.h) {
      runAction();
      continue;
    }
    // Click on open space: convert the screen point to world coordinates
    // through the same clamped camera the renderer uses.
    const camX = Math.max(-2400, Math.min(2400, world.ship.x));
    const camY = Math.max(-2400, Math.min(2400, world.ship.y));
    world.waypoint = {
      x: camX + (click.x - 640),
      y: camY + (click.y - 360),
    };
  }
}

/** The action the HUD offers right now: scan, harvest or dock. */
function runAction() {
  if (world.channel) return;
  if (tryStartScan(world)) {
    audio.scanPing();
    return;
  }
  if (tryStartHarvest(world)) {
    audio.harvest();
    return;
  }
  if (tryStartDock(world)) {
    audio.dock();
  }
}

/** One key's own action, so E scans, H harvests and R docks. */
function runKeyAction(kind) {
  if (world.channel) return;
  if (kind === 'scan' && tryStartScan(world)) audio.scanPing();
  if (kind === 'harvest' && tryStartHarvest(world)) audio.harvest();
  if (kind === 'dock' && tryStartDock(world)) audio.dock();
}

/** One frame: input, then fixed steps, then paint. */
let last = performance.now();
function frame(now) {
  const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
  last = now;
  handleClicks();

  if (world.screen === SCREEN_TITLE) {
    world.time += elapsed;
    if (keyPressed(input, KEYS.confirm)) launch();
  } else if (world.screen === SCREEN_PLAY) {
    if (keyPressed(input, KEYS.pause)) {
      world.screen = SCREEN_PAUSED;
      audio.stopThrust();
    } else {
      if (keyPressed(input, KEYS.scan)) runKeyAction('scan');
      if (keyPressed(input, KEYS.harvest)) runKeyAction('harvest');
      if (keyPressed(input, KEYS.dock)) runKeyAction('dock');
      let remaining = elapsed;
      while (remaining > 0 && world.screen === SCREEN_PLAY) {
        const dt = Math.min(STEP, remaining);
        stepPlay(dt);
        remaining -= dt;
      }
    }
  } else if (world.screen === SCREEN_PAUSED) {
    if (keyPressed(input, KEYS.pause) || keyPressed(input, KEYS.confirm)) world.screen = SCREEN_PLAY;
  } else if (world.screen === SCREEN_OVER || world.screen === SCREEN_WIN) {
    if (keyPressed(input, KEYS.confirm) || keyPressed(input, ['KeyR'])) launch();
  }

  renderer.draw(world, input);
  requestAnimationFrame(frame);
}

if (shot) {
  // A staged screenshot: play the real rules forward, paint, and signal readiness.
  const staged = stageShot(shot, world, seed);
  world.screen = staged.screen;
  renderer.draw(world, input);
  renderer.draw(world, input);
  window.__shotReady = true;
  window.__shotInfo = {
    shot,
    screen: world.screen,
    scans: world.scans,
    harvests: world.harvests,
    credits: world.credits,
    fuel: Math.round(world.fuel),
    hull: Math.round(world.hull),
    timeLeft: Math.round(world.timeLeft),
    wreckRevealed: world.wreck.revealed,
    wreckRecovered: world.wreck.recovered,
    log: world.log.slice(0, 3).map((entry) => entry.text),
  };
  updateStatus();
} else {
  requestAnimationFrame(frame);
}
