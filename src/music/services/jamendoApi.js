import { musicProviderConfig } from './config.js';

const API_BASE = 'https://api.jamendo.com/v3.0';

function requireClientId() {
  if (!musicProviderConfig.jamendoClientId) {
    throw new Error('Jamendo search needs VITE_JAMENDO_CLIENT_ID in .env.local.');
  }
}

async function requestTracks(params, signal) {
  requireClientId();
  const url = new URL(`${API_BASE}/tracks/`);
  Object.entries({
    client_id: musicProviderConfig.jamendoClientId,
    format: 'json',
    limit: 18,
    audioformat: 'mp31',
    imagesize: 300,
    include: 'musicinfo+licenses',
    ...params,
  }).forEach(([key, value]) => url.searchParams.set(key, String(value)));

  const response = await fetch(url, { signal });
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error('Jamendo returned an unreadable response.');
  }

  if (!response.ok || data.headers?.status === 'failed') {
    throw new Error(data.headers?.error_message || `Jamendo request failed (${response.status}).`);
  }
  return (data.results || []).map(normalizeJamendoTrack).filter(Boolean);
}

function normalizeJamendoTrack(track) {
  if (!track.id || !track.audio) return null;
  let streamUrl;
  try {
    streamUrl = new URL(track.audio);
  } catch {
    return null;
  }
  if (streamUrl.protocol !== 'https:') return null;

  return {
    id: `jamendo:${track.id}`,
    provider: 'jamendo',
    providerId: String(track.id),
    title: track.name || 'Untitled track',
    artist: track.artist_name || 'Independent artist',
    thumbnail: track.album_image || track.image || '',
    sourceUrl: track.shareurl || `https://www.jamendo.com/track/${encodeURIComponent(track.id)}`,
    streamUrl: streamUrl.href,
    licenseUrl: track.license_ccurl || '',
    duration: Number(track.duration) || 0,
  };
}

export function searchJamendoTracks(query, signal) {
  return requestTracks({ search: query, type: 'albumtrack+single' }, signal);
}

export function getPopularJamendoTracks(signal) {
  return requestTracks({ order: 'popularity_total', type: 'albumtrack+single' }, signal);
}
