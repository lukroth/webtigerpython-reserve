import * as PIXI from "pixi.js";
import * as Tess2 from "tess2-ts";

export function triangulate(
  points: number[],
  vertices: number[],
  verticesStride: number,
  verticesOffset: number,
  indices: number[],
  indicesOffset: number,
) {
  if (points.length >= 6) {
    // Tesselate
    const res = Tess2.tesselate({
      contours: [points],
      windingRule: Tess2.WINDING_NONZERO,
      elementType: Tess2.POLYGONS,
      polySize: 3,
      vertexSize: 2,
    });

    if (!res?.elements.length) {
      return;
    }

    const vrt = res.vertices;
    const elm = res.elements;

    const vertPos = vertices.length / 2;

    for (var i = 0; i < elm.length; i++) {
      indices.push(elm[i] + vertPos);
    }

    for (let i = 0; i < vrt.length; i++) {
      vertices.push(vrt[i]);
    }
  }
}
export class TessGraphics extends PIXI.Graphics {
  constructor() {
    super();
    this.onRender = () => {
      PIXI.buildPolygon.triangulate = triangulate;
    };
  }
  render(renderer: any) {
    PIXI.buildPolygon.triangulate = triangulate;
    renderer.render(renderer);
  }
}
