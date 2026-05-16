import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';

/**
 * LightingWarning — Generative UI overlay that warns users
 * when the camera frame is too dark for accurate sign detection.
 *
 * Spec:
 * - avgBrightness < 60 → show this overlay
 * - Framer Motion pulsing opacity animation
 * - Glassmorphism 2.0 styling
 */
export default function LightingWarning({ isVisible, brightness }) {
  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          key="lighting-warning"
          initial={{ opacity: 0, y: -10, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -10, scale: 0.96 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
          style={{
            position: 'absolute',
            top: 16,
            right: 16,
            zIndex: 20,
            display: 'flex',
            alignItems: 'flex-start',
            gap: 12,
            padding: '14px 18px',
            background: 'rgba(245,166,35,0.12)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            border: '1px solid rgba(245,166,35,0.35)',
            borderRadius: 16,
            maxWidth: 280,
            boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
          }}
        >
          {/* Pulsing icon */}
          <motion.div
            animate={{ opacity: [0.6, 1, 0.6] }}
            transition={{ repeat: Infinity, duration: 1.5, ease: 'easeInOut' }}
            style={{
              fontSize: 20,
              flexShrink: 0,
              marginTop: 1,
            }}
          >
            💡
          </motion.div>

          <div>
            <motion.p
              animate={{ opacity: [0.7, 1, 0.7] }}
              transition={{ repeat: Infinity, duration: 1.5, ease: 'easeInOut' }}
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: '#F5A623',
                marginBottom: 4,
                letterSpacing: '0.02em',
                textTransform: 'uppercase',
              }}
            >
              Pencahayaan Kurang Optimal
            </motion.p>
            <p style={{ fontSize: 12, color: 'rgba(245,166,35,0.85)', lineHeight: 1.5 }}>
              Harap pindah ke area lebih terang untuk hasil terjemahan yang akurat.
            </p>
            {typeof brightness === 'number' && (
              <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                <div style={{
                  flex: 1, height: 4, background: 'rgba(245,166,35,0.2)',
                  borderRadius: 2, overflow: 'hidden',
                }}>
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min((brightness / 255) * 100, 100)}%` }}
                    style={{
                      height: '100%',
                      background: 'linear-gradient(90deg, #F5A623, #FF8A00)',
                      borderRadius: 2,
                    }}
                    transition={{ duration: 0.5 }}
                  />
                </div>
                <span style={{ fontSize: 10, color: '#F5A623', fontWeight: 700, minWidth: 28 }}>
                  {Math.round((brightness / 255) * 100)}%
                </span>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
