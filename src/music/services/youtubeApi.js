import { musicProviderConfig } from './config.js';

const API_BASE = 'https://www.googleapis.com/youtube/v3';

function requireApiKey() {
  if (!musicProviderConfig.youtubeApiKey) {
    throw new Error('YouTube search needs VITE_YOUTUBE_API_KEY in .env.local.');
  }
}

async function request(endpoint, params, signal) {
  requireApiKey();
  const url = new URL(`${API_BASE}/${endpoint}`);
  Object.entries({
    ...params,
    key: musicProviderConfig.youtubeApiKey,
  }).forEach(([key, value]) => url.searchParams.set(key, String(value)));

  const response = await fetch(url, { signal });
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error('YouTube returned an unreadable response.');
  }

  if (!response.ok) {
    throw new Error(data.error?.message || `YouTube request failed (${response.status}).`);
  }
  return data;
}

function parseDuration(value = '') {
  const match = value.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!match) return 0;
  return Number(match[1] || 0) * 3600 + Number(match[2] || 0) * 60 + Number(match[3] || 0);
}

function normalizeVideo(video) {
  const videoId = typeof video.id === 'string' ? video.id : video.id?.videoId;
  if (!videoId || !video.snippet) return null;

  return {
    id: `youtube:${videoId}`,
    provider: 'youtube',
    providerId: videoId,
    title: video.snippet.title || 'Untitled video',
    artist: video.snippet.channelTitle || 'YouTube creator',
    thumbnail: video.snippet.thumbnails?.medium?.url
      || video.snippet.thumbnails?.high?.url
      || video.snippet.thumbnails?.default?.url
      || '',
    sourceUrl: `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`,
    duration: parseDuration(video.contentDetails?.duration),
  };
}

function normalizeArtist(channel) {
  const channelId = channel.id?.channelId;
  if (!channelId || !channel.snippet) return null;
  return {
    id: `youtube-artist:${channelId}`,
    provider: 'youtube',
    providerId: channelId,
    title: channel.snippet.title || 'Untitled channel',
    description: channel.snippet.description || '',
    thumbnail: channel.snippet.thumbnails?.medium?.url
      || channel.snippet.thumbnails?.default?.url
      || '',
    sourceUrl: `https://www.youtube.com/channel/${encodeURIComponent(channelId)}`,
  };
}

export async function searchYouTubeTracks(query, signal) {
  const data = await request('search', {
    part: 'snippet',
    q: query,
    type: 'video',
    videoCategoryId: '10',
    videoEmbeddable: 'true',
    videoSyndicated: 'true',
    safeSearch: 'moderate',
    maxResults: 18,
  }, signal);
  return (data.items || []).map(normalizeVideo).filter(Boolean);
}

export async function searchYouTubeArtists(query, signal) {
  const data = await request('search', {
    part: 'snippet',
    q: query,
    type: 'channel',
    order: 'viewCount',
    maxResults: 12,
  }, signal);
  return (data.items || []).map(normalizeArtist).filter(Boolean);
}

export async function getTrendingYouTube(signal) {
  const data = await request('videos', {
    part: 'snippet,contentDetails',
    chart: 'mostPopular',
    videoCategoryId: '10',
    regionCode: 'IN',
    maxResults: 18,
  }, signal);
  return (data.items || []).map(normalizeVideo).filter(Boolean);
}
