import React, { useState, useEffect, useRef } from 'react';
import { motion, useMotionValue, useSpring, animate } from 'framer-motion';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, LineChart, Line,
} from 'recharts';

// ── Animated counter ─────────────────────────────────────────
function AnimatedNumber({ value, format = v => v.toLocaleString('id-ID') }) {
  const mv    = useMotionValue(0);
  const spring = useSpring(mv, { stiffness: 60, damping: 20 });
  const [display, setDisplay] = useState('0');

  useEffect(() => {
    mv.set(0);
    const ctrl = animate(mv, value, { duration: 1.8, ease: 'easeOut' });
    const unsub = spring.onChange(v => setDisplay(format(Math.round(v))));
    return () => { ctrl.stop(); unsub(); };
  }, [value]);

  return <span>{display}</span>;
}

// ── Metric card ───────────────────────────────────────────────
function MetricCard({ icon, label, value, sub, color, delay = 0 }) {
  return (
    <motion.div
      className="glass-card glass-card-hover"
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay }}
      style={{ padding: 24 }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
        <div>
          <p style={{ fontSize: 12, color: '#8A8A8A', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>
            {label}
          </p>
          <p style={{ fontSize: 36, fontWeight: 700, color: '#F0F0F0', letterSpacing: '-0.02em', lineHeight: 1 }}>
            {value}
          </p>
        </div>
        <div style={{
          width: 40, height: 40, borderRadius: 12,
          background: `${color}1A`,
          border: `1px solid ${color}33`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 18,
        }}>
          {icon}
        </div>
      </div>
      {sub && <p style={{ fontSize: 12, color: '#8A8A8A' }}>{sub}</p>}
    </motion.div>
  );
}

// ── Custom tooltip ────────────────────────────────────────────
function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: 'rgba(20,20,20,0.95)',
      border: '1px solid rgba(255,255,255,0.1)',
      borderRadius: 12, padding: '10px 14px',
      fontSize: 13, color: '#F0F0F0',
    }}>
      <p style={{ fontWeight: 600, marginBottom: 4 }}>{label}</p>
      <p style={{ color: '#4F8EF7' }}>{(payload[0].value || 0).toLocaleString('id-ID')} kata</p>
    </div>
  );
}

// ── Activity item ─────────────────────────────────────────────
function ActivityItem({ gesture, confidence, timeAgo, delay }) {
  const color = confidence > 0.8 ? '#34D399' : confidence >= 0.5 ? '#F5A623' : '#FF5A5A';
  const icon  = confidence > 0.8 ? '✅' : confidence >= 0.5 ? '⚠️' : '❌';
  return (
    <motion.div
      initial={{ opacity: 0, x: 12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay }}
      style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '14px 0',
        borderBottom: '1px solid rgba(255,255,255,0.05)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <span style={{ fontSize: 18 }}>{icon}</span>
        <div>
          <p style={{ fontSize: 14, fontWeight: 600, color: '#F0F0F0' }}>"{gesture}"</p>
          <p style={{ fontSize: 12, color: '#8A8A8A', marginTop: 2 }}>{timeAgo}</p>
        </div>
      </div>
      <span style={{
        fontSize: 13, fontWeight: 700, color,
        background: `${color}1A`,
        border: `1px solid ${color}33`,
        padding: '3px 10px', borderRadius: 20,
      }}>
        {Math.round(confidence * 100)}%
      </span>
    </motion.div>
  );
}

// ── Top gesture bar ───────────────────────────────────────────
function TopGestureBar({ gesture, count, maxCount, rank, delay }) {
  const pct = maxCount > 0 ? (count / maxCount) * 100 : 0;
  const colors = ['#4F8EF7', '#00D9C0', '#F5A623', '#34D399', '#A78BFA'];
  const color  = colors[rank % colors.length];
  return (
    <motion.div
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay }}
      style={{ marginBottom: 14 }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
        <span style={{ fontSize: 13, color: '#C0C0C0', fontWeight: 500 }}>
          #{rank + 1} {gesture}
        </span>
        <span style={{ fontSize: 13, color: '#8A8A8A' }}>
          {count.toLocaleString('id-ID')}
        </span>
      </div>
      <div style={{ height: 6, background: 'rgba(255,255,255,0.06)', borderRadius: 3, overflow: 'hidden' }}>
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 1, delay: delay + 0.2, ease: 'easeOut' }}
          style={{ height: '100%', background: color, borderRadius: 3 }}
        />
      </div>
    </motion.div>
  );
}

// ── Main Dashboard ────────────────────────────────────────────
export default function ImpactDashboard() {
  const [metrics,   setMetrics]   = useState(null);
  const [activity,  setActivity]  = useState([]);
  const [chartData, setChartData] = useState([]);
  const [chartRange, setChartRange] = useState(7);
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState(null);
  const [isDemo,    setIsDemo]    = useState(false);

  const fetchAll = async (days = 7) => {
    setLoading(true);
    setError(null);
    try {
      const [mRes, aRes, cRes] = await Promise.all([
        fetch('/api/dashboard/metrics'),
        fetch('/api/dashboard/activity'),
        fetch(`/api/dashboard/chart?days=${days}`),
      ]);
      const [m, a, c] = await Promise.all([mRes.json(), aRes.json(), cRes.json()]);
      if (m.success) { setMetrics(m.data); if (m.demo) setIsDemo(true); }
      if (a.success) setActivity(a.data);
      if (c.success) setChartData(c.data);
    } catch (err) {
      setError('Gagal memuat data. Coba lagi nanti.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAll(chartRange); }, [chartRange]);

  if (loading) {
    return (
      <div style={{ maxWidth: 1280, margin: '0 auto', padding: '60px 24px', textAlign: 'center' }}>
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}
          style={{
            width: 48, height: 48, margin: '0 auto 16px',
            borderRadius: '50%',
            border: '3px solid rgba(79,142,247,0.3)',
            borderTopColor: '#4F8EF7',
          }}
        />
        <p style={{ color: '#8A8A8A', fontSize: 14 }}>Memuat data dampak...</p>
      </div>
    );
  }

  const avgPct = metrics ? Math.round(metrics.avg_confidence * 100) : 0;
  const topGestures = metrics?.top_gestures || [];
  const maxCount = topGestures.length > 0 ? topGestures[0].count : 1;

  return (
    <div style={{ maxWidth: 1280, margin: '0 auto', padding: '40px 24px' }}>
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} style={{ marginBottom: 40 }}>
        <h1 style={{ fontSize: 40, fontWeight: 800, color: '#F0F0F0', letterSpacing: '-0.02em', marginBottom: 8 }}>
          Impact Dashboard
        </h1>
        <p style={{ fontSize: 15, color: '#8A8A8A' }}>Real-time metrics and translation history.</p>
        {isDemo && (
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            marginTop: 12, padding: '6px 14px',
            background: 'rgba(245,166,35,0.1)', border: '1px solid rgba(245,166,35,0.25)',
            borderRadius: 20, fontSize: 12, color: '#F5A623',
          }}>
            ⚡ Mode Demo — Data BigQuery tidak tersedia
          </div>
        )}
      </motion.div>

      {error && (
        <div style={{
          background: 'rgba(255,90,90,0.1)', border: '1px solid rgba(255,90,90,0.25)',
          borderRadius: 16, padding: 16, color: '#FF5A5A', marginBottom: 24, fontSize: 14,
        }}>
          ⚠️ {error}
        </div>
      )}

      {/* Metric cards */}
      {metrics && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: 16, marginBottom: 32,
        }}>
          <MetricCard
            icon="🌐" label="Total Words" delay={0}
            color="#4F8EF7"
            value={<AnimatedNumber value={metrics.total_words} />}
            sub="↑ 12% from last week"
          />
          <MetricCard
            icon="📊" label="Sessions Today" delay={0.05}
            color="#00D9C0"
            value={<AnimatedNumber value={metrics.sessions_today} />}
            sub="Peak at 2:00 PM"
          />
          <MetricCard
            icon="✅" label="Avg Confidence" delay={0.1}
            color="#34D399"
            value={<AnimatedNumber value={avgPct} format={v => `${v}%`} />}
            sub="Across all gestures"
          />
          <MetricCard
            icon="🤟" label="Top Gesture" delay={0.15}
            color="#A78BFA"
            value={topGestures[0] ? `"${topGestures[0].gesture}"` : '—'}
            sub={topGestures[0] ? `${topGestures[0].count.toLocaleString('id-ID')} translations` : ''}
          />
        </div>
      )}

      {/* Charts row */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 360px', gap: 24, marginBottom: 32 }} className="chart-grid">
        {/* Bar/Line chart */}
        <motion.div
          className="glass-card"
          initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          style={{ padding: 24 }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
            <h2 style={{ fontSize: 16, fontWeight: 600, color: '#F0F0F0' }}>
              Words Translated (Last {chartRange} Days)
            </h2>
            <div style={{ display: 'flex', gap: 6 }}>
              {[7, 30].map(d => (
                <button
                  key={d}
                  id={`chart-range-${d}`}
                  onClick={() => setChartRange(d)}
                  style={{
                    padding: '4px 12px', borderRadius: 8, fontSize: 12, cursor: 'pointer',
                    fontFamily: 'Inter, sans-serif', fontWeight: 600,
                    background: chartRange === d ? 'rgba(79,142,247,0.2)' : 'rgba(255,255,255,0.05)',
                    border: `1px solid ${chartRange === d ? 'rgba(79,142,247,0.4)' : 'rgba(255,255,255,0.08)'}`,
                    color: chartRange === d ? '#4F8EF7' : '#8A8A8A',
                    transition: 'all 0.2s',
                  }}
                >
                  {d}D
                </button>
              ))}
            </div>
          </div>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={chartData} margin={{ top: 4, right: 0, bottom: 0, left: -16 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
              <XAxis
                dataKey={d => d.label || d.day?.slice(5)}
                tick={{ fill: '#8A8A8A', fontSize: 11 }}
                axisLine={false} tickLine={false}
              />
              <YAxis
                tick={{ fill: '#8A8A8A', fontSize: 11 }}
                axisLine={false} tickLine={false}
                tickFormatter={v => v >= 1000 ? `${(v/1000).toFixed(0)}k` : v}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(79,142,247,0.05)' }} />
              <Bar dataKey="words" fill="#4F8EF7" radius={[4, 4, 0, 0]} maxBarSize={40} />
            </BarChart>
          </ResponsiveContainer>
        </motion.div>

        {/* Recent Activity */}
        <motion.div
          className="glass-card"
          initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          style={{ padding: 24 }}
        >
          <h2 style={{ fontSize: 16, fontWeight: 600, color: '#F0F0F0', marginBottom: 16 }}>
            Recent Activity
          </h2>
          <div style={{ overflowY: 'auto', maxHeight: 280 }}>
            {activity.length > 0 ? activity.slice(0, 8).map((item, i) => (
              <ActivityItem
                key={i}
                gesture={item.gesture_type}
                confidence={item.confidence_score}
                timeAgo={formatTimeAgo(item.timestamp)}
                delay={i * 0.05}
              />
            )) : (
              <p style={{ color: '#8A8A8A', fontSize: 13, textAlign: 'center', paddingTop: 40 }}>
                Belum ada aktivitas
              </p>
            )}
          </div>
        </motion.div>
      </div>

      {/* Removed Top 5 Gestures */}

      <style>{`
        @media (max-width: 900px) {
          .chart-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
}

function formatTimeAgo(timestamp) {
  if (!timestamp) return '';
  const diff = Math.floor((Date.now() - new Date(timestamp).getTime()) / 1000);
  if (diff < 60)   return 'Baru saja';
  if (diff < 3600) return `${Math.floor(diff / 60)} min lalu`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} jam lalu`;
  return `${Math.floor(diff / 86400)} hari lalu`;
}
