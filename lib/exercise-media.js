const BUCKET = 'exercise-media';

export function getExerciseMediaStoragePath(value) {
  if (!value || typeof value !== 'string') return null;
  const raw = value.trim();
  if (!raw) return null;

  if (/^https?:\/\//i.test(raw)) {
    try {
      const url = new URL(raw);
      const marker = `/storage/v1/object/`;
      const markerIndex = url.pathname.indexOf(marker);
      if (markerIndex < 0) return null;
      const remainder = url.pathname.slice(markerIndex + marker.length);
      const match = remainder.match(/^(?:public|sign|authenticated)\/exercise-media\/(.+)$/);
      if (!match) return null;
      return match[1].split('/').map(part => decodeURIComponent(part)).join('/');
    } catch {
      return null;
    }
  }

  return raw.replace(/^\/+/, '');
}

export async function signExerciseMediaRows(sb, rows, expiresIn = 3600) {
  const safeRows = Array.isArray(rows) ? rows : [];
  const paths = [...new Set(safeRows.flatMap(row => [
    getExerciseMediaStoragePath(row?.photo1_url),
    getExerciseMediaStoragePath(row?.photo2_url),
  ]).filter(Boolean))];

  if (!paths.length) return safeRows;

  const { data, error } = await sb.storage.from(BUCKET).createSignedUrls(paths, expiresIn);
  if (error) throw error;

  const signedByPath = new Map((data || []).map(item => [item.path, item.signedUrl]));
  const resolve = value => {
    const path = getExerciseMediaStoragePath(value);
    if (!path) return value || '';
    return signedByPath.get(path) || '';
  };

  return safeRows.map(row => ({
    ...row,
    photo1_url: resolve(row?.photo1_url),
    photo2_url: resolve(row?.photo2_url),
  }));
}
