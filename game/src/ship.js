// The survey ship: inertial flight, fuel burn, drift ribbon and the hull.
// Velocity persists, so every burn is a commitment — that is the game.

import { CONFIG } from './config.js';

export function createShip() {
  return {
    x: 180,
    y: 60,
    vx: 0,
    vy: 0,
    angle: -0.4,
    thrusting: false,
    braking: false,
    trail: [],
    burnTime: 0,
  };
}

export function updateShip(ship, input, fuel, dt, drag) {
  ship.angle = Math.atan2(input.aimY - ship.y, input.aimX - ship.x);
  ship.thrusting = false;
  ship.braking = false;

  const hasFuel = fuel > 0;
  if (input.thrust && hasFuel) {
    ship.vx += Math.cos(ship.angle) * CONFIG.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * CONFIG.thrustAccel * dt;
    ship.thrusting = true;
    ship.burnTime += dt;
  }
  if (input.brake && hasFuel) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 3) {
      const decel = Math.min(CONFIG.brakeDecel * dt, speed);
      ship.vx -= (ship.vx / speed) * decel;
      ship.vy -= (ship.vy / speed) * decel;
      ship.braking = true;
      ship.burnTime += dt;
    }
  }

  // Rubble drag: inside a belt the ship is slowed, never stopped.
  if (drag > 0) {
    const keep = 1 - drag * 0.9 * dt;
    ship.vx *= keep;
    ship.vy *= keep;
  }

  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CONFIG.maxSpeed) {
    ship.vx = (ship.vx / speed) * CONFIG.maxSpeed;
    ship.vy = (ship.vy / speed) * CONFIG.maxSpeed;
  }

  ship.vx *= CONFIG.driftDamping;
  ship.vy *= CONFIG.driftDamping;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The rim pushes back gently: no hard wall, but no free escape either.
  const dist = Math.hypot(ship.x, ship.y);
  if (dist > CONFIG.sectorRadius) {
    const push = (dist - CONFIG.sectorRadius) * 2.5;
    ship.vx -= (ship.x / dist) * push * dt * 10;
    ship.vy -= (ship.y / dist) * push * dt * 10;
  }

  ship.trail.push({ x: ship.x, y: ship.y, life: ship.thrusting ? 1 : 0.6 });
  if (ship.trail.length > 110) ship.trail.shift();
  for (const point of ship.trail) point.life -= dt * 0.8;
}

// Fuel a leg of this length costs at cruise, used by the range ring and the
// route planner so the numbers on screen match the flight.
export function fuelForDistance(distance) {
  return distance * CONFIG.fuelPerPixel;
}

export function drawShip(ctx, ship, time) {
  // Drift ribbon: momentum you can see.
  for (let i = 1; i < ship.trail.length; i++) {
    const life = ship.trail[i].life;
    if (life <= 0) continue;
    ctx.strokeStyle = life > 0.72
      ? `rgba(255, 176, 84, ${life * 0.85})`
      : `rgba(120, 190, 255, ${life * 0.38})`;
    ctx.lineWidth = life > 0.72 ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(ship.trail[i - 1].x, ship.trail[i - 1].y);
    ctx.lineTo(ship.trail[i].x, ship.trail[i].y);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  ctx.scale(1.25, 1.25);

  if (ship.thrusting) {
    const flick = 0.78 + 0.22 * Math.sin(time * 42);
    const len = 46 * flick;
    const flame = ctx.createLinearGradient(-12, 0, -12 - len, 0);
    flame.addColorStop(0, 'rgba(255, 236, 170, 0.98)');
    flame.addColorStop(0.45, 'rgba(255, 150, 60, 0.8)');
    flame.addColorStop(1, 'rgba(255, 80, 30, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-12, -7);
    ctx.lineTo(-12 - len, 0);
    ctx.lineTo(-12, 7);
    ctx.closePath();
    ctx.fill();
  }

  // Hull: a swept dart with outrigger nacelles — a silhouette you know.
  ctx.fillStyle = '#dfe9f6';
  ctx.strokeStyle = '#26374d';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(24, 0);
  ctx.lineTo(4, 7);
  ctx.lineTo(-8, 15);
  ctx.lineTo(-14, 15);
  ctx.lineTo(-9, 6);
  ctx.lineTo(-13, 0);
  ctx.lineTo(-9, -6);
  ctx.lineTo(-14, -15);
  ctx.lineTo(-8, -15);
  ctx.lineTo(4, -7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Accent stripe and canopy.
  ctx.fillStyle = '#ff9d42';
  ctx.beginPath();
  ctx.moveTo(-2, 0);
  ctx.lineTo(-11, 5);
  ctx.lineTo(-11, -5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7fe6ff';
  ctx.beginPath();
  ctx.ellipse(9, 0, 5.5, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Retro jets when braking.
  if (ship.braking) {
    ctx.fillStyle = 'rgba(150, 210, 255, 0.92)';
    ctx.fillRect(14, -13, 5, 4);
    ctx.fillRect(14, 9, 5, 4);
  }
  ctx.restore();

  // Name tag so the ship reads as the player's in every frame.
  ctx.font = '10px "Menlo", monospace';
  ctx.fillStyle = 'rgba(210, 235, 255, 0.85)';
  ctx.textAlign = 'center';
  ctx.fillText('SURVEYOR', ship.x, ship.y + 32);
}
