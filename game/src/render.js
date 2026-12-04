// Everything the player sees: the star system, the ship, the HUD with its
// resource figures, the discovery log, the minimap, and the title, pause,
// survey-complete and game-over screens. All art is drawn in code.

import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, STAR, SHIP } from './config.js';
import { anomalyPosition, planetPosition } from './system.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_COMPLETE = 'complete';

function fmtTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function bar(ctx, x, y, w, h, frac, color, label, value) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = '#1a2233';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
  ctx.fillStyle = '#dfe8ff';
  ctx.font = 'bold 12px "Courier New", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y + h / 2);
  ctx.textAlign = 'right';
  ctx.fillText(value, x + w, y + h / 2);
}

export function createRenderer(canvas) {
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  const ctx = canvas.getContext('2d');

  function camera(world) {
    const x = Math.max(0, Math.min(WORLD_W - VIEW_W, world.ship.x - VIEW_W / 2));
    const y = Math.max(0, Math.min(WORLD_H - VIEW_H, world.ship.y - VIEW_H / 2));
    return { x, y };
  }

  function drawBackground(world, cam) {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, '#070b1a');
    g.addColorStop(0.55, '#05070f');
    g.addColorStop(1, '#0a0618');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Nebulae, drifting slowly with the camera.
    for (const n of world.system.nebulae) {
      const sx = n.x - cam.x * 0.5;
      const sy = n.y - cam.y * 0.5;
      const rg = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.r);
      rg.addColorStop(0, `rgba(${n.color},0.20)`);
      rg.addColorStop(1, `rgba(${n.color},0)`);
      ctx.fillStyle = rg;
      ctx.fillRect(sx - n.r, sy - n.r, n.r * 2, n.r * 2);
    }
    // Background stars in three parallax layers, twinkling.
    for (const s of world.system.stars) {
      const factor = 0.25 + s.layer * 0.3;
      let sx = (s.x - cam.x * factor) % VIEW_W;
      if (sx < 0) sx += VIEW_W;
      let sy = (s.y - cam.y * factor) % VIEW_H;
      if (sy < 0) sy += VIEW_H;
      const tw = 0.55 + 0.45 * Math.sin(world.time * 1.5 + s.tw);
      ctx.globalAlpha = tw * (0.5 + s.layer * 0.2);
      ctx.fillStyle = '#cfe0ff';
      ctx.beginPath();
      ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawStar(world, cam) {
    const sx = world.system.star.x - cam.x;
    const sy = world.system.star.y - cam.y;
    const r = world.system.star.r;
    const glow = ctx.createRadialGradient(sx, sy, r * 0.4, sx, sy, r * 3.2);
    glow.addColorStop(0, 'rgba(255,190,80,0.5)');
    glow.addColorStop(0.4, 'rgba(255,140,40,0.16)');
    glow.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - r * 3.2, sy - r * 3.2, r * 6.4, r * 6.4);
    const body = ctx.createRadialGradient(sx - r * 0.3, sy - r * 0.3, r * 0.1, sx, sy, r);
    body.addColorStop(0, '#fff6c8');
    body.addColorStop(0.55, '#ffb347');
    body.addColorStop(1, '#e86a1c');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,220,150,0.9)';
    ctx.font = 'bold 13px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('LYRA PRIME', sx, sy + r + 20);
  }

  function drawOrbits(world, cam) {
    ctx.strokeStyle = 'rgba(140,170,255,0.14)';
    ctx.setLineDash([4, 8]);
    ctx.lineWidth = 1;
    for (const p of world.system.planets) {
      ctx.beginPath();
      ctx.arc(world.system.star.x - cam.x, world.system.star.y - cam.y, p.orbitR, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  function drawPlanet(world, cam, planet) {
    const pos = planetPosition(planet, world.time);
    const sx = pos.x - cam.x;
    const sy = pos.y - cam.y;
    if (sx < -120 || sx > VIEW_W + 120 || sy < -120 || sy > VIEW_H + 120) return;
    const r = planet.radius;
    // Atmosphere rim.
    ctx.strokeStyle = planet.kindInfo.atmo;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(sx, sy, r + 2, 0, Math.PI * 2);
    ctx.stroke();
    const g = ctx.createRadialGradient(sx - r * 0.35, sy - r * 0.35, r * 0.1, sx, sy, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.25, planet.kindInfo.color);
    g.addColorStop(1, '#101018');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
    // Craters and bands.
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (const c of planet.craters) {
      ctx.beginPath();
      ctx.arc(sx + Math.cos(c.a) * c.d * r, sy + Math.sin(c.a) * c.d * r, c.r * r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (planet.kind === 'gas') {
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 3;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.ellipse(sx, sy + i * r * 0.45, r * 0.95, r * 0.16, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    // Name label, and a surveyed mark.
    ctx.font = 'bold 13px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = planet.scanned ? '#7dffa8' : '#e8efff';
    ctx.fillText(planet.scanned ? `✓ ${planet.name}` : planet.name, sx, sy - r - 12);
    // Scan progress ring.
    if (world.scan && world.scan.body === planet) {
      ctx.strokeStyle = '#7dd7ff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(sx, sy, r + 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * world.scan.progress);
      ctx.stroke();
      ctx.fillStyle = '#7dd7ff';
      ctx.font = 'bold 12px "Courier New", monospace';
      ctx.fillText(`SCANNING ${Math.floor(world.scan.progress * 100)}%`, sx, sy + r + 26);
    }
  }

  function drawAnomaly(world, cam, anomaly) {
    const pos = anomalyPosition(anomaly, world.time);
    const sx = pos.x - cam.x;
    const sy = pos.y - cam.y;
    if (sx < -140 || sx > VIEW_W + 140 || sy < -140 || sy > VIEW_H + 140) return;
    const r = anomaly.radius;
    const pulse = 0.5 + 0.5 * Math.sin(world.time * 2.2);
    if (anomaly.kind === 'freighter') {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(-0.5);
      ctx.fillStyle = '#8b93a5';
      ctx.fillRect(-34, -10, 68, 20);
      ctx.fillStyle = '#5a6274';
      ctx.fillRect(-46, -6, 16, 12);
      ctx.fillRect(30, -14, 14, 28);
      ctx.fillStyle = `rgba(255,200,90,${0.4 + pulse * 0.5})`;
      ctx.beginPath();
      ctx.arc(38, 0, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = 'rgba(200,210,230,0.5)';
      for (let i = 0; i < 6; i += 1) {
        const a = i * 1.1 + 0.4;
        ctx.beginPath();
        ctx.arc(sx + Math.cos(a) * (r + 14), sy + Math.sin(a) * (r + 10), 2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (anomaly.kind === 'monolith') {
      const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, r + 26);
      glow.addColorStop(0, `rgba(150,90,255,${0.35 + pulse * 0.25})`);
      glow.addColorStop(1, 'rgba(150,90,255,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(sx - r - 26, sy - r - 26, (r + 26) * 2, (r + 26) * 2);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(0.35);
      ctx.fillStyle = '#17121f';
      ctx.fillRect(-9, -26, 18, 52);
      ctx.strokeStyle = `rgba(190,140,255,${0.6 + pulse * 0.4})`;
      ctx.lineWidth = 2;
      ctx.strokeRect(-9, -26, 18, 52);
      ctx.beginPath();
      ctx.moveTo(-9, -8);
      ctx.lineTo(9, -8);
      ctx.moveTo(-9, 8);
      ctx.lineTo(9, 8);
      ctx.stroke();
      ctx.restore();
    } else {
      // Comet: glowing head and a fading tail away from the star.
      const dx = pos.x - STAR.x;
      const dy = pos.y - STAR.y;
      const dl = Math.hypot(dx, dy) || 1;
      const tx = sx - (dx / dl) * 90;
      const ty = sy - (dy / dl) * 90;
      const tail = ctx.createLinearGradient(sx, sy, tx, ty);
      tail.addColorStop(0, 'rgba(160,220,255,0.55)');
      tail.addColorStop(1, 'rgba(160,220,255,0)');
      ctx.strokeStyle = tail;
      ctx.lineWidth = 16;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.fillStyle = '#dff4ff';
      ctx.beginPath();
      ctx.arc(sx, sy, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.font = 'bold 13px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = anomaly.scanned ? '#7dffa8' : '#d9b8ff';
    ctx.fillText(anomaly.scanned ? `✓ ${anomaly.name}` : `? ${anomaly.name}`, sx, sy - r - 14);
    if (world.scan && world.scan.body === anomaly) {
      ctx.strokeStyle = '#c9a0ff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(sx, sy, r + 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * world.scan.progress);
      ctx.stroke();
      ctx.fillStyle = '#c9a0ff';
      ctx.font = 'bold 12px "Courier New", monospace';
      ctx.fillText(`SCANNING ${Math.floor(world.scan.progress * 100)}%`, sx, sy + r + 26);
    }
  }

  function drawStation(world, cam) {
    const st = world.system.station;
    const sx = st.x - cam.x;
    const sy = st.y - cam.y;
    if (sx < -200 || sx > VIEW_W + 200 || sy < -200 || sy > VIEW_H + 200) return;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(world.time * 0.15);
    ctx.strokeStyle = '#9fd8ff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, st.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, st.r * 0.55, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * st.r * 0.55, Math.sin(a) * st.r * 0.55);
      ctx.lineTo(Math.cos(a) * st.r, Math.sin(a) * st.r);
      ctx.stroke();
    }
    ctx.restore();
    const blink = 0.5 + 0.5 * Math.sin(world.time * 4);
    ctx.fillStyle = `rgba(255,220,120,${0.5 + blink * 0.5})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = 'bold 13px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#bfe6ff';
    ctx.fillText('HELIOS STATION', sx, sy - st.r - 12);
    ctx.fillStyle = world.docked ? '#7dffa8' : '#8fa8c8';
    ctx.font = '12px "Courier New", monospace';
    ctx.fillText(world.docked ? 'DOCKED — refuelling · data sold' : 'Dock here to refuel and sell data', sx, sy + st.r + 22);
    // Dock range ring.
    ctx.strokeStyle = 'rgba(120,200,255,0.18)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 6]);
    ctx.beginPath();
    ctx.arc(sx, sy, 160, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawAsteroids(world, cam) {
    for (const rock of world.system.asteroids) {
      const sx = rock.x - cam.x;
      const sy = rock.y - cam.y;
      if (sx < -40 || sx > VIEW_W + 40 || sy < -40 || sy > VIEW_H + 40) continue;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(rock.rot);
      const shade = Math.floor(90 + rock.shade * 90);
      ctx.fillStyle = `rgb(${shade},${shade - 8},${shade - 18})`;
      ctx.beginPath();
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        const rr = rock.r * (0.8 + 0.25 * Math.sin(i * 2.7 + rock.rot));
        if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.arc(-rock.r * 0.25, -rock.r * 0.2, rock.r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawShip(world, cam) {
    const ship = world.ship;
    const sx = ship.x - cam.x;
    const sy = ship.y - cam.y;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ship.angle);
    if (ship.thrusting) {
      const flick = 14 + Math.sin(world.time * 40) * 5;
      const fg = ctx.createLinearGradient(-12, 0, -12 - flick - 12, 0);
      fg.addColorStop(0, 'rgba(255,220,120,0.95)');
      fg.addColorStop(1, 'rgba(255,90,20,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-12, -5);
      ctx.lineTo(-12 - flick - 10, 0);
      ctx.lineTo(-12, 5);
      ctx.closePath();
      ctx.fill();
    }
    // Hull: a sleek dart with a cockpit.
    ctx.fillStyle = '#dfe8ff';
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-12, -10);
    ctx.lineTo(-7, 0);
    ctx.lineTo(-12, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3f6fd2';
    ctx.beginPath();
    ctx.arc(6, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Shield flash while invulnerable after a hit.
    if (world.invuln > 0 && Math.floor(world.time * 12) % 2 === 0) {
      ctx.strokeStyle = 'rgba(255,120,90,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, SHIP.radius + 8, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawHud(world, screen) {
    ctx.fillStyle = 'rgba(4,8,18,0.72)';
    ctx.fillRect(0, 0, VIEW_W, 64);
    ctx.fillStyle = 'rgba(120,160,255,0.25)';
    ctx.fillRect(0, 64, VIEW_W, 1);
    const ship = world.ship;
    bar(ctx, 16, 14, 210, 16, ship.fuel / 100, ship.fuel < 25 ? '#ff5a3c' : '#ffb347', 'FUEL', `${Math.ceil(ship.fuel)}`);
    bar(ctx, 16, 38, 210, 16, ship.hull / 100, ship.hull < 30 ? '#ff5a3c' : '#4ade80', 'HULL', `${Math.ceil(ship.hull)}`);
    // Centre: system and survey progress.
    const planetsDone = world.system.planets.filter((p) => p.scanned).length;
    const anomaliesDone = world.system.anomalies.filter((a) => a.scanned).length;
    ctx.fillStyle = '#e8efff';
    ctx.font = 'bold 17px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`SYSTEM ${world.system.name}`, VIEW_W / 2, 24);
    ctx.fillStyle = '#9fb4dd';
    ctx.font = '13px "Courier New", monospace';
    ctx.fillText(`PLANETS ${planetsDone}/6   ·   ANOMALIES ${anomaliesDone}/3`, VIEW_W / 2, 46);
    // Right: the resource figures.
    ctx.textAlign = 'right';
    ctx.fillStyle = '#e8efff';
    ctx.font = 'bold 15px "Courier New", monospace';
    ctx.fillText(`DATA ${world.data}`, VIEW_W - 230, 24);
    ctx.fillText(`CREDITS ${world.credits}`, VIEW_W - 230, 46);
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 20px "Courier New", monospace';
    ctx.fillText(`SCORE ${world.score}`, VIEW_W - 16, 34);
    ctx.textAlign = 'left';
    // Banner under the bar, only while flying: overlays speak for themselves.
    if (screen === SCREEN_PLAY && world.banner) {
      const text = world.banner.text;
      ctx.font = 'bold 15px "Courier New", monospace';
      const w = ctx.measureText(text).width + 28;
      ctx.fillStyle = 'rgba(20,8,4,0.85)';
      ctx.fillRect((VIEW_W - w) / 2, 76, w, 30);
      ctx.strokeStyle = '#ff8a5c';
      ctx.lineWidth = 1;
      ctx.strokeRect((VIEW_W - w) / 2, 76, w, 30);
      ctx.fillStyle = '#ffb08a';
      ctx.textAlign = 'center';
      ctx.fillText(text, VIEW_W / 2, 95);
      ctx.textAlign = 'left';
    }
  }

  function drawLog(world) {
    const x = VIEW_W - 356;
    const y = 76;
    const w = 340;
    // Wrap each entry to the panel's width; the timestamp leads the first line.
    const lines = [];
    for (const entry of world.log) {
      const first = `${fmtTime(entry.t)}  ${entry.text}`;
      let rest = first;
      let firstLine = true;
      while (rest.length > 42) {
        let cut = rest.lastIndexOf(' ', 42);
        if (cut <= 0) cut = 42;
        lines.push(rest.slice(0, cut));
        rest = (firstLine ? '       ' : '') + rest.slice(cut + 1);
        firstLine = false;
      }
      lines.push(rest);
    }
    const h = 30 + lines.length * 17 + 10;
    ctx.fillStyle = 'rgba(4,8,18,0.66)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(120,160,255,0.3)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = '#9fd8ff';
    ctx.font = 'bold 13px "Courier New", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('DISCOVERY LOG', x + 12, y + 20);
    ctx.font = '12px "Courier New", monospace';
    ctx.fillStyle = '#c9d8f2';
    lines.forEach((line, i) => {
      ctx.fillText(line, x + 12, y + 42 + i * 17);
    });
  }

  function drawMinimap(world) {
    const w = 210;
    const h = 140;
    const x = VIEW_W - w - 16;
    const y = VIEW_H - h - 16;
    const sx = w / WORLD_W;
    const sy = h / WORLD_H;
    ctx.fillStyle = 'rgba(4,8,18,0.66)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(120,160,255,0.3)';
    ctx.strokeRect(x, y, w, h);
    const px = (wx) => x + wx * sx;
    const py = (wy) => y + wy * sy;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(px(STAR.x), py(STAR.y), 5, 0, Math.PI * 2);
    ctx.fill();
    for (const p of world.system.planets) {
      const pos = planetPosition(p, world.time);
      ctx.fillStyle = p.scanned ? '#4ade80' : '#d9a05b';
      ctx.beginPath();
      ctx.arc(px(pos.x), py(pos.y), 3, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const a of world.system.anomalies) {
      const pos = anomalyPosition(a, world.time);
      ctx.fillStyle = a.scanned ? '#4ade80' : '#c9a0ff';
      ctx.fillRect(px(pos.x) - 2.5, py(pos.y) - 2.5, 5, 5);
    }
    ctx.fillStyle = '#7dd7ff';
    ctx.beginPath();
    ctx.arc(px(world.system.station.x), py(world.system.station.y), 3.5, 0, Math.PI * 2);
    ctx.fill();
    // Viewport rectangle and the ship.
    const cam = camera(world);
    ctx.strokeStyle = 'rgba(230,240,255,0.5)';
    ctx.strokeRect(px(cam.x), py(cam.y), VIEW_W * sx, VIEW_H * sy);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px(world.ship.x), py(world.ship.y), 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#9fb4dd';
    ctx.font = '11px "Courier New", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('MAP', x + 6, y + 14);
  }

  function drawHint() {
    ctx.fillStyle = 'rgba(200,215,245,0.75)';
    ctx.font = '12px "Courier New", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('WASD / Arrows — fly    Mouse — steer & thrust    Hold near a planet to scan    P — pause    M — mute', 16, VIEW_H - 14);
  }

  function overlayPanel(title, lines, accent) {
    ctx.fillStyle = 'rgba(3,5,12,0.78)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // A darker band behind the text so the starfield never fights the words.
    ctx.fillStyle = 'rgba(3,5,12,0.55)';
    ctx.fillRect(0, 205, VIEW_W, 380);
    ctx.fillStyle = accent;
    ctx.font = 'bold 54px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(title, VIEW_W / 2, 250);
    ctx.fillStyle = '#dfe8ff';
    ctx.font = '16px "Courier New", monospace';
    lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 310 + i * 30));
    ctx.textAlign = 'left';
  }

  function draw(screen, world, best) {
    const cam = camera(world);
    drawBackground(world, cam);
    drawOrbits(world, cam);
    drawStar(world, cam);
    drawStation(world, cam);
    for (const p of world.system.planets) drawPlanet(world, cam, p);
    for (const a of world.system.anomalies) drawAnomaly(world, cam, a);
    drawAsteroids(world, cam);
    drawShip(world, cam);
    drawHud(world, screen);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED || screen === SCREEN_COMPLETE) {
      drawLog(world);
      drawMinimap(world);
      drawHint();
    }
    if (screen === SCREEN_TITLE) {
      overlayPanel('STARLIGHT SURVEY', [
        'A space exploration game — fly the survey ship across the Lyra-9 system.',
        'Scan all six planets and three anomalies, sell the data at Helios Station,',
        'and mind your fuel: the star flares, and the belt bites.',
        '',
        'WASD / Arrows to fly · Mouse to steer and thrust · Hold near a body to scan it',
        'Dock at Helios Station to refuel and sell data · P pauses · M mutes',
        '',
        'PRESS ENTER TO LAUNCH',
        best > 0 ? `BEST SCORE  ${best}` : 'No flights logged yet — make the first one count.',
      ], '#ffd76a');
    } else if (screen === SCREEN_PAUSED) {
      overlayPanel('PAUSED', ['The survey waits for no one — except right now.', '', 'Press P to keep flying'], '#9fd8ff');
    } else if (screen === SCREEN_OVER) {
      const over = world.over || { title: 'SHIP LOST', detail: '' };
      overlayPanel(over.title, [
        over.detail,
        '',
        `SCORE  ${world.score}      SYSTEMS SURVEYED  ${world.systemsCompleted}      SCANS  ${world.stats.scans}`,
        `TIME  ${fmtTime(world.time)}      BEST  ${Math.max(best, world.score)}`,
        '',
        'Press R to fly again',
      ], '#ff6a5c');
    } else if (screen === SCREEN_COMPLETE) {
      overlayPanel('SYSTEM SURVEY COMPLETE', [
        `Every planet and anomaly in the ${world.system.name} system is logged.`,
        '',
        `SCORE  ${world.score}      DATA  ${world.data}      CREDITS  ${world.credits}`,
        `SYSTEMS SURVEYED  ${world.systemsCompleted + 1}      SCANS  ${world.stats.scans}`,
        '',
        'Press J to jump to the next system',
      ], '#7dffa8');
    }
  }

  return { draw };
}
