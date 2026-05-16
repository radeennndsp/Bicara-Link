import React, { useRef, useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { v4 as uuidv4 } from 'uuid';
import LightingWarning from './LightingWarning.jsx';
import TranslationDisplay from './TranslationDisplay.jsx';
import VoiceLink from './VoiceLink.jsx';

const CAPTURE_INTERVAL_MS = 800;
const BRIGHTNESS_THRESHOLD = 60;
const FLASK_API_URL = window.__BICARA_CONFIG__?.flaskApiUrl || 'http://localhost:5000';

function computeAvgBrightness(canvas) {
  const ctx = canvas.getContext('2d');
  const { width, height } = canvas;
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  let total = 0;
  const pixels = data.length / 4;
  for (let i = 0; i < data.length; i += 4) {
    // Luminance formula: 0.299R + 0.587G + 0.114B
    total += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  }
  return total / pixels;
}

export default function LiveVisionPortal() {
  const videoRef    = useRef(null);
  const canvasRef   = useRef(null);
  const intervalRef = useRef(null);
  const sessionId   = useRef(uuidv4());

  const [isActive,       setIsActive]       = useState(false);
  const [isLoading,      setIsLoading]      = useState(false);
  const [cameraError,    setCameraError]    = useState(null);
  const [currentSign,    setCurrentSign]    = useState(null);
  const [translations,   setTranslations]   = useState([]);
  const [pendingSentence,setPendingSentence] = useState(null);
  const [brightness,     setBrightness]     = useState(255);
  const [frameCount,     setFrameCount]     = useState(0);

  const lowLight = brightness < BRIGHTNESS_THRESHOLD;

  // ── Camera start ────────────────────────────────────────────
  const startCamera = useCallback(async () => {
    setCameraError(null);
    setIsLoading(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: 640, height: 480 },
        audio: false,
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setIsActive(true);
    } catch (err) {
      console.error('[LiveVisionPortal] Camera error:', err);
      setCameraError(err.name === 'NotAllowedError'
        ? 'Izin kamera ditolak. Harap aktifkan izin kamera di browser Anda.'
        : 'Kamera tidak dapat diakses. Pastikan perangkat memiliki kamera.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // ── Camera stop ─────────────────────────────────────────────
  const stopCamera = useCallback(() => {
    clearInterval(intervalRef.current);
    const stream = videoRef.current?.srcObject;
    if (stream) stream.getTracks().forEach(t => t.stop());
    if (videoRef.current) videoRef.current.srcObject = null;
    setIsActive(false);
    setCurrentSign(null);
    setBrightness(255);
    setFrameCount(0);
  }, []);

  // ── Frame capture + API call ─────────────────────────────────
  const captureAndInterpret = useCallback(async () => {
    const video  = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2) return;

    canvas.width  = video.videoWidth  || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    // Brightness check
    const avg = computeAvgBrightness(canvas);
    setBrightness(avg);

    // Get base64 frame
    const frameB64 = canvas.toDataURL('image/jpeg', 0.8).split(',')[1];
    setFrameCount(c => c + 1);

    try {
      const res = await fetch(`${FLASK_API_URL}/api/interpret`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          frame_b64:  frameB64,
          session_id: sessionId.current,
          timestamp:  new Date().toISOString(),
        }),
      });

      if (!res.ok) throw new Error(`API error: ${res.status}`);
      const data = await res.json();

      if (data.detected_sign) {
        setCurrentSign(data);

        if (data.full_sentence_if_complete) {
          setPendingSentence(data.full_sentence_if_complete);
          setTranslations(prev => [
            ...prev,
            {
              id:   uuidv4(),
              text: data.full_sentence_if_complete,
              time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
            },
          ].slice(-20));
        }
      }
    } catch (err) {
      console.error('[LiveVisionPortal] Interpret error:', err);
    }
  }, []);

  // ── Start/stop capture loop ──────────────────────────────────
  useEffect(() => {
    if (isActive) {
      intervalRef.current = setInterval(captureAndInterpret, CAPTURE_INTERVAL_MS);
    }
    return () => clearInterval(intervalRef.current);
  }, [isActive, captureAndInterpret]);

  // ── Cleanup on unmount ───────────────────────────────────────
  useEffect(() => () => stopCamera(), []);

  return (
    <div style={{ maxWidth: 1280, margin: '0 auto', padding: '40px 24px' }}>
      {/* Hero */}
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        style={{ textAlign: 'center', marginBottom: 48 }}
      >
        <h1 style={{
          fontSize: 'clamp(40px, 6vw, 72px)',
          fontWeight: 800,
          color: '#F0F0F0',
          lineHeight: 1.1,
          letterSpacing: '-0.03em',
          marginBottom: 16,
        }}>
          Suara untuk Semua Orang
        </h1>
        <p style={{ fontSize: 16, color: '#8A8A8A', maxWidth: 520, margin: '0 auto', lineHeight: 1.7 }}>
          Real-time sign language interpretation powered by advanced edge AI. Start your live
          session to connect instantly across communication barriers.
        </p>
      </motion.div>

      {/* Main portal grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1.6fr) minmax(0, 1fr)',
        gap: 24,
        alignItems: 'start',
      }}
        className="portal-grid"
      >
        {/* Left: Camera + Translation */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Camera card */}
          <motion.div
            className="glass-card"
            style={{ position: 'relative', overflow: 'hidden', aspectRatio: '16/10' }}
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.1 }}
          >
            {/* Video */}
            <video
              ref={videoRef}
              className="camera-feed"
              playsInline
              muted
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                borderRadius: 24,
                transform: 'scaleX(-1)',
                display: isActive ? 'block' : 'none',
              }}
            />

            {/* Hidden canvas for processing */}
            <canvas ref={canvasRef} style={{ display: 'none' }} />

            {/* Inactive placeholder */}
            {!isActive && (
              <div style={{
                position: 'absolute', inset: 0,
                display: 'flex', flexDirection: 'column',
                alignItems: 'center', justifyContent: 'center',
                gap: 16, borderRadius: 24,
                background: 'rgba(0,0,0,0.5)',
              }}>
                {isLoading ? (
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}
                    style={{
                      width: 40, height: 40, borderRadius: '50%',
                      border: '3px solid rgba(79,142,247,0.3)',
                      borderTopColor: '#4F8EF7',
                    }}
                  />
                ) : (
                  <>
                    <div style={{
                      width: 72, height: 72, borderRadius: '50%',
                      background: 'rgba(79,142,247,0.1)',
                      border: '2px dashed rgba(79,142,247,0.4)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 28,
                    }}>
                      📷
                    </div>
                    {cameraError ? (
                      <p style={{ fontSize: 13, color: '#FF5A5A', textAlign: 'center', maxWidth: 260, lineHeight: 1.5 }}>
                        {cameraError}
                      </p>
                    ) : (
                      <p style={{ fontSize: 13, color: '#8A8A8A' }}>
                        Kamera belum aktif
                      </p>
                    )}
                  </>
                )}
              </div>
            )}

            {/* Scan line overlay when active */}
            {isActive && <div className="scan-line" />}

            {/* Lighting warning */}
            <LightingWarning isVisible={isActive && lowLight} brightness={brightness} />

            {/* Frame counter */}
            {isActive && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                style={{
                  position: 'absolute', bottom: 16, left: 16,
                  background: 'rgba(0,0,0,0.6)',
                  backdropFilter: 'blur(8px)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: 8, padding: '4px 10px',
                  fontSize: 11, color: '#8A8A8A', fontFamily: 'monospace',
                }}
              >
                Frame #{frameCount} · {Math.round((brightness / 255) * 100)}% lux
              </motion.div>
            )}

            {/* Start/Stop button */}
            <div style={{ position: 'absolute', bottom: 16, right: 16 }}>
              {isActive ? (
                <button
                  id="camera-stop-btn"
                  onClick={stopCamera}
                  className="btn-danger"
                  style={{ backdropFilter: 'blur(12px)' }}
                >
                  ⏹ Stop
                </button>
              ) : (
                <button
                  id="camera-start-btn"
                  onClick={startCamera}
                  disabled={isLoading}
                  className="btn-primary"
                >
                  {isLoading ? '⏳ Memulai...' : '▶ Mulai Live'}
                </button>
              )}
            </div>
          </motion.div>

          {/* Translation display */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            <TranslationDisplay
              translations={translations}
              currentSign={currentSign}
              isLoading={isLoading}
              isActive={isActive}
            />
          </motion.div>
        </div>

        {/* Right: Voice-Link */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, delay: 0.15 }}
        >
          <VoiceLink
            sentence={pendingSentence}
            flaskApiUrl={FLASK_API_URL}
            onAudioEnd={() => setPendingSentence(null)}
          />
        </motion.div>
      </div>

      {/* Mobile responsive style */}
      <style>{`
        @media (max-width: 768px) {
          .portal-grid {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </div>
  );
}
