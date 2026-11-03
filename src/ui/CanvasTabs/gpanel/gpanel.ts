import * as PIXI from "pixi.js";

/**
 * Flood fill optimized using PixiJS.
 * Goes along the edge to draw lines and uses PixiJS
 * to fill the center.
 * @param app Active PixiJS application
 * @param x The x coordinate to start filling from
 * @param y The y coordinate to start filling from
 * @param color The color to fill in
 * @param alpha The alpha value to fill in
 * @param colorToReplace If defined, only fills in if it matches the color at (x,y)
 */
export function borderFill(
  app: PIXI.Application,
  x: number,
  y: number,
  color: number,
  alpha: number,
  colorToReplace?: number,
) {
  const graphics = new PIXI.Graphics();
  const width = app.canvas.width;
  const height = app.canvas.height;
  app.render(); // important for the correct pixels to be extracted
  const pixels = app.renderer.extract.pixels(graphics);

  const getPixel = (x: number, y: number) => {
    const i = 4 * (x + y * width);
    return (
      (pixels.pixels[i] << 16) +
      (pixels.pixels[i + 1] << 8) +
      pixels.pixels[i + 2]
    );
  };

  let initialValue = colorToReplace;
  const pixelColor = getPixel(x, y);
  if (initialValue === undefined) {
    initialValue = pixelColor;
  } else if (pixelColor !== colorToReplace) {
    // abort if pixel on (x,y) doesn't match colorToReplace
    return;
  }

  // Move to the bottom until we hit an edge
  while (true) {
    if (y >= height - 1 || getPixel(x, y + 1) !== initialValue) break;
    y++;
  }

  const startX = x;
  const startY = y;

  const isValid = (x: number, y: number) =>
    x >= 0 &&
    x < width &&
    y >= 0 &&
    y < height &&
    getPixel(x, y) === initialValue;

  app.stage.addChild(graphics);
  graphics.moveTo(x, y);

  // go in counter-clockwise direction
  const directions = [
    [1, 0],
    [0, -1],
    [-1, 0],
    [0, 1],
  ];
  let dir = 0;
  do {
    let [xp, yp] = [x, y];
    for (let i = 0; i < 4; i++) {
      const newDir = (dir + 3 + i) % 4;
      [xp, yp] = [x + directions[newDir][0], y + directions[newDir][1]];
      if (isValid(xp, yp)) {
        dir = newDir;
        break;
      } else if (i == 3) {
        // There won't be a valid direction if fill is used on a single pixel
        graphics.rect(x, y, 1, 1);
        return;
      }
    }
    [x, y] = [xp, yp];
    graphics.lineTo(x, y);
    graphics.rect(x, y, 1, 1);
  } while (x != startX || y != startY);
  graphics.fill({ color, alpha });
}

/**
 * Takes a screenshot of the PixiJS application and returns a texture.
 * Defined here rather than in gpanel_core.py because `takeScreenshot` uses
 * a Python-reserved keyword pattern.
 */
export function takeScreenshot(app: PIXI.Application) {
  return app.renderer.generateTexture({
    target: app.stage,
    frame: app.screen,
    antialias: true,
  });
}
