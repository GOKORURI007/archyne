import type { Shape } from "../model/types";

export const SHAPE_PREVIEW: Record<Shape, string> = {
  square: "M2,2 h44 v20 h-44 Z",
  round: "M8,2 h32 a6,6 0 0 1 6,6 v8 a6,6 0 0 1 -6,6 h-32 a6,6 0 0 1 -6,-6 v-8 a6,6 0 0 1 6,-6",
  stadium: "M12,2 h24 a10,10 0 0 1 0,20 h-24 a10,10 0 0 1 0,-20",
  subroutine: "M2,2 h44 v20 h-44 Z M7,2 v20 M41,2 v20",
  cylinder: "M2,6 a22,4 0 0 1 44,0 v12 a22,4 0 0 1 -44,0 Z M2,6 a22,4 0 0 0 44,0",
  circle: "M24,2 a10,10 0 1 1 0,20 a10,10 0 1 1 0,-20",
  doublecircle:
    "M24,2 a10,10 0 1 1 0,20 a10,10 0 1 1 0,-20 M24,5 a7,7 0 1 1 0,14 a7,7 0 1 1 0,-14",
  diamond: "M24,1 L46,12 L24,23 L2,12 Z",
  hexagon: "M10,2 h28 l8,10 l-8,10 h-28 l-8,-10 Z",
  odd: "M2,12 L10,2 h36 v20 h-36 Z",
  trapezoid: "M10,2 h28 l8,20 h-44 Z",
  inv_trapezoid: "M2,2 h44 l-8,20 h-28 Z",
  lean_right: "M9,2 h37 l-7,20 h-37 Z",
  lean_left: "M2,2 h37 l7,20 h-37 Z",
};
