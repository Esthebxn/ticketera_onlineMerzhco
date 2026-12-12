import { Link, useParams } from 'react-router-dom';
import FeaturedEventLayout from './FeaturedEventLayout';

export default function EventSlotPage() {
  const { slotId } = useParams();
  const slot = Number(slotId);
  if (!/^[1-9]\d?$/.test(slotId) || slot > 20) {
    return <section className="page-not-found"><h1>Espacio no encontrado</h1><Link to="/">Volver a eventos</Link></section>;
  }

  return <FeaturedEventLayout slot={slot} />;
}
