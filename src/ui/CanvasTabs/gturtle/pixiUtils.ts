import * as PIXI from "pixi.js";
import * as Tess2 from "tess2-ts";

export function triangulate(graphicsData: any, graphicsGeometry: any) {
  let points = graphicsData.points;
  const holes = graphicsData.holes;
  const verts = graphicsGeometry.points;
  const indices = graphicsGeometry.indices;

  if (points.length >= 6) {
    const holeArray = [];
    // Comming soon
    for (let i = 0; i < holes.length; i++) {
      const hole = holes[i];

      holeArray.push(points.length / 2);
      points = points.concat(hole.points);
    }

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

    const vertPos = verts.length / 2;

    for (var i = 0; i < elm.length; i++) {
      indices.push(elm[i] + vertPos);
    }

    for (let i = 0; i < vrt.length; i++) {
      verts.push(vrt[i]);
    }
  }
}
export class TessGraphics extends PIXI.Graphics {
  render(r: any) {
    PIXI.graphicsUtils.buildPoly.triangulate = triangulate;
    super.render(r);
  }
}
