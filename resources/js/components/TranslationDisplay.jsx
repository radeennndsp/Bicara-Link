import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';

function ConfidenceBadge({ score }) {
  const pct = Math.round(score * 100);
  let color, bg, border;
  if (score > 0.8) {
    color = '#34D399'; bg = 'rgba(52,211,153,0.15)'; border = 'rgba(52,211,153,0.3)';
  } else if (score >= 0.5) {
    color = '#F5A623'; bg = 'rgba(245,166,35,0.15)'; border = 'rgba(245,166,35,0.3)';
  } else {
    color = '#FF5A5A'; bg = 'rgba(255,90,90,0.15)'; border = 'rgba(255,90,90,0.3)';
  }
  return (
    <motion.span
      initial={{ scale: 0, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 400, damping: 20 }}
      style={{
        display: 'inline-flex', alignItems: 'center',
        padding: '2px 7px', borderRadius: 20,
        fontSize: 10, fontWeight: 700, letterSpacing: '0.03em',
        verticalAlign: 'middle', marginLeft: 4,
        background: bg, color, border: `1px solid ${border}`,
      }}
    >
      {pct}%
    </motion.span>
  );
}

function EmptyState() {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
      style={{ textAlign: 'center', padding: '32px 0', color: '#8A8A8A' }}>
      <motion.div
        animate={{ scale: [1, 1.05, 1] }}
        transition={{ repeat: Infinity, duration: 3, ease: 'easeInOut' }}
        style={{ fontSize: 36, marginBottom: 12 }}>🤟</motion.div>
      <p style={{ fontSize: 14, fontWeight: 500 }}>Mulai sesi live untuk melihat terjemahan...</p>
      <p style={{ fontSize: 12, color: '#5A5A5A', marginTop: 6 }}>Arahkan tangan Anda ke kamera</p>
    </motion.div>
  );
}

export default function TranslationDisplay({ translations, currentSign, isLoading, isActive }) {
  const words = currentSign?.full_sentence_if_complete
    ? currentSign.full_sentence_if_complete.split(' ')
    : currentSign?.detected_sign ? [currentSign.detected_sign] : [];

  return (
    <div style={{
      background: 'rgba(255,255,255,0.03)',
      border: '1px solid rgba(255,255,255,0.08)',
      borderRadius: 20, padding: '20px 24px', minHeight: 140,
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <span style={{ fontSize: 12, color: '#8A8A8A', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
          Live Interpretation
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <div className={`status-dot ${isActive ? 'active' : 'inactive'}`} />
          <span style={{ fontSize: 12, color: isActive ? '#34D399' : '#8A8A8A', fontWeight: 600 }}>
            {isActive ? 'Active' : 'Inactive'}
          </span>
        </div>
      </div>

      <div style={{ overflowY: 'auto', maxHeight: 200 }}>
        <AnimatePresence mode="popLayout">
          {!isActive && translations.length === 0 && words.length === 0
            ? <EmptyState key="empty" />
            : (
              <>
                {words.length > 0 && (
                  <motion.div key={`sign-${Date.now()}`} layout
                    style={{ flexWrap: 'wrap', display: 'flex', marginBottom: 8 }}>
                    {words.map((word, i) => (
                      <motion.span key={`${word}-${i}`}
                        initial={{ opacity: 0, y: 12, filter: 'blur(4px)' }}
                        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                        transition={{ delay: i * 0.08, duration: 0.35 }}
                        style={{ display: 'inline-flex', alignItems: 'baseline', marginRight: 6 }}>
                        <span style={{ fontSize: 22, fontWeight: 600, color: '#F0F0F0' }}>{word}</span>
                        {typeof currentSign?.confidence === 'number' && <ConfidenceBadge score={currentSign.confidence} />}
                      </motion.span>
                    ))}
                  </motion.div>
                )}
                {translations.slice(-5).map(item => (
                  <motion.div key={item.id}
                    initial={{ opacity: 0, x: -12 }} animate={{ opacity: 0.5, x: 0 }} exit={{ opacity: 0 }}
                    style={{ fontSize: 14, color: '#5A5A5A', marginBottom: 6, display: 'flex', gap: 8 }}>
                    <span>{item.text}</span>
                    <span style={{ fontSize: 11, color: '#3A3A3A' }}>{item.time}</span>
                  </motion.div>
                ))}
              </>
            )}
        </AnimatePresence>
      </div>
    </div>
  );
}
