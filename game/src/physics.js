// Ship physics: thrust and drift you can see. The ship has real velocity —
// thrust adds to it, nothing damps it except the retro brake — so a route is a
// decision: burn too hard and you overshoot the planet, brake too late and you
// pay for it in fuel. Asteroids drift and bounce the ship; the star's heat
// slowly refills the tanks when you skim close.
import { FUEL, HULL, SHIP, STAR, STEP } from './config.js';
import { addLog, distance, EVENT_HIT, showBanner } from './world.js';

/** Wrap an angle to (-PI, PI]. */
export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a <= -Math.PI) a += Math.PI * 2;
  return a;
}

/** Steer the ship for one fixed step from `input` ({ thrust, brake, left, right }). */
export function stepShip(world, input, dt) {
  const ship = world.ship;
  ship.thrusting = false;
  ship.braking = false;
  if (input.left) ship.angle -= SHIP.turn * dt;
  if (input.right) ship.angle += SHIP.turn * dt;

  if (input.thrust && world.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
    world.fuel = Math.max(0, world.fuel - FUEL.fuelPerSecond * dt);
    ship.thrusting = true;
    spawnExhaust(world);
  }
  if (input.brake) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 1) {
      const nx = ship.vx / speed;
      const ny = ship.vy / speed;
      const decel = Math.min(speed, SHIP.brake * dt);
      ship.vx -= nx * decel;
      ship.vy -= ny * decel;
      ship.braking = true;
    }
  }
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Solar scoop: skimming the star refills the tanks, slowly.
  const starDist = distance(ship.x, ship.y, STAR.x, STAR.y);
  if (starDist < FUEL.scoopRadius + STAR.radius && world.fuel < FUEL.max) {
    world.fuel = Math.min(FUEL.max, world.fuel + FUEL.scoopPerSecond * dt);
  }
  // Too close to the star burns the hull.
  if (starDist < STAR.radius + 24) {
    world.hull = Math.max(0, world.hull - 22 * dt);
    if (world.hull <= 0) return EVENT_HIT;
  }
  return 0;
}

/** Drift the asteroids and bounce the ship off any it hits. */
export function stepAsteroids(world, dt) {
  let events = 0;
  const ship = world.ship;
  for (const rock of world.asteroids) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.angle += rock.spin * dt;
    const d = distance(ship.x, ship.y, rock.x, rock.y);
    if (d < rock.radius + SHIP.radius) {
      // Push the ship out and bounce it away, then dent the hull.
      const nx = (ship.x - rock.x) / (d || 1);
      const ny = (ship.y - rock.y) / (d || 1);
      ship.x = rock.x + nx * (rock.radius + SHIP.radius + 1);
      ship.y = rock.y + ny * (rock.radius + SHIP.radius + 1);
      const along = ship.vx * nx + ship.vy * ny;
      if (along < 0) {
        ship.vx -= 1.7 * along * nx;
        ship.vy -= 1.7 * along * ny;
      }
      world.hull = Math.max(0, world.hull - HULL.asteroidHit);
      addLog(world, `Hull hit — asteroid impact, integrity ${Math.round(world.hull)}%.`);
      showBanner(world, 'HULL IMPACT', `Integrity ${Math.round(world.hull)}% — steer clear of the belt`, 2.5);
      spawnImpact(world, rock.x, rock.y);
      // Shove the rock aside so the same hit does not repeat next step.
      rock.vx += nx * 30;
      rock.vy += ny * 30;
      events |= EVENT_HIT;
    }
  }
  return events;
}

/** Drift the planets slowly along their orbits. */
export function stepPlanets(world, dt) {
  for (const planet of world.planets) {
    planet.angle += planet.drift * dt;
    planet.x = Math.cos(planet.angle) * planet.orbit;
    planet.y = Math.sin(planet.angle) * planet.orbit;
  }
}

/** Fade and move the exhaust and impact particles. */
export function stepParticles(world, dt) {
  for (const p of world.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  if (world.particles.length > 400) world.particles.length = 400;
}

function spawnExhaust(world) {
  const ship = world.ship;
  const back = ship.angle + Math.PI;
  world.particles.push({
    x: ship.x + Math.cos(back) * 16,
    y: ship.y + Math.sin(back) * 16,
    vx: Math.cos(back) * 90 + (Math.random() - 0.5) * 40,
    vy: Math.sin(back) * 90 + (Math.random() - 0.5) * 40,
    life: 0.45,
    maxLife: 0.45,
    size: 3.5,
    colour: '#ffb454',
    kind: 'exhaust',
  });
}

function spawnImpact(world, x, y) {
  for (let i = 0; i < 14; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const sp = 60 + Math.random() * 140;
    world.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 0.6,
      maxLife: 0.6,
      size: 2.5,
      colour: '#ff8a6b',
      kind: 'spark',
    });
  }
}
