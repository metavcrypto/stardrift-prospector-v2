// Asteroid belts: rubble arcs that slow the ship inside them. Crossing one is
// cheap in fuel but costs time; flying around costs fuel. The route trade.

export function drawBelt(ctx, belt, time) {
  for (const rock of belt.rocks) {
    const wobble = Math.sin(time * 0.4 + rock.spin) * 3;
    ctx.save();
    ctx.translate(rock.x, rock.y + wobble);
    ctx.rotate(rock.spin + time * 0.05);
    const v = Math.round(90 * rock.shade + 40);
    ctx.fillStyle = `rgb(${v + 16}, ${v + 8}, ${v})`;
    ctx.strokeStyle = 'rgba(16, 12, 10, 0.75)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    // An irregular quad reads as rubble rather than a dot.
    const s = rock.size;
    ctx.moveTo(-s, -s * 0.4);
    ctx.lineTo(-s * 0.2, -s);
    ctx.lineTo(s, -s * 0.3);
    ctx.lineTo(s * 0.6, s * 0.9);
    ctx.lineTo(-s * 0.7, s * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

// How deep inside a belt a point is: 0 outside, up to 1 at the centre line.
export function beltDensityAt(belt, x, y) {
  const dist = Math.hypot(x, y);
  if (Math.abs(dist - belt.dist) > 90) return 0;
  const angle = Math.atan2(y, x);
  let delta = angle - belt.center;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  if (Math.abs(delta) > belt.span / 2) return 0;
  return 1 - Math.abs(dist - belt.dist) / 90;
}

export function beltAt(belts, x, y) {
  let best = null;
  let bestDensity = 0;
  for (const belt of belts) {
    const d = beltDensityAt(belt, x, y);
    if (d > bestDensity) {
      best = belt;
      bestDensity = d;
    }
  }
  return best ? { belt: best, density: bestDensity } : null;
}
