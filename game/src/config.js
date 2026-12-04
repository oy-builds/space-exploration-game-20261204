// VELA SURVEY — every tuning number, colour and world fact in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size. Distances are in the same
// units as the canvas: the star system is a disc of radius 2400 around (0, 0)
// and the camera follows the ship.

export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Mission clock: 8 minutes of real play before the survey window closes. */
export const MISSION_SECONDS = 480;

export const SHIP = {
  radius: 14,
  /** Acceleration while the main engine burns, px/s^2. */
  thrust: 260,
  /** Acceleration of the retro brake, px/s^2. */
  brake: 320,
  /** Turn rate, radians per second. */
  turn: 3.4,
  /** Top speed the autopilot and the HUD treat as cruise. */
  cruiseSpeed: 300,
  maxSpeed: 420,
};

export const FUEL = {
  max: 100,
  start: 100,
  /** Fuel burned per second of full thrust. */
  fuelPerSecond: 1.6,
  /** Fuel a scan channel costs. */
  scanCost: 2,
  /** Fuel a harvest channel costs. */
  harvestCost: 4,
  /** Fuel per second the solar scoop returns near the star. */
  scoopPerSecond: 3,
  /** Distance from the star's centre inside which the scoop works. */
  scoopRadius: 520,
};

export const SCAN = {
  /** How close the ship must be to a body's edge to scan it. */
  range: 90,
  /** Seconds a scan channel takes. */
  channelSeconds: 1.6,
};

export const HARVEST = {
  range: 70,
  channelSeconds: 2.2,
};

export const STATION = {
  /** Distance from the station's centre inside which docking works. */
  dockRadius: 90,
  /** Seconds a refuel takes. */
  refuelSeconds: 2.5,
};

export const HULL = { max: 100, asteroidHit: 11 };

/** The star system, laid out by hand so the route is a real decision: the near
 *  planets are cheap to reach and poor, the far ones rich, and the wreck sits
 *  beyond them all. Angles are radians; orbit radius is px from the star. */
export const STAR = { x: 0, y: 0, radius: 110 };

export const STATION_DEF = { name: 'Harbor Station', angle: 0.6, orbit: 340, radius: 26 };

export const PLANETS = [
  { name: 'Keth',    orbit: 560,  angle: 1.9,  radius: 42, colour: '#c96b3a', ring: false, resource: 'Ferrite ore',    value: 120, blurb: 'Rust-red dunes. Ferrite veins run just under the dust.' },
  { name: 'Mirell',  orbit: 760,  angle: 4.4,  radius: 54, colour: '#4fae8d', ring: false, resource: 'Water ice',      value: 180, blurb: 'A green ocean world. Its ice caps are worth a fortune back home.' },
  { name: 'Voss',    orbit: 980,  angle: 2.7,  radius: 38, colour: '#8d7fc9', ring: true,  resource: 'Xenocrystal',    value: 320, blurb: 'Ringed and violet. Crystals grow in its storm bands.' },
  { name: 'Ilyra',   orbit: 1220, angle: 5.6,  radius: 62, colour: '#d8b45a', ring: false, resource: 'Helium-3',       value: 260, blurb: 'A banded gas giant. Skim helium-3 from its upper clouds.' },
  { name: 'Nerun',   orbit: 1480, angle: 0.3,  radius: 30, colour: '#7fb3d8', ring: false, resource: 'Ancient relic',   value: 500, blurb: 'A frozen moon with ruins no chart has ever named.' },
  { name: 'Solace',  orbit: 1720, angle: 3.8,  radius: 48, colour: '#e08a9a', ring: true,  resource: 'Plasma coral',   value: 420, blurb: 'Pink reefs glow under a thin sea. Nobody has harvested here.' },
  { name: 'Tarn',    orbit: 2050, angle: 5.0,  radius: 34, colour: '#9aa5b1', ring: false, resource: 'Dark matter ore', value: 650, blurb: 'The far rock. Its ore hums when the ship gets close.' },
];

/** The derelict that only shows itself once the survey is half done. */
export const WRECK = { name: 'Wreck of the Astraea', orbit: 2250, angle: 1.2, radius: 30 };

/** Drifting rock hazards between the orbits. */
export const ASTEROIDS = { count: 20, minOrbit: 480, maxOrbit: 2300, minRadius: 9, maxRadius: 22 };

export const COLOURS = {
  space: '#05070f',
  star: '#ffd27a',
  starCore: '#fff3c4',
  hudPanel: 'rgba(8, 16, 28, 0.82)',
  hudBorder: '#2e5a7a',
  hudText: '#cfe8ff',
  hudDim: '#7fa8c9',
  hudWarn: '#ffb454',
  hudDanger: '#ff6b5e',
  hudGood: '#7fe0a8',
  logText: '#b8d4ea',
  waypoint: '#7fe0a8',
  scanRing: '#7fe0ff',
  thrust: '#ffb454',
  exhaust: '#ff8a3d',
};

export const KEYS = {
  thrust: ['KeyW', 'ArrowUp'],
  brake: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  scan: ['KeyE'],
  harvest: ['KeyH'],
  dock: ['KeyR'],
  pause: ['KeyP', 'Escape'],
  confirm: ['Enter', 'Space'],
};
