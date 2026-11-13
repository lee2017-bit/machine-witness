import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import RadarPage from './RadarPage.jsx';
import HotspotPanel from './HotspotPanel.jsx';
import PortalReport from './PortalReport.jsx';
import { getContext } from './api.js';
import './styles.css';

function App() {
  const [context, setContext] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    getContext().then(setContext).catch((e) => setError(e.message));
  }, []);
  if (error) return <div className="loading">{error}</div>;
  if (!context) return null;
  if (context.moduleKey === 'nmr-portal-report') return <PortalReport />;
  return context.moduleKey === 'nmr-hotspot-context' ? <HotspotPanel /> : <RadarPage context={context} />;
}

createRoot(document.getElementById('root')).render(<App />);
