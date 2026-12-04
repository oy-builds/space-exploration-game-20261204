// Scan, harvest, dock and the signal: the verbs that move the survey forward.
// A scan charts a planet and writes what it found into the log; a harvest
// turns a charted planet into credits; docking at Harbor Station refuels the
// ship and, once the signal is recovered, completes the mission. Each is a
// channel — hold still and let it finish — so the player commits time and fuel
// to every choice.
import {
  FUEL, HARVEST, SCAN, STATION, WRECK,
} from './config.js';
import {
  addLog, distance, EVENT_DOCKED, EVENT_HARVESTED, EVENT_SCANNED, EVENT_SIGNAL, EVENT_WIN,
  missionComplete, nearStation, nearWreck, nearestPlanetInRange, scannedCount, showBanner,
  SIGNAL_AFTER_SCANS,
} from './world.js';

/** Start a scan channel on the nearest scannable body, if there is one. */
export function tryStartScan(world) {
  if (world.channel) return false;
  const planet = nearestPlanetInRange(world, SCAN.range);
  if (planet && !planet.scanned) {
    world.channel = { kind: 'scan', target: planet, done: 0, total: SCAN.channelSeconds };
    return true;
  }
  if (world.wreck.revealed && !world.wreck.recovered && nearWreck(world)) {
    world.channel = { kind: 'signal', target: world.wreck, done: 0, total: SCAN.channelSeconds + 0.8 };
    return true;
  }
  return false;
}

/** Start a harvest channel on the nearest charted, unharvested planet. */
export function tryStartHarvest(world) {
  if (world.channel) return false;
  const planet = nearestPlanetInRange(world, HARVEST.range);
  if (planet && planet.scanned && !planet.harvested) {
    world.channel = { kind: 'harvest', target: planet, done: 0, total: HARVEST.channelSeconds };
    return true;
  }
  return false;
}

/** Start a refuel channel at the station. */
export function tryStartDock(world) {
  if (world.channel) return false;
  if (!nearStation(world)) return false;
  world.channel = { kind: 'dock', target: world.station, done: 0, total: STATION.refuelSeconds };
  return true;
}

/** Advance the channel in progress; returns events when one finishes. */
export function stepChannel(world, dt) {
  const channel = world.channel;
  if (!channel) return 0;
  channel.done += dt;
  if (channel.done < channel.total) return 0;
  world.channel = null;
  if (channel.kind === 'scan') return finishScan(world, channel.target);
  if (channel.kind === 'harvest') return finishHarvest(world, channel.target);
  if (channel.kind === 'signal') return finishSignal(world);
  if (channel.kind === 'dock') return finishDock(world);
  return 0;
}

function finishScan(world, planet) {
  planet.scanned = true;
  world.scans += 1;
  world.fuel = Math.max(0, world.fuel - FUEL.scanCost);
  addLog(world, `${planet.name} charted — ${planet.resource} detected. ${planet.blurb}`);
  showBanner(world, `${planet.name.toUpperCase()} CHARTED`, `${planet.resource} · worth ${planet.value} credits`, 3);
  let events = EVENT_SCANNED;
  if (scannedCount(world) === SIGNAL_AFTER_SCANS && !world.wreck.revealed) {
    world.wreck.revealed = true;
    addLog(world, `SIGNAL — a repeating beacon from beyond ${'Tarn'}'s orbit. Something is out there.`);
    showBanner(world, 'SIGNAL DETECTED', `A beacon from the ${WRECK.name} — fly out and scan it`, 4);
    events |= EVENT_SIGNAL;
  }
  return events;
}

function finishHarvest(world, planet) {
  planet.harvested = true;
  world.harvests += 1;
  world.credits += planet.value;
  world.fuel = Math.max(0, world.fuel - FUEL.harvestCost);
  addLog(world, `Harvested ${planet.value} credits of ${planet.resource} from ${planet.name}. Balance ${world.credits}.`);
  showBanner(world, `+${planet.value} CREDITS`, `${planet.resource} secured from ${planet.name}`, 2.5);
  return EVENT_HARVESTED;
}

function finishSignal(world) {
  world.wreck.recovered = true;
  world.credits += 800;
  addLog(world, `SIGNAL RECOVERED — the ${WRECK.name} holds the lost survey archive. +800 credits. Return to Harbor Station.`);
  showBanner(world, 'THE ASTRAEA ARCHIVE', 'Lost survey data recovered · +800 credits · return home', 4);
  return EVENT_SIGNAL;
}

function finishDock(world) {
  world.fuel = FUEL.max;
  addLog(world, `Docked at ${world.station.name} — tanks refilled to ${FUEL.max}%.`);
  if (missionComplete(world)) {
    world.winStats = {
      credits: world.credits,
      scans: world.scans,
      harvests: world.harvests,
      timeLeft: Math.max(0, Math.floor(world.timeLeft)),
    };
    return EVENT_DOCKED | EVENT_WIN;
  }
  showBanner(world, 'REFUELLED', `Tanks at ${FUEL.max}% — the survey continues`, 2.5);
  return EVENT_DOCKED;
}

/** The nearest body the player could act on right now, for the HUD prompt. */
export function actionPrompt(world) {
  if (world.channel) {
    const names = { scan: 'SCANNING', harvest: 'HARVESTING', signal: 'RECOVERING SIGNAL', dock: 'REFUELLING' };
    return names[world.channel.kind] || 'WORKING';
  }
  const planet = nearestPlanetInRange(world, SCAN.range);
  if (planet && !planet.scanned) return `SCAN ${planet.name.toUpperCase()}  [E]`;
  if (planet && planet.scanned && !planet.harvested && distance(world.ship.x, world.ship.y, planet.x, planet.y) - planet.radius < HARVEST.range) {
    return `HARVEST ${planet.resource.toUpperCase()}  [H]`;
  }
  if (nearWreck(world)) return `SCAN THE WRECK  [E]`;
  if (nearStation(world)) return `DOCK & REFUEL  [R]`;
  return null;
}
