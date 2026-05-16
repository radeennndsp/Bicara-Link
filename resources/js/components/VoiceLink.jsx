import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const NUM_BARS = 20;

function WaveformDisplay({ isPlaying }) {
  const bars = Array.from({ length: NUM_BARS }, (_, i) => i);
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 3, height: 60 }}>
      {bars.map(i => (
        <motion.div
          key={i}
          className="waveform-bar"
          style={{ width: 3, borderRadius: 2,
            background: 'linear-gradient(180deg, #4F8EF7, #00D9C0)' }}
          animate={isPlaying ? {
            height: [8, Math.random() * 40 + 12, 8],
          } : { height: 8 }}
          transition={{
            repeat: isPlaying ? Infinity : 0,
            duration: isPlaying ? 0.5 + Math.random() * 0.5 : 0.3,
            delay: i * 0.05,
            ease: 'easeInOut',
          }}
        />
      ))}
    </div>
  );
}

export default function VoiceLink({ sentence, flaskApiUrl, onAudioEnd }) {
  const [isMuted, setIsMuted]     = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume]       = useState(0.8);
  const [status, setStatus]       = useState('idle'); // idle | loading | playing | error
  const audioRef = useRef(null);
  const lastSentenceRef = useRef(null);

  const playAudio = useCallback(async (text) => {
    if (isMuted || !text || text === lastSentenceRef.current) return;
    lastSentenceRef.current = text;
    setStatus('loading');

    try {
      const res = await fetch(`${flaskApiUrl}/api/tts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, lang: 'id-ID' }),
      });

      if (!res.ok) throw new Error(`TTS error: ${res.status}`);
      const data = await res.json();
      if (!data.audio_b64) throw new Error('No audio returned');

      const binary = atob(data.audio_b64);
      const bytes  = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

      const blob = new Blob([bytes], { type: 'audio/mpeg' });
      const url  = URL.createObjectURL(blob);

      if (audioRef.current) {
        audioRef.current.pause();
        URL.revokeObjectURL(audioRef.current.src);
      }

      const audio = new Audio(url);
      audio.volume = volume;
      audioRef.current = audio;

      audio.onplay  = () => { setIsPlaying(true);  setStatus('playing'); };
      audio.onended = () => { setIsPlaying(false); setStatus('idle'); onAudioEnd?.(); };
      audio.onerror = () => { setIsPlaying(false); setStatus('error'); };

      await audio.play();
    } catch (err) {
      console.error('[VoiceLink] TTS failed:', err);
      setStatus('error');
      setIsPlaying(false);
    }
  }, [isMuted, volume, flaskApiUrl, onAudioEnd]);

  // Auto-play when a new completed sentence arrives
  useEffect(() => {
    if (sentence) playAudio(sentence);
  }, [sentence]);

  // Volume sync
  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  const toggleMute = () => {
    setIsMuted(m => {
      if (!m && audioRef.current) audioRef.current.pause();
      return !m;
    });
  };

  const statusLabel = {
    idle:    'Siap',
    loading: 'Memuat suara...',
    playing: 'TTS Output Aktif',
    error:   'Gagal memutar suara',
  }[status];

  return (
    <div className="glass-card" style={{ padding: 24 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20 }}>
        <span style={{ fontSize: 18 }}>👨‍🦱</span>
        <span style={{ fontSize: 16, fontWeight: 600, color: '#F0F0F0' }}>Voice-Link</span>
      </div>

      {/* Waveform */}
      <div style={{
        background: '#111111', borderRadius: 8, padding: '40px 16px',
        marginBottom: 20, position: 'relative', overflow: 'hidden',
        border: '1px solid rgba(255,255,255,0.08)',
        minHeight: 180, display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
      }}>
        <WaveformDisplay isPlaying={isPlaying} />
        <p style={{
          textAlign: 'center', fontSize: 12, color: '#8A8A8A',
          marginTop: 16, fontWeight: 400,
        }}>
          {statusLabel}
        </p>
        {status === 'error' && (
          <p style={{ textAlign: 'center', fontSize: 11, color: '#FF5A5A', marginTop: 4 }}>
            Periksa koneksi ke Flask API
          </p>
        )}
      </div>

      {/* Volume slider */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 14 }}>🔉</span>
          <span style={{ fontSize: 13, color: '#C0C0C0', fontWeight: 500 }}>Volume</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <input
            id="voice-volume-slider"
            type="range" min="0" max="1" step="0.05"
            value={volume}
            onChange={e => setVolume(parseFloat(e.target.value))}
            style={{ width: 100, accentColor: '#4F8EF7', cursor: 'pointer' }}
          />
          <span style={{ fontSize: 13, color: '#8A8A8A', minWidth: 36, textAlign: 'right' }}>
            {Math.round(volume * 100)}%
          </span>
        </div>
      </div>

      {/* Mute button */}
      <button
        id="voice-mute-btn"
        onClick={toggleMute}
        style={{
          width: '100%', justifyContent: 'center', display: 'flex',
          alignItems: 'center', gap: 8, padding: '10px',
          background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)',
          borderRadius: 8, color: '#FF5A5A', fontSize: 13, fontWeight: 500, cursor: 'pointer',
          transition: 'all 0.2s',
        }}
      >
        <span style={{ color: '#FF5A5A' }}>{isMuted ? '🔇' : '🎙️'}</span>
        {isMuted ? 'Unmute Input' : 'Mute Input'}
      </button>
    </div>
  );
}
