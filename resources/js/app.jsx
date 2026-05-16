import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { AnimatePresence, motion } from 'framer-motion';
import Navbar from './components/Navbar.jsx';
import LiveVisionPortal from './components/LiveVisionPortal.jsx';
import ImpactDashboard from './components/ImpactDashboard.jsx';

// Pages
const pages = ['portal', 'impact'];

function App() {
  const [activePage, setActivePage] = useState('portal');

  return (
    <div style={{ minHeight: '100vh', background: '#0A0A0A' }}>
      <Navbar activePage={activePage} setActivePage={setActivePage} />
      <AnimatePresence mode="wait">
        {activePage === 'portal' && (
          <motion.div
            key="portal"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.35, ease: 'easeInOut' }}
          >
            <LiveVisionPortal />
          </motion.div>
        )}
        {activePage === 'impact' && (
          <motion.div
            key="impact"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.35, ease: 'easeInOut' }}
          >
            <ImpactDashboard />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Footer */}
      <footer style={{
        borderTop: '1px solid rgba(255,255,255,0.06)',
        padding: '24px',
        textAlign: 'center',
        color: '#8A8A8A',
        fontSize: '13px',
        marginTop: '60px',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', maxWidth: 1280, margin: '0 auto', flexWrap: 'wrap', gap: 12 }}>
          <span>© 2024 BicaraLink. Built for Accessibility.</span>
          <div style={{ display: 'flex', gap: 24 }}>
            {['Privacy', 'Terms', 'Community', 'API'].map(link => (
              <a key={link} href="#" style={{ color: '#8A8A8A', textDecoration: 'none', transition: 'color 0.2s' }}
                onMouseEnter={e => e.target.style.color = '#F0F0F0'}
                onMouseLeave={e => e.target.style.color = '#8A8A8A'}>
                {link}
              </a>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}

// Mount React app
const container = document.getElementById('app');
if (container) {
  const root = createRoot(container);
  root.render(<App />);
}
