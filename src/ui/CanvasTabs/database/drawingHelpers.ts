/** Utility to draw a rounded rectangle. */
export function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  fillColor: string,
  strokeColor: string,
  strokeWidth: number = 1,
) {
  ctx.fillStyle = fillColor;
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = strokeWidth;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fill();
  ctx.stroke();
}

/** Orthogonal link with rounded corners. */
export function drawRoundedOrthLink(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  tx: number,
  ty: number,
  horizontalFirst: boolean,
) {
  const cornerRadius = 5;
  ctx.moveTo(sx, sy);

  if (horizontalFirst) {
    const dx = tx - sx;
    if (Math.abs(dx) < cornerRadius * 2) {
      // skip fancy corners
      ctx.lineTo(tx, sy);
      ctx.lineTo(tx, ty);
      return;
    }
    const cornerX1 = (sx + tx) / 2 - Math.sign(dx) * cornerRadius;
    ctx.lineTo(cornerX1, sy);
    ctx.arcTo(
      (sx + tx) / 2,
      sy,
      (sx + tx) / 2,
      sy + cornerRadius * Math.sign(ty - sy),
      cornerRadius,
    );
    const cornerY2 = ty - Math.sign(ty - sy) * cornerRadius;
    ctx.lineTo((sx + tx) / 2, cornerY2);
    ctx.arcTo(
      (sx + tx) / 2,
      ty,
      (sx + tx) / 2 + Math.sign(dx) * cornerRadius,
      ty,
      cornerRadius,
    );
    ctx.lineTo(tx, ty);
  } else {
    const dy = ty - sy;
    if (Math.abs(dy) < cornerRadius * 2) {
      // skip fancy corners
      ctx.lineTo(sx, ty);
      return;
    }
    const cornerY1 = (sy + ty) / 2 - Math.sign(dy) * cornerRadius;
    ctx.lineTo(sx, cornerY1);
    ctx.arcTo(
      sx,
      (sy + ty) / 2,
      sx + cornerRadius * Math.sign(tx - sx),
      (sy + ty) / 2,
      cornerRadius,
    );
    const cornerX2 = tx - Math.sign(tx - sx) * cornerRadius;
    ctx.lineTo(cornerX2, (sy + ty) / 2);
    ctx.arcTo(
      tx,
      (sy + ty) / 2,
      tx,
      (sy + ty) / 2 + Math.sign(dy) * cornerRadius,
      cornerRadius,
    );
    ctx.lineTo(tx, ty);
  }
}
