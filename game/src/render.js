// Everything the player sees: the star system, the ship, and the HUD. The
// camera follows the ship across a 4800-wide system; the HUD is drawn in
// screen space on top. Screens: title, play, paused, mission over, mission
// complete. All drawing is plain canvas 2D, no images, no fonts from the net.
import { COLOURS, PLANETS, STAR, VIEW } from './config.js';
import {
  SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN,
} from './world.js';
import { actionPrompt } from './scan.js';

export { SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN };

/** The action button's rect in logical coordinates (input tests clicks against it). */
export function actionButtonRect() {
  return { x: VIEW.width / 2 - 140, y: VIEW.height - 66, w: 280, h: 42 };
}

/** Create the renderer for `canvas`; call draw(world, input) every frame. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
    offsetX = (canvas.width - VIEW.width * scale) / 2;
    offsetY = (canvas.height - VIEW.height * scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  function draw(world, input) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = COLOURS.space;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (world.screen === SCREEN_TITLE) {
      drawTitle(world);
      return;
    }
    const cam = cameraFor(world);
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    ctx.save();
    ctx.translate(VIEW.width / 2 - cam.x, VIEW.height / 2 - cam.y);
    drawSystem(world, cam);
    ctx.restore();
    drawHud(world, input);
    if (world.screen === SCREEN_PAUSED) drawPaused();
    if (world.screen === SCREEN_OVER) drawOver(world);
    if (world.screen === SCREEN_WIN) drawWin(world);
  }

  /** Camera centre in world coordinates, clamped to the system disc. */
  function cameraFor(world) {
    const ship = world.ship;
    const half = 2400;
    return {
      x: Math.max(-half, Math.min(half, ship.x)),
      y: Math.max(-half, Math.min(half, ship.y)),
    };
  }

  function drawSystem(world, cam) {
    drawStars(world, cam);
    drawStar();
    drawOrbits(world);
    drawStation(world);
    drawPlanets(world);
    if (world.wreck.revealed) drawWreck(world);
    drawAsteroids(world);
    drawWaypoint(world);
    drawShip(world);
    drawParticles(world);
    drawScanChannel(world);
  }

  function drawStars(world, cam) {
    for (const star of world.stars) {
      const sx = star.x - cam.x * star.layer * 0.4;
      const sy = star.y - cam.y * star.layer * 0.4;
      const tw = 0.6 + 0.4 * Math.sin(world.time * 1.7 + star.twinkle);
      ctx.globalAlpha = tw;
      ctx.fillStyle = '#dfeaff';
      ctx.fillRect(sx, sy, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawStar() {
    const glow = ctx.createRadialGradient(STAR.x, STAR.y, 10, STAR.x, STAR.y, 320);
    glow.addColorStop(0, 'rgba(255, 210, 122, 0.55)');
    glow.addColorStop(0.4, 'rgba(255, 170, 80, 0.14)');
    glow.addColorStop(1, 'rgba(255, 170, 80, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(STAR.x, STAR.y, 320, 0, Math.PI * 2);
    ctx.fill();
    const core = ctx.createRadialGradient(STAR.x - 20, STAR.y - 20, 8, STAR.x, STAR.y, STAR.radius);
    core.addColorStop(0, COLOURS.starCore);
    core.addColorStop(1, COLOURS.star);
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(STAR.x, STAR.y, STAR.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff8e0';
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('VELA PRIME', STAR.x, STAR.y + STAR.radius + 22);
  }

  function drawOrbits(world) {
    ctx.strokeStyle = 'rgba(127, 168, 201, 0.16)';
    ctx.lineWidth = 1;
    for (const planet of world.planets) {
      ctx.beginPath();
      ctx.arc(0, 0, planet.orbit, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawStation(world) {
    const s = world.station;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.strokeStyle = '#8fd0ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, s.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#12344d';
    ctx.beginPath();
    ctx.arc(0, 0, s.radius - 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8fd0ff';
    ctx.fillRect(-4, -4, 8, 8);
    ctx.restore();
    ctx.fillStyle = '#8fd0ff';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('HARBOR STATION', s.x, s.y - s.radius - 10);
    ctx.fillStyle = COLOURS.hudDim;
    ctx.font = '12px monospace';
    ctx.fillText('dock & refuel [R]', s.x, s.y + s.radius + 18);
  }

  function drawPlanets(world) {
    for (const planet of world.planets) {
      ctx.save();
      ctx.translate(planet.x, planet.y);
      if (planet.ring) {
        ctx.strokeStyle = 'rgba(220, 220, 240, 0.5)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(0, 0, planet.radius * 1.7, planet.radius * 0.45, -0.4, 0, Math.PI * 2);
        ctx.stroke();
      }
      const grad = ctx.createRadialGradient(-planet.radius * 0.35, -planet.radius * 0.35, 4, 0, 0, planet.radius);
      grad.addColorStop(0, lighten(planet.colour));
      grad.addColorStop(1, planet.colour);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, planet.radius, 0, Math.PI * 2);
      ctx.fill();
      // Surface mottling so each world reads as a place, not a ball.
      ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
      ctx.beginPath();
      ctx.arc(planet.radius * 0.3, planet.radius * 0.2, planet.radius * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-planet.radius * 0.35, planet.radius * 0.3, planet.radius * 0.22, 0, Math.PI * 2);
      ctx.fill();
      if (!planet.scanned) {
        ctx.strokeStyle = 'rgba(255, 180, 84, 0.8)';
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, planet.radius + 12, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (!planet.harvested) {
        ctx.strokeStyle = 'rgba(127, 224, 168, 0.7)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, planet.radius + 8, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = planet.scanned ? '#e8f4ff' : '#ffd9a0';
      ctx.font = 'bold 15px monospace';
      ctx.textAlign = 'center';
      const label = planet.scanned ? `${planet.name} · ${planet.resource}` : `${planet.name} · ?`;
      ctx.fillText(label, planet.x, planet.y - planet.radius - 12);
    }
  }

  function drawWreck(world) {
    const w = world.wreck;
    ctx.save();
    ctx.translate(w.x, w.y);
    ctx.strokeStyle = '#ff9ad5';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, w.radius + 10 + 4 * Math.sin(world.time * 3), 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#3a2a3a';
    ctx.beginPath();
    ctx.moveTo(-w.radius, 0);
    ctx.lineTo(w.radius * 0.6, -w.radius * 0.5);
    ctx.lineTo(w.radius, 0);
    ctx.lineTo(w.radius * 0.6, w.radius * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ff9ad5';
    ctx.fillRect(-4, -3, 8, 6);
    ctx.restore();
    ctx.fillStyle = '#ffb7e2';
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(w.recovered ? 'ASTRAEA — archive recovered' : 'WRECK OF THE ASTRAEA — scan it [E]', w.x, w.y - w.radius - 14);
  }

  function drawAsteroids(world) {
    for (const rock of world.asteroids) {
      ctx.save();
      ctx.translate(rock.x, rock.y);
      ctx.rotate(rock.angle);
      ctx.fillStyle = `rgba(150, 150, 165, ${rock.shade})`;
      ctx.beginPath();
      ctx.moveTo(-rock.radius, -rock.radius * 0.4);
      ctx.lineTo(-rock.radius * 0.3, -rock.radius);
      ctx.lineTo(rock.radius * 0.8, -rock.radius * 0.5);
      ctx.lineTo(rock.radius, rock.radius * 0.5);
      ctx.lineTo(rock.radius * 0.2, rock.radius);
      ctx.lineTo(-rock.radius * 0.7, rock.radius * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawWaypoint(world) {
    if (!world.waypoint) return;
    const wp = world.waypoint;
    ctx.strokeStyle = COLOURS.waypoint;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(world.ship.x, world.ship.y);
    ctx.lineTo(wp.x, wp.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(wp.x, wp.y, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(wp.x - 14, wp.y);
    ctx.lineTo(wp.x + 14, wp.y);
    ctx.moveTo(wp.x, wp.y - 14);
    ctx.lineTo(wp.x, wp.y + 14);
    ctx.stroke();
  }

  function drawShip(world) {
    const ship = world.ship;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);
    if (ship.thrusting) {
      const flick = 18 + Math.random() * 10;
      const flame = ctx.createLinearGradient(-14, 0, -14 - flick - 12, 0);
      flame.addColorStop(0, '#fff3c4');
      flame.addColorStop(0.5, COLOURS.thrust);
      flame.addColorStop(1, 'rgba(255, 138, 61, 0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-12, -6);
      ctx.lineTo(-14 - flick - 10, 0);
      ctx.lineTo(-12, 6);
      ctx.closePath();
      ctx.fill();
    }
    // The Kestrel: a dart hull with swept wings and a cyan canopy.
    ctx.fillStyle = '#dfe9f5';
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-12, -11);
    ctx.lineTo(-7, -4);
    ctx.lineTo(-7, 4);
    ctx.lineTo(-12, 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2e5a7a';
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(2, -4);
    ctx.lineTo(2, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7fe0ff';
    ctx.beginPath();
    ctx.arc(6, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Ship label and velocity ribbon.
    ctx.fillStyle = '#e8f4ff';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('KESTREL', ship.x, ship.y - 26);
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 40) {
      ctx.strokeStyle = 'rgba(127, 224, 255, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ship.x, ship.y);
      ctx.lineTo(ship.x - (ship.vx / speed) * 34, ship.y - (ship.vy / speed) * 34);
      ctx.stroke();
    }
  }

  function drawParticles(world) {
    for (const p of world.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawScanChannel(world) {
    const channel = world.channel;
    if (!channel) return;
    const target = channel.target;
    const progress = channel.done / channel.total;
    ctx.strokeStyle = COLOURS.scanRing;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(target.x, target.y, (target.radius || 26) + 18 + progress * 14, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = COLOURS.scanRing;
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(progress * 100)}%`, target.x, target.y - (target.radius || 26) - 24);
  }

  // ---- HUD, drawn in screen space ----

  function drawHud(world, input) {
    drawTopBar(world);
    drawObjective(world);
    drawLog(world);
    drawMinimap(world);
    drawActionButton(world, input);
    drawBanner(world);
    drawFuelWarning(world);
  }

  function drawTopBar(world) {
    ctx.fillStyle = COLOURS.hudPanel;
    ctx.strokeStyle = COLOURS.hudBorder;
    ctx.lineWidth = 1;
    roundRect(12, 10, 470, 58, 8);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = COLOURS.hudText;
    ctx.font = 'bold 17px monospace';
    ctx.fillText('VELA SURVEY', 26, 34);
    ctx.fillStyle = COLOURS.hudDim;
    ctx.font = '12px monospace';
    ctx.fillText('survey vessel KESTREL', 26, 54);
    // Fuel bar.
    const fuelX = 210;
    const fuelW = 150;
    ctx.fillStyle = '#12344d';
    ctx.fillRect(fuelX, 22, fuelW, 14);
    ctx.fillStyle = world.fuel < 20 ? COLOURS.hudDanger : world.fuel < 45 ? COLOURS.hudWarn : COLOURS.hudGood;
    ctx.fillRect(fuelX, 22, fuelW * (world.fuel / 100), 14);
    ctx.strokeStyle = COLOURS.hudBorder;
    ctx.strokeRect(fuelX, 22, fuelW, 14);
    ctx.fillStyle = COLOURS.hudText;
    ctx.font = 'bold 13px monospace';
    ctx.fillText(`FUEL ${Math.round(world.fuel)}%`, fuelX, 52);
    // Credits and hull.
    ctx.fillStyle = '#ffd27a';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(`◈ ${world.credits} CR`, 380, 34);
    ctx.fillStyle = world.hull < 30 ? COLOURS.hudDanger : COLOURS.hudText;
    ctx.font = '13px monospace';
    ctx.fillText(`HULL ${Math.round(world.hull)}%`, 380, 54);

    // Mission clock, top right.
    const clock = Math.max(0, Math.ceil(world.timeLeft));
    const mm = String(Math.floor(clock / 60)).padStart(2, '0');
    const ss = String(clock % 60).padStart(2, '0');
    ctx.fillStyle = COLOURS.hudPanel;
    ctx.strokeStyle = COLOURS.hudBorder;
    roundRect(VIEW.width - 222, 10, 210, 58, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = clock < 60 ? COLOURS.hudDanger : COLOURS.hudText;
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`T-${mm}:${ss}`, VIEW.width - 26, 38);
    ctx.fillStyle = COLOURS.hudDim;
    ctx.font = '12px monospace';
    ctx.fillText(`SOL ${1 + Math.floor(world.time / 60)} · survey window`, VIEW.width - 26, 56);
  }

  function drawObjective(world) {
    ctx.textAlign = 'left';
    ctx.fillStyle = COLOURS.hudPanel;
    ctx.strokeStyle = COLOURS.hudBorder;
    roundRect(12, 76, 470, 30, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffd9a0';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(`OBJECTIVE  ${objectiveText(world)}`, 24, 95);
  }

  function objectiveText(world) {
    const scanned = world.planets.filter((p) => p.scanned).length;
    if (!world.wreck.revealed) return `chart ${scanned}/${PLANETS.length} planets`;
    if (!world.wreck.recovered) return 'scan the wreck of the Astraea';
    return 'return to Harbor Station & dock';
  }

  function drawLog(world) {
    const x = VIEW.width - 322;
    const y = 76;
    const w = 310;
    const h = 196;
    ctx.fillStyle = COLOURS.hudPanel;
    ctx.strokeStyle = COLOURS.hudBorder;
    roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = COLOURS.hudText;
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('SHIP LOG', x + 14, y + 22);
    ctx.fillStyle = COLOURS.hudDim;
    ctx.font = '11px monospace';
    ctx.fillText(`${world.scans} charted · ${world.harvests} harvested`, x + 150, y + 22);
    const entries = world.log.slice(0, 6);
    ctx.font = '12px monospace';
    let ly = y + 44;
    for (const entry of entries) {
      ctx.fillStyle = COLOURS.hudDim;
      ctx.fillText(entry.stamp, x + 14, ly);
      ctx.fillStyle = COLOURS.logText;
      ctx.fillText(truncate(entry.text, w - 76), x + 62, ly);
      ly += 24;
    }
    if (entries.length === 0) {
      ctx.fillStyle = COLOURS.hudDim;
      ctx.fillText('No discoveries yet. Fly to a planet and scan it [E].', x + 14, y + 44);
    }
  }

  function drawMinimap(world) {
    const size = 150;
    const x = VIEW.width - size - 12;
    const y = VIEW.height - size - 12;
    ctx.fillStyle = COLOURS.hudPanel;
    ctx.strokeStyle = COLOURS.hudBorder;
    roundRect(x - 8, y - 8, size + 16, size + 16, 8);
    ctx.fill();
    ctx.stroke();
    const scaleMap = size / 4800;
    const cx = x + size / 2;
    const cy = y + size / 2;
    ctx.fillStyle = COLOURS.star;
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    for (const planet of world.planets) {
      ctx.fillStyle = planet.scanned ? planet.colour : '#5a7a94';
      ctx.beginPath();
      ctx.arc(cx + planet.x * scaleMap, cy + planet.y * scaleMap, planet.scanned ? 4 : 3, 0, Math.PI * 2);
      ctx.fill();
    }
    if (world.wreck.revealed) {
      ctx.fillStyle = '#ff9ad5';
      ctx.beginPath();
      ctx.arc(cx + world.wreck.x * scaleMap, cy + world.wreck.y * scaleMap, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#8fd0ff';
    ctx.fillRect(cx + world.station.x * scaleMap - 2, cy + world.station.y * scaleMap - 2, 4, 4);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx + world.ship.x * scaleMap, cy + world.ship.y * scaleMap, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.beginPath();
    ctx.arc(cx + world.ship.x * scaleMap, cy + world.ship.y * scaleMap, 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = COLOURS.hudDim;
    ctx.font = '11px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('SYSTEM MAP', x - 8, y - 14);
  }

  function drawActionButton(world, input) {
    const prompt = actionPrompt(world);
    const rect = actionButtonRect();
    const hover = input && input.mouse
      && input.mouse.x >= rect.x && input.mouse.x <= rect.x + rect.w
      && input.mouse.y >= rect.y && input.mouse.y <= rect.y + rect.h;
    if (input) input.overActionButton = hover;
    if (!prompt) {
      ctx.fillStyle = 'rgba(8, 16, 28, 0.6)';
      roundRect(rect.x, rect.y, rect.w, rect.h, 8);
      ctx.fill();
      ctx.fillStyle = COLOURS.hudDim;
      ctx.font = '13px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('WASD thrust · click to set a waypoint', rect.x + rect.w / 2, rect.y + 26);
      return;
    }
    ctx.fillStyle = hover ? '#1d4a68' : '#12344d';
    ctx.strokeStyle = world.channel ? COLOURS.scanRing : COLOURS.hudGood;
    ctx.lineWidth = 1.5;
    roundRect(rect.x, rect.y, rect.w, rect.h, 8);
    ctx.fill();
    ctx.stroke();
    if (world.channel) {
      const p = world.channel.done / world.channel.total;
      ctx.fillStyle = COLOURS.scanRing;
      ctx.fillRect(rect.x + 8, rect.y + rect.h - 8, (rect.w - 16) * p, 4);
    }
    ctx.fillStyle = '#e8f4ff';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(prompt, rect.x + rect.w / 2, rect.y + 26);
  }

  function drawBanner(world) {
    const banner = world.banner;
    if (!banner || world.time > banner.until) return;
    ctx.fillStyle = 'rgba(8, 16, 28, 0.85)';
    ctx.strokeStyle = '#ffd27a';
    ctx.lineWidth = 1;
    const w = 560;
    roundRect(VIEW.width / 2 - w / 2, 116, w, 56, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffd27a';
    ctx.font = 'bold 19px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(banner.text, VIEW.width / 2, 139);
    ctx.fillStyle = COLOURS.hudText;
    ctx.font = '13px monospace';
    ctx.fillText(banner.sub, VIEW.width / 2, 160);
  }

  function drawFuelWarning(world) {
    if (world.fuel >= 20 || world.screen !== SCREEN_PLAY) return;
    const blink = Math.sin(world.time * 6) > 0;
    if (!blink) return;
    ctx.fillStyle = COLOURS.hudDanger;
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('LOW FUEL — dock at Harbor Station or skim the star', VIEW.width / 2, 200);
  }

  // ---- Screens ----

  function drawTitle(world) {
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    // A painted backdrop: the star, a planet and the ship at rest.
    ctx.fillStyle = COLOURS.space;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    for (let i = 0; i < 160; i += 1) {
      const s = world.stars[i];
      ctx.fillStyle = '#dfeaff';
      ctx.globalAlpha = 0.5 + 0.5 * Math.sin(i);
      ctx.fillRect(300 + ((s.x % 900) + 900) % 900, ((s.y % 600) + 600) % 600, s.size, s.size);
    }
    ctx.globalAlpha = 1;
    const grad = ctx.createRadialGradient(1020, 180, 10, 1020, 180, 150);
    grad.addColorStop(0, '#fff3c4');
    grad.addColorStop(1, '#ffd27a');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(1020, 180, 90, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4fae8d';
    ctx.beginPath();
    ctx.arc(280, 520, 120, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.arc(320, 560, 45, 0, Math.PI * 2);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e8f4ff';
    ctx.font = 'bold 64px monospace';
    ctx.fillText('VELA SURVEY', VIEW.width / 2, 240);
    ctx.fillStyle = '#ffd27a';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('CHART THE OUTER REACHES · FIND THE LOST SIGNAL', VIEW.width / 2, 282);
    ctx.fillStyle = COLOURS.hudText;
    ctx.font = '16px monospace';
    ctx.fillText('Pilot the survey vessel Kestrel across the Vela system.', VIEW.width / 2, 340);
    ctx.fillText('Scan seven planets, harvest what they hold, and follow the signal', VIEW.width / 2, 366);
    ctx.fillText('to the wreck of the Astraea — then bring the archive home.', VIEW.width / 2, 392);
    ctx.fillStyle = COLOURS.hudDim;
    ctx.font = '15px monospace';
    ctx.fillText('WASD / arrows — thrust & steer      ·      S — retro brake', VIEW.width / 2, 450);
    ctx.fillText('E — scan      ·      H — harvest      ·      R — dock & refuel', VIEW.width / 2, 476);
    ctx.fillText('Click anywhere — set a nav waypoint      ·      P — pause', VIEW.width / 2, 502);
    ctx.fillStyle = '#ffd27a';
    ctx.font = 'bold 18px monospace';
    const pulse = 0.7 + 0.3 * Math.sin(world.time * 3);
    ctx.globalAlpha = pulse;
    ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', VIEW.width / 2, 580);
    ctx.globalAlpha = 1;
    ctx.fillStyle = COLOURS.hudDim;
    ctx.font = '13px monospace';
    ctx.fillText('Fuel is finite. The survey window is 8 minutes. The far planets pay best.', VIEW.width / 2, 630);
  }

  function drawPaused() {
    dimScreen();
    ctx.fillStyle = '#e8f4ff';
    ctx.font = 'bold 40px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 10);
    ctx.fillStyle = COLOURS.hudDim;
    ctx.font = '16px monospace';
    ctx.fillText('Press P or click to resume', VIEW.width / 2, VIEW.height / 2 + 30);
  }

  function drawOver(world) {
    dimScreen();
    ctx.fillStyle = COLOURS.hudDanger;
    ctx.font = 'bold 44px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('MISSION LOST', VIEW.width / 2, 280);
    ctx.fillStyle = COLOURS.hudText;
    ctx.font = '18px monospace';
    ctx.fillText(world.overReason, VIEW.width / 2, 330);
    ctx.fillStyle = COLOURS.hudDim;
    ctx.font = '15px monospace';
    ctx.fillText(`Charted ${world.scans} of ${PLANETS.length} planets · ${world.credits} credits recovered`, VIEW.width / 2, 380);
    ctx.fillStyle = '#ffd27a';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('PRESS R OR CLICK TO FLY AGAIN', VIEW.width / 2, 450);
  }

  function drawWin(world) {
    dimScreen();
    ctx.fillStyle = COLOURS.hudGood;
    ctx.font = 'bold 44px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SURVEY COMPLETE', VIEW.width / 2, 260);
    ctx.fillStyle = COLOURS.hudText;
    ctx.font = '18px monospace';
    const stats = world.winStats || { credits: world.credits, scans: world.scans, harvests: world.harvests, timeLeft: 0 };
    ctx.fillText('The Astraea archive is home. The Vela system is charted.', VIEW.width / 2, 310);
    ctx.fillStyle = '#ffd27a';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(`${stats.credits} CREDITS  ·  ${stats.scans} PLANETS CHARTED  ·  ${stats.harvests} HARVESTED`, VIEW.width / 2, 360);
    ctx.fillStyle = COLOURS.hudDim;
    ctx.font = '15px monospace';
    const tl = stats.timeLeft;
    ctx.fillText(`Survey window closed with ${Math.floor(tl / 60)}:${String(tl % 60).padStart(2, '0')} to spare`, VIEW.width / 2, 400);
    ctx.fillStyle = '#ffd27a';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('PRESS R OR CLICK TO SURVEY AGAIN', VIEW.width / 2, 470);
  }

  function dimScreen() {
    ctx.fillStyle = 'rgba(3, 5, 10, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function truncate(text, maxWidth) {
    if (ctx.measureText(text).width <= maxWidth) return text;
    let cut = text;
    while (cut.length > 4 && ctx.measureText(`${cut}…`).width > maxWidth) cut = cut.slice(0, -1);
    return `${cut}…`;
  }

  function lighten(hex) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.min(255, ((n >> 16) & 255) + 70);
    const g = Math.min(255, ((n >> 8) & 255) + 70);
    const b = Math.min(255, (n & 255) + 70);
    return `rgb(${r}, ${g}, ${b})`;
  }

  return { draw, resize };
}
