import { musicProviderConfig } from './config.js';

function getProxyUrl(path, params = {}) {
  const baseUrl = musicProviderConfig.soundCloudApiBaseUrl;
  if (!baseUrl) {
    throw new Error('SoundCloud needs an authorized server endpoint in VITE_SOUNDCLOUD_API_BASE_URL.');
  }

  let url;
  try {
    url = new URL(`${baseUrl}/${path}`);
  } catch {
    throw new Error('VITE_SOUNDCLOUD_API_BASE_URL must be a valid absolute URL.');
  }
  if (url.protocol !== 'https:' && url.hostname !== 'localhost') {
    throw new Error('The SoundCloud API endpoint must use HTTPS.');
  }
  Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, String(value)));
  return url;
}

async function requestTracks(path, params, signal) {
  const response = await fetch(getProxyUrl(path, params), {
    signal,
    headers: { Accept: 'application/json' },
  });
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error('The SoundCloud endpoint returned an unreadable response.');
  }

  if (!response.ok) {
    throw new Error(data.error || `SoundCloud request failed (${response.status}).`);
  }
  const tracks = Array.isArray(data) ? data : data.collection;
  if (!Array.isArray(tracks)) {
    throw new Error('The SoundCloud endpoint must return an array of official track records.');
  }
  return tracks.map(normalizeSoundCloudTrack).filter(Boolean);
}

function normalizeSoundCloudTrack(track) {
  const sourceUrl = track.permalink_url;
  if (!track.id || !sourceUrl) return null;

  let parsedUrl;
  try {
    parsedUrl = new URL(sourceUrl);
  } catch {
    return null;
  }
  if (parsedUrl.protocol !== 'https:' || !/(^|\.)soundcloud\.com$/i.test(parsedUrl.hostname)) return null;

  return {
    id: `soundcloud:${track.id}`,
    provider: 'soundcloud',
    providerId: String(track.id),
    title: track.title || 'Untitled track',
    artist: track.user?.username || 'SoundCloud artist',
    thumbnail: track.artwork_url?.replace('-large', '-t300x300') || track.user?.avatar_url || '',
    sourceUrl: parsedUrl.href,
    duration: Math.floor((Number(track.duration) || 0) / 1000),
  };
}

export function searchSoundCloudTracks(query, signal) {
  return requestTracks('tracks', { query, limit: 12 }, signal);
}

export function getTrendingSoundCloud(signal) {
  return requestTracks('charts', { kind: 'trending', genre: 'all-music', limit: 12 }, signal);
}
