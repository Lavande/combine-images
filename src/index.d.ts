export type Direction = 'horizontal' | 'vertical' | 'grid';
export type Fit = 'cover' | 'contain';
export type LabelPosition = 'top-left' | 'top-center' | 'bottom-left' | 'bottom-center';

export interface Size {
  width: number;
  height: number;
}

export interface LayoutOptions {
  /** 'horizontal' (one row), 'vertical' (one column) or 'grid'. Default 'horizontal'. */
  direction?: Direction;
  /** Space between images, in output pixels. Default 0. */
  gap?: number;
  /** Space around the whole result, in output pixels. Default 0. */
  padding?: number;
  /** Horizontal: shared row height. Default: the shortest image's height. */
  height?: number;
  /** Vertical: shared column width. Default: the narrowest image's width. */
  width?: number;
  /** Grid: number of columns, or 'auto'. Default 'auto'. */
  columns?: number | 'auto';
  /** Grid: cell width. Default: the median image width. */
  cellWidth?: number;
  /** Grid: cell height. Default: cellWidth divided by the median aspect ratio. */
  cellHeight?: number;
  /** Grid: crop images to fill cells ('cover') or show them whole ('contain'). Default 'cover'. */
  fit?: Fit;
}

export interface Cell {
  /** Position of the image in the input array. */
  index: number;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Set for grid cells only. */
  fit?: Fit;
}

export interface Layout {
  width: number;
  height: number;
  cells: Cell[];
}

export interface DrawOptions {
  /** CSS color, or null/'' for a transparent background. Default '#ffffff'. */
  background?: string | null;
  /** Corner radius of each image, in output pixels. Default 0. */
  radius?: number;
  /** Text drawn on each image, by input index. */
  labels?: Array<string | null | undefined>;
  labelPosition?: LabelPosition;
  labelColor?: string;
  labelBackground?: string;
  /** Font size as a share of the shorter cell side. Default 0.065. */
  labelSize?: number;
  labelFont?: string;
  /** Multiply the output size, e.g. 0.5 for a half-size preview. Default 1. */
  scale?: number;
}

/** Anything with width/height that a 2D context can draw. */
export type DrawableImage = CanvasImageSource | { width: number; height: number };

export interface CanvasLike {
  width: number;
  height: number;
  getContext(type: '2d'): any;
}

export interface CombineOptions extends LayoutOptions, DrawOptions {
  /** Longest side of the output; the result is scaled down to fit. */
  maxSize?: number;
  /** Draw into this canvas instead of creating one. */
  canvas?: CanvasLike;
  /** Create the output canvas, e.g. `createCanvas` from @napi-rs/canvas in Node. */
  createCanvas?: (width: number, height: number) => CanvasLike;
  /** Load a source that is not already an image, e.g. `loadImage` from @napi-rs/canvas in Node. */
  loadImage?: (source: any) => Promise<DrawableImage> | DrawableImage;
}

export function sizeOf(source: DrawableImage | Size): Size;
export function computeLayout(sizes: Array<DrawableImage | Size>, options?: LayoutOptions): Layout;
export function drawLayout<C extends CanvasLike>(canvas: C, images: DrawableImage[], layout: Layout, options?: DrawOptions): C;
export function combineImages<C extends CanvasLike = HTMLCanvasElement | OffscreenCanvas>(
  sources: ArrayLike<DrawableImage | Blob | string | URL | unknown>,
  options?: CombineOptions
): Promise<C>;
export function canvasToBlob(canvas: HTMLCanvasElement | OffscreenCanvas, type?: string, quality?: number): Promise<Blob>;
