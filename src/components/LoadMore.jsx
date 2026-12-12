import React from 'react';
import { ChevronDown, Loader2 } from 'lucide-react';
import './LoadMore.css';

const LoadMore = ({ onClick, loading = false }) => {
  return (
    <div className="load-more">
      <button
        className={`load-more__button ${loading ? 'load-more__button--loading' : ''}`}
        onClick={onClick}
        disabled={loading}
      >
        {loading ? (
          <>
            <Loader2 className="load-more__spinner" size={18} />
            <span>Cargando...</span>
          </>
        ) : (
          <>
            <span>Ver más eventos</span>
            <ChevronDown size={18} />
          </>
        )}
      </button>
    </div>
  );
};

export default LoadMore;
