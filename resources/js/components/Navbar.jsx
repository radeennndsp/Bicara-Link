import React from 'react';
import { motion } from 'framer-motion';

const NAV_ITEMS = [
  { id: 'portal', label: 'Portal' },
  { id: 'voice-link', label: 'Voice-Link' },
  { id: 'impact', label: 'Impact' },
  { id: 'docs', label: 'Docs' },
];

export default function Navbar({ activePage, setActivePage }) {
  return (
    <nav style={{
      position: 'sticky',
      top: 0,
      zIndex: 100,
      borderBottom: '1px solid rgba(255,255,255,0.06)',
      background: 'rgba(10,10,10,0.85)',
      backdropFilter: 'blur(20px)',
      WebkitBackdropFilter: 'blur(20px)',
    }}>
      <div style={{
        maxWidth: 1280,
        margin: '0 auto',
        padding: '0 24px',
        height: 64,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}>
        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 32, height: 32,
            background: 'linear-gradient(135deg, #4F8EF7, #00D9C0)',
            borderRadius: 8,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 16,
          }}>
            🤟
          </div>
          <span style={{ fontWeight: 700, fontSize: 18, color: '#F0F0F0', letterSpacing: '-0.02em' }}>
            BicaraLink
          </span>
        </div>

        {/* Nav Links */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          {NAV_ITEMS.map(item => (
            <button
              key={item.id}
              onClick={() => setActivePage(item.id)}
              id={`nav-${item.id}`}
              style={{
                position: 'relative',
                padding: '8px 18px',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: activePage === item.id ? '#F0F0F0' : '#8A8A8A',
                fontSize: 14,
                fontWeight: activePage === item.id ? 600 : 400,
                fontFamily: 'Inter, sans-serif',
                transition: 'color 0.2s',
                borderRadius: 8,
              }}
            >
              {item.label}
              {activePage === item.id && (
                <motion.div
                  layoutId="nav-indicator"
                  style={{
                    position: 'absolute',
                    bottom: -1,
                    left: '50%',
                    transform: 'translateX(-50%)',
                    width: 20,
                    height: 2,
                    background: 'linear-gradient(90deg, #4F8EF7, #00D9C0)',
                    borderRadius: 2,
                  }}
                  transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                />
              )}
            </button>
          ))}
        </div>

        {/* CTA & Icons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          {/* Notification Icon */}
          <button style={{
            background: 'none', border: 'none', color: '#8A8A8A', cursor: 'pointer',
            fontSize: 18, padding: 4, transition: 'color 0.2s',
          }} onMouseOver={e => e.target.style.color = '#F0F0F0'} onMouseOut={e => e.target.style.color = '#8A8A8A'}>
            🔔
          </button>
          
          {/* Settings Icon */}
          <button style={{
            background: 'none', border: 'none', color: '#8A8A8A', cursor: 'pointer',
            fontSize: 18, padding: 4, transition: 'color 0.2s',
          }} onMouseOver={e => e.target.style.color = '#F0F0F0'} onMouseOut={e => e.target.style.color = '#8A8A8A'}>
            ⚙️
          </button>

          <button
            id="nav-start-live"
            onClick={() => setActivePage('portal')}
            style={{ 
              padding: '6px 16px', 
              fontSize: 13, 
              background: '#F0F0F0', 
              color: '#0A0A0A',
              border: 'none',
              borderRadius: 20,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Start Live
          </button>
        </div>
      </div>
    </nav>
  );
}
