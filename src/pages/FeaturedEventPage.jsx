import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { apiRequest } from '../services/api';
import FeaturedEventLayout from './FeaturedEventLayout';

export default function FeaturedEventPage() {
  const { id } = useParams();
  return <FeaturedEventDetails key={id} id={id} />;
}

function FeaturedEventDetails({ id }) {
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    apiRequest(`/api/events/${encodeURIComponent(id)}`)
      .then((data) => { if (!cancelled) setEvent(data.event); })
      .catch((requestError) => { if (!cancelled) setError(requestError.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [id]);

  if (loading) return <section className="featured-event-state">Cargando evento…</section>;
  if (error || !event) return <section className="featured-event-state"><h1>No encontramos este evento</h1><p>{error || 'Puede que ya no esté publicado.'}</p><Link className="featured-event-back" to="/"><ArrowLeft size={17} /> Volver a eventos</Link></section>;

  return <FeaturedEventLayout event={event} />;
}
