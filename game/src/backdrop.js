// Background: deep-space wash, nebula clouds, three parallax star layers.
// Drawn in screen space with per-layer parallax so travel reads as depth.

export function drawBackdrop(ctx, sector, camera, viewW, viewH, time) {
  const wash = ctx.createRadialGradient(viewW * 0.5, viewH * 0.45, 60, viewW * 0.5, viewH * 0.5, viewW * 0.8);
  wash.addColorStop(0, '#0d1630');
  wash.addColorStop(0.55, '#080e22');
  wash.addColorStop(1, '#03050d');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, viewW, viewH);

  for (const nebula of sector.nebulae) drawNebula(ctx, nebula, camera, viewW, viewH);
  for (const layer of sector.starLayers) drawStarLayer(ctx, layer, camera, viewW, viewH, time);
}

function drawNebula(ctx, nebula, camera, viewW, viewH) {
  const sx = (nebula.x - camera.x) * 0.5 + viewW / 2;
  const sy = (nebula.y - camera.y) * 0.5 + viewH / 2;
  if (sx < -nebula.radius || sy < -nebula.radius || sx > viewW + nebula.radius || sy > viewH + nebula.radius) return;

  const h = nebula.hue;
  const cloud = ctx.createRadialGradient(sx, sy, 0, sx, sy, nebula.radius);
  cloud.addColorStop(0, `hsla(${h}, 72%, 56%, ${nebula.alpha})`);
  cloud.addColorStop(0.45, `hsla(${h + 18}, 66%, 42%, ${nebula.alpha * 0.62})`);
  cloud.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
  ctx.fillStyle = cloud;
  ctx.beginPath();
  ctx.arc(sx, sy, nebula.radius, 0, Math.PI * 2);
  ctx.fill();

  // Two brighter knots give the cloud structure instead of a flat blob.
  for (const [ox, oy, scale, dh] of [[-0.22, 0.16, 0.36, 38], [0.26, -0.2, 0.26, -30]]) {
    const kx = sx + nebula.radius * ox;
    const ky = sy + nebula.radius * oy;
    const kr = nebula.radius * scale;
    const knot = ctx.createRadialGradient(kx, ky, 0, kx, ky, kr);
    knot.addColorStop(0, `hsla(${h + dh}, 82%, 72%, ${nebula.alpha * 1.3})`);
    knot.addColorStop(1, 'hsla(0, 0%, 0%, 0)');
    ctx.fillStyle = knot;
    ctx.beginPath();
    ctx.arc(kx, ky, kr, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStarLayer(ctx, layer, camera, viewW, viewH, time) {
  const spanX = viewW + 240;
  const spanY = viewH + 240;
  for (const star of layer.stars) {
    const sx = ((star.x - camera.x * layer.parallax) % spanX + spanX) % spanX - 120;
    const sy = ((star.y - camera.y * layer.parallax) % spanY + spanY) % spanY - 120;
    const tw = 0.62 + 0.38 * Math.sin(time * star.speed + star.twinkle);
    ctx.globalAlpha = Math.min(1, star.alpha * tw);
    ctx.fillStyle = star.tint;
    ctx.fillRect(sx, sy, star.size, star.size);
  }
  ctx.globalAlpha = 1;
}

// The home star: a warm anchor the player can always steer back to.
export function drawHomeStar(ctx, x, y, time) {
  const pulse = 1 + 0.03 * Math.sin(time * 1.4);
  const glow = ctx.createRadialGradient(x, y, 0, x, y, 190 * pulse);
  glow.addColorStop(0, 'rgba(255, 246, 214, 0.95)');
  glow.addColorStop(0.18, 'rgba(255, 214, 130, 0.6)');
  glow.addColorStop(0.5, 'rgba(255, 170, 70, 0.16)');
  glow.addColorStop(1, 'rgba(255, 150, 60, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, 190 * pulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fff5d6';
  ctx.beginPath();
  ctx.arc(x, y, 30, 0, Math.PI * 2);
  ctx.fill();
}
