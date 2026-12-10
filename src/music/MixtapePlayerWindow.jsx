import { useEffect, useMemo, useRef, useState } from 'react';
import { musicProviderStatus } from './services/config.js';
import {
  getPopularJamendoTracks,
  searchJamendoTracks,
} from './services/jamendoApi.js';
import {
  getTrendingSoundCloud,
  searchSoundCloudTracks,
} from './services/soundcloudApi.js';
import {
  getTrendingYouTube,
  searchYouTubeArtists,
  searchYouTubeTracks,
} from './services/youtubeApi.js';
import { featuredTracks, searchFeaturedTracks } from './services/featuredTracks.js';
import { useMusicPlayer } from './store/MusicPlayerContext.jsx';
import './mixtape-player.css';

const categories = [
  { id: 'all', label: 'All' },
  { id: 'Bollywood', label: 'Bollywood' },
  { id: 'Hindi', label: 'Hindi' },
  { id: 'Punjabi', label: 'Punjabi' },
  { id: 'English', label: 'English' },
];

let youtubeApiPromise;
let soundCloudApiPromise;

function loadYouTubeApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (youtubeApiPromise) return youtubeApiPromise;

  youtubeApiPromise = new Promise((resolve, reject) => {
    const scriptUrl = 'https://www.youtube.com/iframe_api';
    const existingScript = document.querySelector(`script[src="${scriptUrl}"]`);
    const previousReady = window.onYouTubeIframeAPIReady;
    const handleReady = () => {
      if (typeof previousReady === 'function') previousReady();
      resolve(window.YT);
    };
    const handleError = () => {
      reject(new Error('The official YouTube player could not be loaded.'));
    };

    window.onYouTubeIframeAPIReady = handleReady;
    if (existingScript) {
      existingScript.addEventListener('error', handleError, { once: true });
    } else {
      const script = document.createElement('script');
      script.src = scriptUrl;
      script.async = true;
      script.onerror = handleError;
      document.head.appendChild(script);
    }
  }).catch((error) => {
    youtubeApiPromise = null;
    throw error;
  });

  return youtubeApiPromise;
}

function loadSoundCloudApi() {
  if (window.SC?.Widget) return Promise.resolve(window.SC);
  if (soundCloudApiPromise) return soundCloudApiPromise;

  soundCloudApiPromise = new Promise((resolve, reject) => {
    const scriptUrl = 'https://w.soundcloud.com/player/api.js';
    const existingScript = document.querySelector(`script[src="${scriptUrl}"]`);
    const handleLoad = () => {
      if (window.SC?.Widget) resolve(window.SC);
      else reject(new Error('The SoundCloud player API did not initialize.'));
    };
    const handleError = () => {
      reject(new Error('The official SoundCloud player could not be loaded.'));
    };

    if (existingScript) {
      existingScript.addEventListener('load', handleLoad, { once: true });
      existingScript.addEventListener('error', handleError, { once: true });
    } else {
      const script = document.createElement('script');
      script.src = scriptUrl;
      script.async = true;
      script.onload = handleLoad;
      script.onerror = handleError;
      document.head.appendChild(script);
    }
  }).catch((error) => {
    soundCloudApiPromise = null;
    throw error;
  });

  return soundCloudApiPromise;
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const minutes = Math.floor(seconds / 60);
  const remainder = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${minutes}:${remainder}`;
}

function TrackRow({
  track,
  isCurrent,
  isPlaying,
  isLiked,
  canAdd,
  onPlay,
  onLike,
  onAdd,
  onRemove,
}) {
  return (
    <article className={`mixtape-track${isCurrent ? ' is-current' : ''}`}>
      <button
        className="mixtape-track-play"
        type="button"
        onClick={() => onPlay(track)}
        aria-label={`${isCurrent && isPlaying ? 'Pause' : 'Play'} ${track.title}`}
      >
        {isCurrent && isPlaying ? 'Ⅱ' : '▶'}
      </button>
      <div className="mixtape-track-art">
        {track.thumbnail
          ? <img src={track.thumbnail} alt="" loading="lazy" />
          : <span aria-hidden="true">♫</span>}
      </div>
      <div className="mixtape-track-info">
        <strong title={track.title}>{track.title}</strong>
        <span title={track.artist}>{track.artist}</span>
        <small>{track.provider}{track.duration ? ` · ${formatTime(track.duration)}` : ''}</small>
      </div>
      <div className="mixtape-track-actions">
        <button
          type="button"
          className={`mixtape-icon-button${isLiked ? ' is-liked' : ''}`}
          onClick={() => onLike(track)}
          aria-label={isLiked ? `Unlike ${track.title}` : `Like ${track.title}`}
          aria-pressed={isLiked}
        >♥</button>
        {onRemove
          ? (
            <button type="button" className="mixtape-icon-button" onClick={() => onRemove(track)} aria-label={`Remove ${track.title}`}>
              ×
            </button>
          )
          : (
            <button
              type="button"
              className="mixtape-icon-button"
              onClick={() => onAdd(track)}
              aria-label={`Add ${track.title} to playlist`}
              disabled={!canAdd}
              title={canAdd ? 'Add to selected playlist' : 'Create or select a playlist first'}
            >＋</button>
          )}
      </div>
      <a className="mixtape-track-source" href={track.sourceUrl} target="_blank" rel="noreferrer">
        Open source ↗
      </a>
      {track.licenseUrl && (
        <a className="mixtape-track-license" href={track.licenseUrl} target="_blank" rel="noreferrer">
          License ↗
        </a>
      )}
    </article>
  );
}

function YouTubePlayer({ track, isPlaying, volume, repeat, setPlaying, setProgress, onEnded, onError }) {
  const hostRef = useRef(null);
  const playerRef = useRef(null);
  const readyRef = useRef(false);
  const playbackRef = useRef({ isPlaying, volume, repeat, setPlaying, setProgress, onEnded, onError });
  const [status, setStatus] = useState('Loading the official YouTube player…');

  playbackRef.current = { isPlaying, volume, repeat, setPlaying, setProgress, onEnded, onError };

  useEffect(() => {
    let active = true;
    readyRef.current = false;
    setStatus('Loading the official YouTube player…');

    loadYouTubeApi().then((youtube) => {
      if (!active || !hostRef.current) return;
      const mount = document.createElement('div');
      hostRef.current.replaceChildren(mount);
      playerRef.current = new youtube.Player(mount, {
        width: '100%',
        height: '200',
        videoId: track.providerId,
        playerVars: {
          autoplay: 0,
          controls: 1,
          playsinline: 1,
          rel: 0,
        },
        events: {
          onReady: (event) => {
            if (!active) return;
            readyRef.current = true;
            setStatus('');
            event.target.setVolume(playbackRef.current.volume * 100);
            if (playbackRef.current.isPlaying) event.target.playVideo();
          },
          onStateChange: (event) => {
            if (!active) return;
            if (event.data === 1) playbackRef.current.setPlaying(true);
            if (event.data === 2) playbackRef.current.setPlaying(false);
            if (event.data === 0) {
              if (playbackRef.current.repeat === 'one') {
                event.target.seekTo(0, true);
                event.target.playVideo();
              } else {
                playbackRef.current.onEnded();
              }
            }
          },
          onError: (event) => {
            const descriptions = {
              2: 'YouTube rejected this video ID.',
              5: 'This video cannot be played in the HTML5 player.',
              100: 'This YouTube video is unavailable.',
              101: 'The video owner does not allow embedded playback.',
              150: 'The video owner does not allow embedded playback.',
            };
            playbackRef.current.onError(descriptions[event.data] || 'YouTube could not play this video.');
            playbackRef.current.setPlaying(false);
          },
        },
      });
    }).catch((error) => {
      if (active) {
        setStatus(error.message);
        onError(error.message);
      }
    });

    return () => {
      active = false;
      readyRef.current = false;
      if (playerRef.current) playerRef.current.destroy();
      playerRef.current = null;
      hostRef.current?.replaceChildren();
    };
  }, [track.id]);

  useEffect(() => {
    const youtubePlayer = playerRef.current;
    if (!readyRef.current || !youtubePlayer) return;
    youtubePlayer.setVolume(volume * 100);
    if (isPlaying) youtubePlayer.playVideo();
    else youtubePlayer.pauseVideo();
  }, [isPlaying, volume]);

  useEffect(() => {
    if (!isPlaying || !readyRef.current || !playerRef.current) return undefined;
    const timer = window.setInterval(() => {
      const youtubePlayer = playerRef.current;
      if (!readyRef.current || !youtubePlayer) return;
      const currentTime = youtubePlayer.getCurrentTime();
      const duration = youtubePlayer.getDuration();
      if (Number.isFinite(currentTime) && Number.isFinite(duration)) {
        playbackRef.current.setProgress(currentTime, duration);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isPlaying, track.id]);

  return (
    <div className="mixtape-youtube-player">
      <div className="mixtape-youtube-host" ref={hostRef} />
      {status && <p className="mixtape-player-status" role="status">{status}</p>}
    </div>
  );
}

function SoundCloudPlayer({ track, isPlaying, volume, repeat, setPlaying, setProgress, onEnded, onError }) {
  const iframeRef = useRef(null);
  const widgetRef = useRef(null);
  const readyRef = useRef(false);
  const playbackRef = useRef({ isPlaying, volume, repeat, setPlaying, setProgress, onEnded, onError });
  const [status, setStatus] = useState('Loading the official SoundCloud player…');
  const embedUrl = useMemo(() => {
    const url = new URL('https://w.soundcloud.com/player/');
    url.searchParams.set('url', track.sourceUrl);
    url.searchParams.set('auto_play', 'false');
    url.searchParams.set('visual', 'true');
    url.searchParams.set('show_artwork', 'true');
    url.searchParams.set('show_comments', 'false');
    url.searchParams.set('show_reposts', 'false');
    url.searchParams.set('color', 'F000D8');
    return url.href;
  }, [track.sourceUrl]);

  playbackRef.current = { isPlaying, volume, repeat, setPlaying, setProgress, onEnded, onError };

  useEffect(() => {
    let active = true;
    readyRef.current = false;
    setStatus('Loading the official SoundCloud player…');

    loadSoundCloudApi().then((soundcloud) => {
      if (!active || !iframeRef.current) return;
      const widget = soundcloud.Widget(iframeRef.current);
      widgetRef.current = widget;
      widget.bind(soundcloud.Widget.Events.READY, () => {
        if (!active) return;
        readyRef.current = true;
        setStatus('');
        widget.setVolume(playbackRef.current.volume * 100);
        if (playbackRef.current.isPlaying) widget.play();
      });
      widget.bind(soundcloud.Widget.Events.PLAY, () => {
        if (active) playbackRef.current.setPlaying(true);
      });
      widget.bind(soundcloud.Widget.Events.PAUSE, () => {
        if (active) playbackRef.current.setPlaying(false);
      });
      widget.bind(soundcloud.Widget.Events.PLAY_PROGRESS, (event) => {
        if (active && Number.isFinite(event.currentPosition)) {
          playbackRef.current.setProgress(event.currentPosition / 1000, track.duration);
        }
      });
      widget.bind(soundcloud.Widget.Events.FINISH, () => {
        if (!active) return;
        if (playbackRef.current.repeat === 'one') {
          widget.seekTo(0);
          widget.play();
        } else {
          playbackRef.current.onEnded();
        }
      });
    }).catch((error) => {
      if (active) {
        setStatus(error.message);
        onError(error.message);
      }
    });

    return () => {
      active = false;
      readyRef.current = false;
      widgetRef.current = null;
    };
  }, [track.id]);

  useEffect(() => {
    const widget = widgetRef.current;
    if (!readyRef.current || !widget) return;
    widget.setVolume(volume * 100);
    if (isPlaying) widget.play();
    else widget.pause();
  }, [isPlaying, volume]);

  return (
    <div className="mixtape-soundcloud-player">
      <iframe
        ref={iframeRef}
        title={`SoundCloud player for ${track.title}`}
        src={embedUrl}
        allow="autoplay"
        loading="lazy"
      />
      {status && <p className="mixtape-player-status" role="status">{status}</p>}
    </div>
  );
}

export default function MixtapePlayerWindow({ minimized = false }) {
  const player = useMusicPlayer();
  const [view, setView] = useState('discover');
  const [query, setQuery] = useState('');
  const [searchMode, setSearchMode] = useState('songs');
  const [category, setCategory] = useState('all');
  const [tracks, setTracks] = useState(featuredTracks);
  const [showingFeatured, setShowingFeatured] = useState(true);
  const [artists, setArtists] = useState([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState('');
  const [providerErrors, setProviderErrors] = useState([]);
  const [playlistName, setPlaylistName] = useState('');
  const [selectedPlaylistId, setSelectedPlaylistId] = useState('');
  const [playbackError, setPlaybackError] = useState('');
  const requestRef = useRef(null);
  const audioRef = useRef(null);
  const currentTrack = player.currentTrack;

  useEffect(() => {
    if (!selectedPlaylistId && player.playlists.length) {
      setSelectedPlaylistId(player.playlists[0].id);
    }
    if (selectedPlaylistId && !player.playlists.some((playlist) => playlist.id === selectedPlaylistId)) {
      setSelectedPlaylistId(player.playlists[0]?.id || '');
    }
  }, [player.playlists, selectedPlaylistId]);

  const executeProviderRequests = async (tasks, emptyMessage, resultMode = 'tracks', fallbackTracks = null) => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setLoading(true);
    setNotice('');
    setProviderErrors([]);
    setTracks([]);
    setArtists([]);
    setShowingFeatured(false);

    if (!tasks.length) {
      setLoading(false);
      if (resultMode === 'artists') {
        setNotice('Artist search needs a YouTube Data API key. Add it in .env.local to search artists.');
      } else {
        const matches = fallbackTracks || featuredTracks;
        setTracks(matches);
        setShowingFeatured(true);
        setNotice(matches.length
          ? 'Showing featured official videos. Add a provider key for live search and trending.'
          : emptyMessage);
      }
      return;
    }

    const responses = await Promise.all(tasks.map(async (task) => {
      try {
        return { provider: task.provider, items: await task.run(controller.signal), error: '' };
      } catch (error) {
        if (controller.signal.aborted) return { provider: task.provider, items: [], error: '' };
        return {
          provider: task.provider,
          items: [],
          error: error instanceof Error ? error.message : 'The provider request failed.',
        };
      }
    }));

    if (controller.signal.aborted) return;
    const results = responses.flatMap((response) => response.items);
    setProviderErrors(responses.filter((response) => response.error));
    if (resultMode === 'artists') setArtists(results);
    else setTracks(results);
    if (!results.length) setNotice(emptyMessage);
    setLoading(false);
  };

  useEffect(() => () => requestRef.current?.abort(), []);

  useEffect(() => {
    if (minimized) {
      player.setPlaying(false);
      audioRef.current?.pause();
    }
  }, [minimized, player.setPlaying]);

  useEffect(() => () => {
    player.setPlaying(false);
    audioRef.current?.pause();
  }, [player.setPlaying]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (currentTrack?.provider !== 'jamendo') {
      audio.pause();
      return;
    }
    if (audio.src !== currentTrack.streamUrl) {
      audio.src = currentTrack.streamUrl;
      audio.load();
    }
    audio.volume = player.volume;
    if (player.isPlaying && !minimized) {
      audio.play().catch(() => {
        setPlaybackError('Jamendo playback was blocked or unavailable. Press play to try again.');
        player.setPlaying(false);
      });
    } else {
      audio.pause();
    }
  }, [currentTrack?.id, currentTrack?.streamUrl, player.isPlaying, player.volume, player.setPlaying, minimized]);

  const categoryLabel = categories.find((item) => item.id === category)?.label || 'All';
  const makeSearchQuery = (text) => [category === 'all' ? '' : categoryLabel, text].filter(Boolean).join(' ');
  const jioSaavnSearchUrl = query.trim()
    ? `https://www.jiosaavn.com/search/song/${encodeURIComponent(query.trim().replace(/\s+/g, '-'))}`
    : 'https://www.jiosaavn.com/';

  const runSearch = (mode = searchMode, searchText = query.trim()) => {
    const normalizedQuery = searchText.trim();
    setView('discover');
    setSearchMode(mode);

    if (mode === 'artists') {
      const artistQuery = makeSearchQuery(normalizedQuery || 'popular music artists');
      const tasks = musicProviderStatus.find((provider) => provider.id === 'youtube' && provider.configured)
        ? [{ provider: 'YouTube', run: (signal) => searchYouTubeArtists(artistQuery, signal) }]
        : [];
      executeProviderRequests(tasks, `No artists found for “${artistQuery}”.`, 'artists');
      return;
    }

    if (!normalizedQuery) {
      setNotice('Type a song, artist, or keyword to search.');
      return;
    }
    const trackQuery = makeSearchQuery(normalizedQuery);
    const tasks = [];
    if (musicProviderStatus.find((provider) => provider.id === 'youtube' && provider.configured)) {
      tasks.push({ provider: 'YouTube', run: (signal) => searchYouTubeTracks(trackQuery, signal) });
    }
    if (musicProviderStatus.find((provider) => provider.id === 'jamendo' && provider.configured)) {
      tasks.push({ provider: 'Jamendo', run: (signal) => searchJamendoTracks(trackQuery, signal) });
    }
    if (musicProviderStatus.find((provider) => provider.id === 'soundcloud' && provider.configured)) {
      tasks.push({ provider: 'SoundCloud', run: (signal) => searchSoundCloudTracks(trackQuery, signal) });
    }
    executeProviderRequests(
      tasks,
      'No featured songs match this search. Add a provider key to search the full catalog.',
      'tracks',
      searchFeaturedTracks(normalizedQuery, category),
    );
  };

  const loadTrending = () => {
    setView('discover');
    setSearchMode('songs');
    const tasks = [];
    if (musicProviderStatus.find((provider) => provider.id === 'youtube' && provider.configured)) {
      tasks.push({ provider: 'YouTube', run: getTrendingYouTube });
    }
    if (musicProviderStatus.find((provider) => provider.id === 'jamendo' && provider.configured)) {
      tasks.push({ provider: 'Jamendo', run: getPopularJamendoTracks });
    }
    if (musicProviderStatus.find((provider) => provider.id === 'soundcloud' && provider.configured)) {
      tasks.push({ provider: 'SoundCloud', run: getTrendingSoundCloud });
    }
    executeProviderRequests(
      tasks,
      'No featured songs match this category. Configure a provider for live trending music.',
      'tracks',
      searchFeaturedTracks('', category),
    );
  };

  const handlePlayTrack = (track, queue = tracks) => {
    setPlaybackError('');
    if (track.provider === 'jamendo') {
      const audio = audioRef.current;
      audio.pause();
      audio.src = track.streamUrl;
      audio.load();
      audio.volume = player.volume;
      audio.play().catch(() => {
        setPlaybackError('Jamendo playback was blocked or unavailable. Press play to try again.');
      });
    } else {
      audioRef.current?.pause();
    }
    player.playTrack(track, queue);
  };

  const togglePlayback = () => {
    if (!currentTrack) return;
    const nextPlaying = !player.isPlaying;
    if (currentTrack.provider === 'jamendo') {
      if (nextPlaying) {
        audioRef.current?.play().catch(() => {
          setPlaybackError('Jamendo playback was blocked or unavailable. Press play to try again.');
          player.setPlaying(false);
        });
      } else {
        audioRef.current?.pause();
      }
    }
    player.setPlaying(nextPlaying);
  };

  const selectTrackForPlayback = (track, queue) => {
    if (currentTrack?.id === track.id) {
      togglePlayback();
      return;
    }
    handlePlayTrack(track, queue);
  };

  const createPlaylist = (event) => {
    event.preventDefault();
    const name = playlistName.trim();
    if (!name) {
      setNotice('Give your playlist a name first.');
      return;
    }
    const playlistId = player.createPlaylist(name);
    setSelectedPlaylistId(playlistId);
    setPlaylistName('');
    setNotice(`“${name}” is ready for your songs.`);
  };

  const selectedPlaylist = player.playlists.find((playlist) => playlist.id === selectedPlaylistId);
  const libraryTracks = view === 'liked'
    ? player.likedTracks
    : view === 'recent'
      ? player.recentlyPlayed
      : view === 'playlists'
        ? selectedPlaylist?.tracks || []
        : tracks;
  const nowPlayingTrack = currentTrack;
  const nowPlayingTitle = nowPlayingTrack?.title || 'Choose a song to begin';
  const nowPlayingArtist = nowPlayingTrack?.artist || 'Your player is ready';
  const configuredProviderCount = musicProviderStatus.filter((provider) => provider.configured).length;

  return (
    <div className="mixtape-player-app">
      <header className="mixtape-heading">
        <div>
          <p className="mixtape-eyebrow">ASMITA.EXE · MUSIC DESK</p>
          <h2>Mixtape Player <span aria-hidden="true">♫</span></h2>
        </div>
        <p className="mixtape-heading-note">discover · collect · replay</p>
      </header>

      <section className="mixtape-now-playing" aria-label="Now playing">
        <div className="mixtape-player-art">
          {nowPlayingTrack?.provider === 'youtube'
            ? (
              <YouTubePlayer
                key={nowPlayingTrack.id}
                track={nowPlayingTrack}
                isPlaying={player.isPlaying && !minimized}
                volume={player.volume}
                repeat={player.repeat}
                setPlaying={player.setPlaying}
                setProgress={player.setProgress}
                onEnded={() => player.playNext(true)}
                onError={setPlaybackError}
              />
            )
            : nowPlayingTrack?.provider === 'soundcloud'
              ? (
                <SoundCloudPlayer
                  key={nowPlayingTrack.id}
                  track={nowPlayingTrack}
                  isPlaying={player.isPlaying && !minimized}
                  volume={player.volume}
                  repeat={player.repeat}
                  setPlaying={player.setPlaying}
                  setProgress={player.setProgress}
                  onEnded={() => player.playNext(true)}
                  onError={setPlaybackError}
                />
              )
              : (
                <div className="mixtape-artwork">
                  {nowPlayingTrack?.thumbnail
                    ? <img src={nowPlayingTrack.thumbnail} alt="" />
                    : <span aria-hidden="true">♫</span>}
                </div>
              )}
        </div>
        <div className="mixtape-now-playing-info">
          <p className="mixtape-now-playing-label">{player.isPlaying ? 'NOW PLAYING' : 'MIXTAPE DECK'}</p>
          <strong title={nowPlayingTitle}>{nowPlayingTitle}</strong>
          <span title={nowPlayingArtist}>{nowPlayingArtist}</span>
          {nowPlayingTrack && (
            <div className="mixtape-progress">
              <progress
                value={player.currentTime}
                max={player.duration || nowPlayingTrack?.duration || 1}
                aria-label="Track playback progress"
              />
              <span>{formatTime(player.currentTime)} / {formatTime(player.duration || nowPlayingTrack?.duration || 0)}</span>
            </div>
          )}
          <div className="mixtape-transport">
            <button type="button" onClick={player.playPrevious} disabled={!player.queue.length} aria-label="Previous track">|◀</button>
            <button type="button" className="mixtape-main-play" onClick={togglePlayback} aria-label={player.isPlaying ? 'Pause' : 'Play'} disabled={!currentTrack}>
              {player.isPlaying ? 'Ⅱ' : '▶'}
            </button>
            <button type="button" onClick={() => player.playNext(false)} disabled={!player.queue.length} aria-label="Next track">▶|</button>
            <button
              type="button"
              className={player.shuffle ? 'is-selected' : ''}
              onClick={player.toggleShuffle}
              aria-label="Toggle shuffle"
              aria-pressed={player.shuffle}
            >⤨</button>
            <button
              type="button"
              className={player.repeat !== 'off' ? 'is-selected' : ''}
              onClick={player.cycleRepeat}
              aria-label={`Repeat ${player.repeat}`}
              aria-pressed={player.repeat !== 'off'}
            >{player.repeat === 'one' ? '↻¹' : '↻'}</button>
          </div>
          <label className="mixtape-volume">
            <span aria-hidden="true">◖</span>
            <span className="visually-hidden">Volume</span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={player.volume}
              onChange={(event) => player.setVolume(Number(event.target.value))}
            />
          </label>
        </div>
      </section>

      <nav className="mixtape-library-tabs" aria-label="Mixtape sections">
        {[
          ['discover', 'Discover'],
          ['liked', `Liked · ${player.likedTracks.length}`],
          ['recent', 'Recently played'],
          ['playlists', `Playlists · ${player.playlists.length}`],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={view === id ? 'is-active' : ''}
            aria-current={view === id ? 'page' : undefined}
            onClick={() => {
              setView(id);
              setNotice('');
              setProviderErrors([]);
            }}
          >{label}</button>
        ))}
      </nav>

      {view === 'discover' && (
        <section className="mixtape-discover" aria-label="Discover music">
          <div className="mixtape-provider-status" aria-label="Music providers">
            {musicProviderStatus.map((provider) => (
              <span className={provider.configured ? 'is-ready' : ''} key={provider.id}>
                <i aria-hidden="true" />{provider.label}
              </span>
            ))}
          </div>
          <form
            className="mixtape-search"
            onSubmit={(event) => {
              event.preventDefault();
              runSearch();
            }}
          >
            <label className="visually-hidden" htmlFor="mixtape-search-input">Search music and artists</label>
            <input
              id="mixtape-search-input"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search songs, artists…"
            />
            <button type="submit" disabled={loading}>Search</button>
          </form>
          <div className="mixtape-discovery-actions">
            <button type="button" onClick={loadTrending} disabled={loading}>↗ Trending music</button>
            <button type="button" onClick={() => runSearch('artists')} disabled={loading}>♟ Popular artists</button>
            <a
              className="mixtape-saavn-link"
              href={jioSaavnSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="Search on the official JioSaavn website; playback opens there."
            >Open on JioSaavn ↗</a>
          </div>
          <div className="mixtape-categories" aria-label="Music categories">
            {categories.map((item) => (
              <button
                key={item.id}
                type="button"
                className={category === item.id ? 'is-active' : ''}
                aria-pressed={category === item.id}
                onClick={() => {
                  setCategory(item.id);
                  if (showingFeatured) {
                    const matches = searchFeaturedTracks(query, item.id);
                    setTracks(matches);
                    setNotice(matches.length ? '' : 'No featured songs match this category.');
                  }
                }}
              >{item.label}</button>
            ))}
          </div>
          <div className="mixtape-search-mode" role="group" aria-label="Search type">
            <button type="button" className={searchMode === 'songs' ? 'is-active' : ''} onClick={() => setSearchMode('songs')}>Songs</button>
            <button type="button" className={searchMode === 'artists' ? 'is-active' : ''} onClick={() => setSearchMode('artists')}>Artists</button>
          </div>
          {configuredProviderCount === 0 && (
            <p className="mixtape-setup-hint">
              Featured official YouTube videos play now. Add provider settings to <code>.env.local</code> for live search and trending.
            </p>
          )}
        </section>
      )}

      {view === 'playlists' && (
        <section className="mixtape-playlist-tools" aria-label="Playlist tools">
          <form onSubmit={createPlaylist}>
            <label className="visually-hidden" htmlFor="mixtape-playlist-name">New playlist name</label>
            <input
              id="mixtape-playlist-name"
              value={playlistName}
              onChange={(event) => setPlaylistName(event.target.value)}
              placeholder="New playlist name"
              maxLength={50}
            />
            <button type="submit">＋ Create</button>
          </form>
          {player.playlists.length > 0 && (
            <div className="mixtape-playlist-select">
              <label htmlFor="mixtape-playlist-select">Playlist</label>
              <select id="mixtape-playlist-select" value={selectedPlaylistId} onChange={(event) => setSelectedPlaylistId(event.target.value)}>
                {player.playlists.map((playlist) => (
                  <option value={playlist.id} key={playlist.id}>{playlist.name} · {playlist.tracks.length}</option>
                ))}
              </select>
              <button type="button" onClick={() => {
                player.deletePlaylist(selectedPlaylistId);
                setNotice('Playlist deleted.');
              }}>Delete</button>
            </div>
          )}
        </section>
      )}

      <section className="mixtape-results" aria-live="polite">
        <div className="mixtape-results-heading">
          <h3>{view === 'discover'
            ? searchMode === 'artists' ? 'ARTISTS' : showingFeatured ? 'FEATURED SONGS' : tracks.length ? 'TRACKS' : 'YOUR MUSIC'
            : view === 'liked'
              ? 'LIKED SONGS'
              : view === 'recent'
                ? 'RECENTLY PLAYED'
                : selectedPlaylist?.name || 'PLAYLIST SONGS'}
          </h3>
          {view === 'discover' && (tracks.length > 0 || artists.length > 0) && (
            <span>{searchMode === 'artists' ? artists.length : tracks.length} found</span>
          )}
        </div>
        {loading && <p className="mixtape-empty-state" role="status">Searching music providers…</p>}
        {!loading && notice && <p className="mixtape-empty-state" role="status">{notice}</p>}
        {providerErrors.map((item) => (
          <p className="mixtape-provider-error" role="alert" key={item.provider}>
            <strong>{item.provider}:</strong> {item.error}
          </p>
        ))}
        {view === 'discover' && searchMode === 'artists' && artists.length > 0 && (
          <div className="mixtape-artist-list">
            {artists.map((artist) => (
              <article className="mixtape-artist" key={artist.id}>
                <div className="mixtape-artist-art">
                  {artist.thumbnail ? <img src={artist.thumbnail} alt="" loading="lazy" /> : <span aria-hidden="true">♟</span>}
                </div>
                <div>
                  <strong>{artist.title}</strong>
                  <span>{artist.description || 'YouTube music artist / channel'}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setQuery(`${artist.title} songs`);
                    runSearch('songs', `${artist.title} songs`);
                  }}
                >Songs ↗</button>
              </article>
            ))}
          </div>
        )}
        {!loading && view !== 'discover' && libraryTracks.length > 0 && (
          <div className="mixtape-track-list">
            {libraryTracks.map((track) => (
              <TrackRow
                key={track.id}
                track={track}
                isCurrent={currentTrack?.id === track.id}
                isPlaying={player.isPlaying}
                isLiked={player.likedTracks.some((item) => item.id === track.id)}
                canAdd={Boolean(selectedPlaylistId)}
                onPlay={(selectedTrack) => selectTrackForPlayback(selectedTrack, libraryTracks)}
                onLike={player.toggleLike}
                onAdd={(selectedTrack) => {
                  if (selectedPlaylistId) player.addToPlaylist(selectedPlaylistId, selectedTrack);
                  else setNotice('Create or select a playlist before adding songs.');
                }}
                onRemove={view === 'playlists'
                  ? (selectedTrack) => player.removeFromPlaylist(selectedPlaylistId, selectedTrack.id)
                  : undefined}
              />
            ))}
          </div>
        )}
        {view === 'discover' && searchMode === 'songs' && tracks.length > 0 && (
          <div className="mixtape-track-list">
            {tracks.map((track) => (
              <TrackRow
                key={track.id}
                track={track}
                isCurrent={currentTrack?.id === track.id}
                isPlaying={player.isPlaying}
                isLiked={player.likedTracks.some((item) => item.id === track.id)}
                canAdd={Boolean(selectedPlaylistId)}
                onPlay={(selectedTrack) => selectTrackForPlayback(selectedTrack, tracks)}
                onLike={player.toggleLike}
                onAdd={(selectedTrack) => {
                  if (selectedPlaylistId) player.addToPlaylist(selectedPlaylistId, selectedTrack);
                  else {
                    setView('playlists');
                    setNotice('Create a playlist to save this song.');
                  }
                }}
              />
            ))}
          </div>
        )}
        {!loading && view === 'discover' && !notice && !providerErrors.length
          && (searchMode === 'songs' ? tracks.length === 0 : artists.length === 0) && (
            <p className="mixtape-empty-state">
              {configuredProviderCount
                ? 'Search for songs or load trending music to get started.'
                : 'Set up a provider to discover real songs and artists.'}
            </p>
          )}
        {!loading && !notice && view !== 'discover' && libraryTracks.length === 0 && (
          <p className="mixtape-empty-state">
            {view === 'liked'
              ? 'Liked songs will appear here.'
              : view === 'recent'
                ? 'Play a song and it will be saved here.'
                : selectedPlaylist
                  ? 'This playlist is empty. Search for music and add a track.'
                  : 'Create a playlist, then add tracks from Discover.'}
          </p>
        )}
      </section>

      {playbackError && <p className="mixtape-playback-error" role="alert">{playbackError}</p>}
      {player.storageWarning && <p className="mixtape-storage-warning" role="status">{player.storageWarning}</p>}

      <audio
        ref={audioRef}
        className="mixtape-audio"
        preload="none"
        onTimeUpdate={(event) => player.setProgress(event.currentTarget.currentTime, event.currentTarget.duration)}
        onLoadedMetadata={(event) => player.setProgress(0, event.currentTarget.duration)}
        onEnded={(event) => {
          if (player.repeat === 'one') {
            event.currentTarget.currentTime = 0;
            event.currentTarget.play().catch(() => {
              setPlaybackError('Jamendo could not repeat this track. Press play to try again.');
              player.setPlaying(false);
            });
          } else {
            player.playNext(true);
          }
        }}
        onPlay={() => player.setPlaying(true)}
        onPause={() => {
          if (player.currentTrack?.provider === 'jamendo') player.setPlaying(false);
        }}
        onError={() => {
          if (player.currentTrack?.provider === 'jamendo') {
            setPlaybackError('Jamendo could not stream this track. Try another track or check your connection.');
            player.setPlaying(false);
          }
        }}
      />
    </div>
  );
}
