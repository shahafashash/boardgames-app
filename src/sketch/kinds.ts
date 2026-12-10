/**
 * The kinds of Sketch the app can draw, each one entry: the schema the second
 * model call fills (game objects, never coordinates), what the model is told
 * about it, how its fill is read, and how it is laid out. Pure: the server
 * uses the first three, phones the last. Adding a kind means adding its
 * module and one entry here.
 */

import { anatomyGuide, anatomySchema, layoutAnatomy, readAnatomy, type AnatomySketch } from "./anatomy";
import type { Drawing } from "./drawing";
import { flowchartGuide, flowchartSchema, layoutFlowchart, readFlowchart, type FlowchartSketch } from "./flowchart";
import { gridGuide, gridSchema, layoutGrid, readGrid, type GridSketch } from "./grid";
import { layoutScene, readScene, sceneGuide, sceneSchema, type SceneSketch } from "./scene";

export type SketchKind<Content> = {
  /** JSON Schema forced on the model. */
  schema: object;
  /** What the model is told about drawing this kind. */
  guide: string;
  /** The model's fill, tidied; null when there is nothing to draw. */
  read(raw: unknown): Content | null;
  /** Every shape placed by the app. */
  layout(content: Content): Drawing;
};

export const SKETCH_KINDS = {
  flowchart: { schema: flowchartSchema, guide: flowchartGuide, read: readFlowchart, layout: layoutFlowchart } satisfies SketchKind<FlowchartSketch>,
  grid: { schema: gridSchema, guide: gridGuide, read: readGrid, layout: layoutGrid } satisfies SketchKind<GridSketch>,
  scene: { schema: sceneSchema, guide: sceneGuide, read: readScene, layout: layoutScene } satisfies SketchKind<SceneSketch>,
  anatomy: { schema: anatomySchema, guide: anatomyGuide, read: readAnatomy, layout: layoutAnatomy } satisfies SketchKind<AnatomySketch>,
};

export type SketchKindName = keyof typeof SKETCH_KINDS;

/** What each kind's fill looks like once read. */
export type SketchContent = { [K in SketchKindName]: Parameters<(typeof SKETCH_KINDS)[K]["layout"]>[0] };

export function isSketchKind(kind: unknown): kind is SketchKindName {
  return typeof kind === "string" && Object.hasOwn(SKETCH_KINDS, kind);
}

/** Lay out a stored Sketch of any kind. */
export function layoutSketch<K extends SketchKindName>(kind: K, content: SketchContent[K]): Drawing {
  return (SKETCH_KINDS[kind] as SketchKind<SketchContent[K]>).layout(content);
}
