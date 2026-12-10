const featuredVideos = [
  {
    videoId: 'BddP6PYo2gs',
    title: 'Kesariya',
    artist: 'Arijit Singh · Pritam',
    categories: ['Bollywood', 'Hindi'],
  },
  {
    videoId: 'VAdGW7QDJiU',
    title: 'Chaleya',
    artist: 'Arijit Singh · Shilpa Rao',
    categories: ['Bollywood', 'Hindi'],
  },
  {
    videoId: 'k4yXQkG2s1E',
    title: 'Kala Chashma',
    artist: 'Amar Arshi · Badshah · Neha Kakkar',
    categories: ['Bollywood', 'Hindi'],
  },
  {
    videoId: 'II2EO3Nw4m0',
    title: 'Badtameez Dil',
    artist: 'Benny Dayal · Shefali Alvares · Pritam',
    categories: ['Bollywood', 'Hindi'],
  },
  {
    videoId: 'VNs_cCtdbPc',
    title: 'Brown Munde',
    artist: 'AP Dhillon · Gurinder Gill · Shinda Kahlon',
    categories: ['Punjabi'],
  },
  {
    videoId: 'JGwWNGJdvx8',
    title: 'Shape of You',
    artist: 'Ed Sheeran',
    categories: ['English'],
  },
  {
    videoId: '2Vv-BfVoq4g',
    title: 'Perfect',
    artist: 'Ed Sheeran',
    categories: ['English'],
  },
  {
    videoId: '4NRXx6U8ABQ',
    title: 'Blinding Lights',
    artist: 'The Weeknd',
    categories: ['English'],
  },
];

export const featuredTracks = featuredVideos.map((video) => ({
  id: `youtube:${video.videoId}`,
  provider: 'youtube',
  providerId: video.videoId,
  title: video.title,
  artist: video.artist,
  thumbnail: `https://i.ytimg.com/vi/${video.videoId}/hqdefault.jpg`,
  sourceUrl: `https://www.youtube.com/watch?v=${video.videoId}`,
  duration: 0,
  categories: video.categories,
}));

export function searchFeaturedTracks(query = '', category = 'all') {
  const normalizedQuery = query.trim().toLowerCase();
  return featuredTracks.filter((track) => {
    const matchesCategory = category === 'all' || track.categories.includes(category);
    const searchableText = `${track.title} ${track.artist} ${track.categories.join(' ')}`.toLowerCase();
    return matchesCategory && (!normalizedQuery || searchableText.includes(normalizedQuery));
  });
}
