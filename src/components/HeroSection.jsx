import React, { useEffect, useState } from 'react';
import SearchBar from './SearchBar';
import './HeroSection.css';
import { siteContent } from '../services/eventService';
import { apiRequest } from '../services/api';

const HeroSection = ({ search }) => {
  const [content, setContent] = useState(siteContent);
  useEffect(() => { let cancelled = false; apiRequest('/api/settings').then((data) => { if (!cancelled) setContent(data.content); }).catch(() => {}); return () => { cancelled = true; }; }, []);
  return (
    <section className="hero-section">
      <div className="hero-content">
        <h1 className="hero-heading">{content.heroTitle}</h1>
        <p className="hero-subtitle">{content.heroSubtitle}</p>
        <SearchBar {...search} />
      </div>
    </section>
  );
};

export default HeroSection;


