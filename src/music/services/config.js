const env = import.meta.env;

export const musicProviderConfig = {
  youtubeApiKey: env.VITE_YOUTUBE_API_KEY?.trim() || '',
  jamendoClientId: env.VITE_JAMENDO_CLIENT_ID?.trim() || '',
  soundCloudApiBaseUrl: env.VITE_SOUNDCLOUD_API_BASE_URL?.trim().replace(/\/+$/, '') || '',
};

export const musicProviderStatus = [
  {
    id: 'youtube',
    label: 'YouTube',
    configured: Boolean(musicProviderConfig.youtubeApiKey),
  },
  {
    id: 'jamendo',
    label: 'Jamendo · CC',
    configured: Boolean(musicProviderConfig.jamendoClientId),
  },
  {
    id: 'soundcloud',
    label: 'SoundCloud',
    configured: Boolean(musicProviderConfig.soundCloudApiBaseUrl),
  },
];
