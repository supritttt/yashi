import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

const STORAGE_KEY = 'asmita-mixtape-library-v1';
const EMPTY_LIBRARY = {
  likedTracks: [],
  playlists: [],
  recentlyPlayed: [],
  volume: 0.75,
  shuffle: false,
  repeat: 'off',
};

const MusicPlayerContext = createContext(null);

function readLibrary() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return { library: EMPTY_LIBRARY, warning: '' };
    const parsed = JSON.parse(stored);
    return {
      library: {
        ...EMPTY_LIBRARY,
        likedTracks: Array.isArray(parsed.likedTracks) ? parsed.likedTracks : [],
        playlists: Array.isArray(parsed.playlists) ? parsed.playlists : [],
        recentlyPlayed: Array.isArray(parsed.recentlyPlayed) ? parsed.recentlyPlayed : [],
        volume: Number.isFinite(parsed.volume) ? Math.min(1, Math.max(0, parsed.volume)) : EMPTY_LIBRARY.volume,
        shuffle: Boolean(parsed.shuffle),
        repeat: ['off', 'all', 'one'].includes(parsed.repeat) ? parsed.repeat : 'off',
      },
      warning: '',
    };
  } catch {
    return {
      library: EMPTY_LIBRARY,
      warning: 'The saved music library could not be read in this browser.',
    };
  }
}

function createId() {
  return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function MusicPlayerProvider({ children }) {
  const initial = useMemo(readLibrary, []);
  const [state, setState] = useState(() => ({
    ...initial.library,
    currentTrack: null,
    queue: [],
    queueIndex: 0,
    isPlaying: false,
    currentTime: 0,
    duration: 0,
  }));
  const [storageWarning, setStorageWarning] = useState(initial.warning);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
        likedTracks: state.likedTracks,
        playlists: state.playlists,
        recentlyPlayed: state.recentlyPlayed,
        volume: state.volume,
        shuffle: state.shuffle,
        repeat: state.repeat,
      }));
      setStorageWarning((current) => current ? '' : current);
    } catch {
      setStorageWarning('Your music library could not be saved in this browser.');
    }
  }, [state.likedTracks, state.playlists, state.recentlyPlayed, state.volume, state.shuffle, state.repeat]);

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key !== STORAGE_KEY || !event.newValue) return;
      try {
        const saved = JSON.parse(event.newValue);
        setState((current) => ({
          ...current,
          likedTracks: Array.isArray(saved.likedTracks) ? saved.likedTracks : [],
          playlists: Array.isArray(saved.playlists) ? saved.playlists : [],
          recentlyPlayed: Array.isArray(saved.recentlyPlayed) ? saved.recentlyPlayed : [],
          volume: Number.isFinite(saved.volume) ? Math.min(1, Math.max(0, saved.volume)) : current.volume,
          shuffle: Boolean(saved.shuffle),
          repeat: ['off', 'all', 'one'].includes(saved.repeat) ? saved.repeat : 'off',
        }));
      } catch {
        setStorageWarning('The shared music library contains invalid data.');
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const update = useCallback((updater) => {
    setState((current) => typeof updater === 'function' ? updater(current) : { ...current, ...updater });
  }, []);

  const playTrack = useCallback((track, queue = [track]) => {
    const safeQueue = queue.length ? queue : [track];
    const queueIndex = Math.max(0, safeQueue.findIndex((item) => item.id === track.id));
    update((current) => ({
      ...current,
      currentTrack: track,
      queue: safeQueue,
      queueIndex,
      isPlaying: true,
      currentTime: 0,
      duration: track.duration || 0,
      recentlyPlayed: [track, ...current.recentlyPlayed.filter((item) => item.id !== track.id)].slice(0, 20),
    }));
  }, [update]);

  const setPlaying = useCallback((isPlaying) => update({ isPlaying }), [update]);
  const setProgress = useCallback((currentTime, duration) => {
    update((current) => ({
      ...current,
      currentTime: Number.isFinite(currentTime) ? Math.max(0, currentTime) : current.currentTime,
      duration: Number.isFinite(duration) && duration > 0 ? duration : current.duration,
    }));
  }, [update]);
  const setVolume = useCallback((volume) => {
    update({ volume: Math.min(1, Math.max(0, volume)) });
  }, [update]);
  const toggleShuffle = useCallback(() => update((current) => ({ ...current, shuffle: !current.shuffle })), [update]);
  const cycleRepeat = useCallback(() => update((current) => ({
    ...current,
    repeat: current.repeat === 'off' ? 'all' : current.repeat === 'all' ? 'one' : 'off',
  })), [update]);

  const playNext = useCallback((ended = false) => {
    update((current) => {
      if (!current.queue.length || !current.currentTrack) return { ...current, isPlaying: false };
      if (ended && current.repeat === 'one') {
        return { ...current, isPlaying: true, currentTime: 0 };
      }
      if (ended && current.repeat === 'off' && current.queueIndex === current.queue.length - 1) {
        return { ...current, isPlaying: false, currentTime: 0 };
      }
      let nextIndex;
      if (current.shuffle && current.queue.length > 1) {
        const candidates = current.queue.map((_, index) => index).filter((index) => index !== current.queueIndex);
        nextIndex = candidates[Math.floor(Math.random() * candidates.length)];
      } else {
        nextIndex = (current.queueIndex + 1) % current.queue.length;
      }
      const track = current.queue[nextIndex];
      return {
        ...current,
        currentTrack: track,
        queueIndex: nextIndex,
        isPlaying: true,
        currentTime: 0,
        duration: track.duration || 0,
        recentlyPlayed: [track, ...current.recentlyPlayed.filter((item) => item.id !== track.id)].slice(0, 20),
      };
    });
  }, [update]);

  const playPrevious = useCallback(() => {
    update((current) => {
      if (!current.queue.length) return current;
      const previousIndex = (current.queueIndex - 1 + current.queue.length) % current.queue.length;
      const track = current.queue[previousIndex];
      return {
        ...current,
        currentTrack: track,
        queueIndex: previousIndex,
        isPlaying: true,
        currentTime: 0,
        duration: track.duration || 0,
        recentlyPlayed: [track, ...current.recentlyPlayed.filter((item) => item.id !== track.id)].slice(0, 20),
      };
    });
  }, [update]);

  const toggleLike = useCallback((track) => {
    update((current) => ({
      ...current,
      likedTracks: current.likedTracks.some((item) => item.id === track.id)
        ? current.likedTracks.filter((item) => item.id !== track.id)
        : [track, ...current.likedTracks],
    }));
  }, [update]);

  const createPlaylist = useCallback((name) => {
    const playlist = { id: createId(), name: name.trim(), tracks: [] };
    update((current) => ({ ...current, playlists: [playlist, ...current.playlists] }));
    return playlist.id;
  }, [update]);

  const deletePlaylist = useCallback((playlistId) => {
    update((current) => ({
      ...current,
      playlists: current.playlists.filter((playlist) => playlist.id !== playlistId),
    }));
  }, [update]);

  const addToPlaylist = useCallback((playlistId, track) => {
    update((current) => ({
      ...current,
      playlists: current.playlists.map((playlist) => (
        playlist.id === playlistId && !playlist.tracks.some((item) => item.id === track.id)
          ? { ...playlist, tracks: [track, ...playlist.tracks] }
          : playlist
      )),
    }));
  }, [update]);

  const removeFromPlaylist = useCallback((playlistId, trackId) => {
    update((current) => ({
      ...current,
      playlists: current.playlists.map((playlist) => (
        playlist.id === playlistId
          ? { ...playlist, tracks: playlist.tracks.filter((track) => track.id !== trackId) }
          : playlist
      )),
    }));
  }, [update]);

  const value = useMemo(() => ({
    ...state,
    storageWarning,
    playTrack,
    setPlaying,
    setProgress,
    setVolume,
    toggleShuffle,
    cycleRepeat,
    playNext,
    playPrevious,
    toggleLike,
    createPlaylist,
    deletePlaylist,
    addToPlaylist,
    removeFromPlaylist,
  }), [
    state,
    storageWarning,
    playTrack,
    setPlaying,
    setProgress,
    setVolume,
    toggleShuffle,
    cycleRepeat,
    playNext,
    playPrevious,
    toggleLike,
    createPlaylist,
    deletePlaylist,
    addToPlaylist,
    removeFromPlaylist,
  ]);

  return <MusicPlayerContext.Provider value={value}>{children}</MusicPlayerContext.Provider>;
}

export function useMusicPlayer() {
  const player = useContext(MusicPlayerContext);
  if (!player) throw new Error('useMusicPlayer must be used inside MusicPlayerProvider.');
  return player;
}
