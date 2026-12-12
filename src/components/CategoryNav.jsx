import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Trophy,
  Music,
  Disc,
  Music2,
  Clapperboard,
  Dumbbell,
  Guitar,
  Mic,
  Mountain,
  Gift,
  Sparkles,
} from 'lucide-react';
import './CategoryNav.css';
import { categories as availableCategories } from '../services/eventService';
import { apiRequest } from '../services/api';

const knownCategories = [
  { id: 'Todos', label: 'Todos', icon: Sparkles },
  { id: 'futbol', label: 'Fútbol', icon: Trophy },
  { id: 'folklore', label: 'Folklore', icon: Music },
  { id: 'cumbia', label: 'Cumbia', icon: Disc },
  { id: 'salsa', label: 'Salsa', icon: Music2 },
  { id: 'teatro', label: 'Teatro', icon: Clapperboard },
  { id: 'deportes', label: 'Deportes', icon: Dumbbell },
  { id: 'rock', label: 'Rock', icon: Guitar },
  { id: 'conciertos', label: 'Conciertos', icon: Mic },
  { id: 'turismo', label: 'Turismo', icon: Mountain },
  { id: 'sorteos', label: 'Sorteos', icon: Gift },
  { id: 'entretenimiento', label: 'Entretenimiento', icon: Sparkles },
];
const slugify = (value) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const categories = [
  ...knownCategories,
  ...availableCategories.filter((label) => !['todos', 'futbol'].includes(slugify(label)) && !knownCategories.some((item) => item.label.toLowerCase() === label.toLowerCase())).map((label) => ({ id: slugify(label), label, icon: Sparkles })),
];

const CategoryNav = ({ activeCategory = 'Todos', onReset }) => {
  const navigate = useNavigate();
  const [items, setItems] = useState(categories);
  useEffect(() => {
    let cancelled = false;
    apiRequest('/api/categories').then(({ categories: rows }) => {
      if (!cancelled) setItems([{ id: 'Todos', label: 'Todos', icon: Sparkles }, ...rows.map(({ slug, name }) => ({ id: slug, label: name, icon: knownCategories.find((item) => item.id === slug)?.icon || Sparkles }))]);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const handleCategoryClick = (categoryId) => {
    if (categoryId === 'Todos') {
      if (onReset) onReset();
      else navigate('/');
      return;
    }
    navigate(categoryId === 'futbol' ? '/futbol' : `/categoria/${categoryId}`);
  };

  return (
    <nav className="category-nav">
      <div className="category-nav-scroll">
        {items.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            className={`category-chip ${activeCategory === id ? 'category-chip--active' : ''}`}
            onClick={() => handleCategoryClick(id)}
            aria-pressed={activeCategory === id}
          >
            <span className="category-chip-icon">
              <Icon size={16} />
            </span>
            {label}
          </button>
        ))}
      </div>
    </nav>
  );
};

export default CategoryNav;
