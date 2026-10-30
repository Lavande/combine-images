/*! combine-images | MIT | https://photomerge.app/developers/combine-images/ */

const DIRECTIONS = ['horizontal', 'vertical', 'grid'];
const FITS = ['cover', 'contain'];
const LABEL_POSITIONS = ['top-left', 'top-center', 'bottom-left', 'bottom-center'];

function finite(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function nonNegative(value, fallback, name) {
  const n = finite(value, fallback);
  if (n < 0) throw new RangeError(`${name} must be 0 or more`);
  return n;
}

function median(values) {
  const sorted = values.slice().sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function autoColumns(count) {
  if (count <= 2) return count;
  if (count === 3) return 3;
  if (count === 4) return 2;
  return count <= 9 ? 3 : 4;
}

/** Width and height of any canvas image source, or of a plain { width, height } object. */
export function sizeOf(source) {
  if (!source) throw new TypeError('Image source is missing');
  const width = source.naturalWidth || source.videoWidth || source.displayWidth || source.width;
  const height = source.naturalHeight || source.videoHeight || source.displayHeight || source.height;
  if (!(width > 0) || !(height > 0)) throw new TypeError('Image source has no width or height (is it loaded?)');
  return { width, height };
}

/**
 * Work out where each image goes. Pure math: no canvas, no DOM.
 * @param {Array<{width:number,height:number}>} sizes
 * @param {object} [options]
 */
export function computeLayout(sizes, options = {}) {
  if (!Array.isArray(sizes) || sizes.length === 0) throw new TypeError('computeLayout needs at least one image size');
  const list = sizes.map(sizeOf);
  const direction = options.direction ?? 'horizontal';
  if (!DIRECTIONS.includes(direction)) throw new RangeError(`direction must be one of ${DIRECTIONS.join(', ')}`);
  const gap = nonNegative(options.gap, 0, 'gap');
  const padding = nonNegative(options.padding, 0, 'padding');
  const cells = [];

  if (direction === 'horizontal') {
    // Every image keeps its aspect ratio and is scaled to one shared row height.
    const rowHeight = finite(options.height, Math.min(...list.map(s => s.height)));
    if (!(rowHeight > 0)) throw new RangeError('height must be more than 0');
    let x = padding;
    list.forEach((s, index) => {
      const width = s.width * rowHeight / s.height;
      cells.push({ index, x, y: padding, width, height: rowHeight });
      x += width + gap;
    });
    return finish(x - gap + padding, rowHeight + padding * 2, cells);
  }

  if (direction === 'vertical') {
    // Every image keeps its aspect ratio and is scaled to one shared column width.
    const columnWidth = finite(options.width, Math.min(...list.map(s => s.width)));
    if (!(columnWidth > 0)) throw new RangeError('width must be more than 0');
    let y = padding;
    list.forEach((s, index) => {
      const height = s.height * columnWidth / s.width;
      cells.push({ index, x: padding, y, width: columnWidth, height });
      y += height + gap;
    });
    return finish(columnWidth + padding * 2, y - gap + padding, cells);
  }

  // Grid: equal cells, images fitted inside them, a short last row is centred.
  const count = list.length;
  const columns = options.columns === undefined || options.columns === 'auto'
    ? autoColumns(count)
    : Math.min(Math.max(1, Math.floor(finite(options.columns, 1))), count);
  const rows = Math.ceil(count / columns);
  const fit = options.fit ?? 'cover';
  if (!FITS.includes(fit)) throw new RangeError(`fit must be one of ${FITS.join(', ')}`);
  const cellWidth = finite(options.cellWidth, median(list.map(s => s.width)));
  const cellHeight = finite(options.cellHeight, cellWidth / median(list.map(s => s.width / s.height)));
  if (!(cellWidth > 0) || !(cellHeight > 0)) throw new RangeError('cellWidth and cellHeight must be more than 0');
  const width = columns * cellWidth + gap * (columns - 1) + padding * 2;
  const height = rows * cellHeight + gap * (rows - 1) + padding * 2;
  list.forEach((_s, index) => {
    const row = Math.floor(index / columns);
    const column = index - row * columns;
    const inRow = row === rows - 1 ? count - row * columns : columns;
    const x0 = (width - (inRow * cellWidth + gap * (inRow - 1))) / 2;
    cells.push({ index, x: x0 + column * (cellWidth + gap), y: padding + row * (cellHeight + gap), width: cellWidth, height: cellHeight, fit });
  });
  return finish(width, height, cells);
}

function finish(width, height, cells) {
  return { width: Math.max(1, Math.round(width)), height: Math.max(1, Math.round(height)), cells };
}

function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCell(ctx, image, cell) {
  const s = sizeOf(image);
  let { x, y, width: w, height: h } = cell;
  if (cell.fit) {
    const scale = cell.fit === 'cover' ? Math.max(w / s.width, h / s.height) : Math.min(w / s.width, h / s.height);
    const dw = s.width * scale, dh = s.height * scale;
    if (cell.fit === 'cover') { ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); }
    x += (w - dw) / 2; y += (h - dh) / 2; w = dw; h = dh;
  }
  ctx.drawImage(image, x, y, w, h);
}

function drawLabel(ctx, text, cell, o) {
  const fontSize = Math.max(11, Math.min(cell.width, cell.height) * o.labelSize);
  ctx.save();
  ctx.font = `600 ${fontSize}px ${o.labelFont}`;
  const padX = fontSize * 0.55, padY = fontSize * 0.3, margin = fontSize * 0.7;
  const boxW = ctx.measureText(text).width + padX * 2, boxH = fontSize + padY * 2;
  const x = o.labelPosition.endsWith('center') ? cell.x + (cell.width - boxW) / 2 : cell.x + margin;
  const y = o.labelPosition.startsWith('top') ? cell.y + margin : cell.y + cell.height - margin - boxH;
  ctx.fillStyle = o.labelBackground;
  roundRect(ctx, x, y, boxW, boxH, boxH / 2);
  ctx.fill();
  ctx.fillStyle = o.labelColor;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + padX, y + boxH / 2);
  ctx.restore();
}

/**
 * Draw images into a canvas using a layout from computeLayout. The canvas is resized to the layout.
 * Works with HTMLCanvasElement, OffscreenCanvas and Node canvases such as @napi-rs/canvas.
 */
export function drawLayout(canvas, images, layout, options = {}) {
  const o = {
    background: options.background === undefined ? '#ffffff' : options.background,
    radius: nonNegative(options.radius, 0, 'radius'),
    labels: options.labels || [],
    labelPosition: options.labelPosition ?? 'bottom-left',
    labelColor: options.labelColor ?? '#ffffff',
    labelBackground: options.labelBackground ?? 'rgba(0,0,0,0.6)',
    labelSize: finite(options.labelSize, 0.065),
    labelFont: options.labelFont ?? 'system-ui, -apple-system, "Segoe UI", Helvetica, Arial, sans-serif',
  };
  if (!LABEL_POSITIONS.includes(o.labelPosition)) throw new RangeError(`labelPosition must be one of ${LABEL_POSITIONS.join(', ')}`);
  const scale = finite(options.scale, 1);
  if (!(scale > 0)) throw new RangeError('scale must be more than 0');
  canvas.width = Math.max(1, Math.round(layout.width * scale));
  canvas.height = Math.max(1, Math.round(layout.height * scale));
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.scale(scale, scale);
  if (o.background) {
    ctx.fillStyle = o.background;
    ctx.fillRect(0, 0, layout.width, layout.height);
  }
  for (const cell of layout.cells) {
    ctx.save();
    if (o.radius > 0) { roundRect(ctx, cell.x, cell.y, cell.width, cell.height, o.radius); ctx.clip(); }
    drawCell(ctx, images[cell.index], cell);
    ctx.restore();
  }
  layout.cells.forEach(cell => {
    const text = o.labels[cell.index];
    if (text) drawLabel(ctx, String(text), cell, o);
  });
  ctx.restore();
  return canvas;
}

async function loadSource(source, loadImage) {
  if (typeof source === 'string' || (typeof URL !== 'undefined' && source instanceof URL) || (typeof Blob !== 'undefined' && source instanceof Blob)) {
    if (loadImage) return loadImage(source);
    if (typeof createImageBitmap !== 'function') throw new TypeError('Pass a loadImage option to load URLs, paths or buffers outside the browser');
    const blob = source instanceof Blob ? source : await (await fetch(source)).blob();
    try { return await createImageBitmap(blob, { imageOrientation: 'from-image' }); } catch { return createImageBitmap(blob); }
  }
  if (loadImage && !(source.width > 0 || source.naturalWidth > 0)) return loadImage(source);
  return source;
}

function defaultCanvas() {
  if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(1, 1);
  if (typeof document !== 'undefined') return document.createElement('canvas');
  throw new TypeError('No canvas available: pass createCanvas (for example from @napi-rs/canvas)');
}

/**
 * Load, lay out and draw images in one call. Returns the canvas.
 * Sources can be loaded images, ImageBitmaps, canvases, Blobs/Files or URLs (URLs and Blobs in the browser,
 * or anything your loadImage option accepts).
 */
export async function combineImages(sources, options = {}) {
  if (!sources || sources.length === 0) throw new TypeError('combineImages needs at least one image');
  const images = await Promise.all(Array.from(sources, s => loadSource(s, options.loadImage)));
  const layout = computeLayout(images, options);
  let scale = finite(options.scale, 1);
  const maxSide = finite(options.maxSize, Infinity);
  if (Math.max(layout.width, layout.height) * scale > maxSide) scale = maxSide / Math.max(layout.width, layout.height);
  const canvas = options.canvas || (options.createCanvas ? options.createCanvas(1, 1) : defaultCanvas());
  return drawLayout(canvas, images, layout, { ...options, scale });
}

/** Encode a browser canvas (HTMLCanvasElement or OffscreenCanvas) to a Blob. */
export function canvasToBlob(canvas, type = 'image/png', quality) {
  if (typeof canvas.convertToBlob === 'function') return canvas.convertToBlob({ type, quality });
  return new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('Canvas could not be encoded')), type, quality));
}
