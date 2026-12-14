export function getCropSourceRect(naturalWidth, naturalHeight, targetWidth, targetHeight, zoom = 1, x = 50, y = 50) {
  const dimensions = [naturalWidth, naturalHeight, targetWidth, targetHeight, zoom];
  if (!dimensions.every(value => Number.isFinite(value) && value > 0)) {
    throw new RangeError('Wymiary obrazu, kadru i zoom muszą być dodatnie.');
  }
  const positionX = Number.isFinite(x) ? Math.min(100, Math.max(0, x)) : 50;
  const positionY = Number.isFinite(y) ? Math.min(100, Math.max(0, y)) : 50;
  const scale = Math.max(targetWidth / naturalWidth, targetHeight / naturalHeight) * zoom;
  const sw = targetWidth / scale;
  const sh = targetHeight / scale;
  const maxSx = Math.max(0, naturalWidth - sw);
  const maxSy = Math.max(0, naturalHeight - sh);
  return {
    sx: maxSx * positionX / 100,
    sy: maxSy * positionY / 100,
    sw,
    sh,
  };
}

export function getCropPreviewStyle(naturalWidth, naturalHeight, zoom = 1, x = 50, y = 50) {
  if (![naturalWidth, naturalHeight, zoom].every(value => Number.isFinite(value) && value > 0)) {
    throw new RangeError('Wymiary obrazu i zoom muszą być dodatnie.');
  }
  const positionX = Number.isFinite(x) ? Math.min(100, Math.max(0, x)) : 50;
  const positionY = Number.isFinite(y) ? Math.min(100, Math.max(0, y)) : 50;
  const frameAspect = 4 / 3;
  const baseWidth = Math.max(100, 100 * (naturalWidth / naturalHeight) / frameAspect);
  const width = baseWidth * zoom;
  const height = width * naturalHeight / naturalWidth * frameAspect;
  return {
    '--crop-width': `${width}%`,
    '--crop-height': `${height}%`,
    '--crop-left': `${-Math.max(0, width - 100) * positionX / 100}%`,
    '--crop-top': `${-Math.max(0, height - 100) * positionY / 100}%`,
  };
}
