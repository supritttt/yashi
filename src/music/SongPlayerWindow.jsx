import { useEffect, useRef } from 'react';
import './song-player.css';

export default function SongPlayerWindow({ minimized = false }) {
  const audioRef = useRef(null);

  useEffect(() => {
    if (minimized) audioRef.current?.pause();
  }, [minimized]);

  return (
    <section className="song-player-window-app" aria-labelledby="song-player-title">
      <header className="song-player-heading">
        <p className="song-player-eyebrow">YASHI.EXE · MUSIC DESK</p>
        <h2 id="song-player-title">A song for Yashi <span>♡</span></h2>
        <p>One favorite, ready to play.</p>
      </header>
      <div className="song-player-card">
        <div className="song-player-record" aria-hidden="true">♫</div>
        <div className="song-player-track">
          <h3>Lovely</h3>
          <p>Kanika Kapoor · Happy New Year</p>
        </div>
        <audio ref={audioRef} controls preload="metadata" src="/yashi-song.mp3">
          Your browser does not support audio playback.
        </audio>
      </div>
    </section>
  );
}
