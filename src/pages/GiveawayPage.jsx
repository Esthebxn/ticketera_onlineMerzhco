import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CalendarDays, CalendarPlus, Check, Gift, Info, Link2, Ticket } from 'lucide-react';
import { giveawayPath } from '../../shared/bannerDefaults';
import phones from '../assets/sorteo-iphone.svg';
import './GiveawayPage.css';

export default function GiveawayPage() {
  const [copyStatus, setCopyStatus] = useState('');

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Sorteo del iPhone 18 Pro | Merz Publicidad';
    return () => { document.title = previousTitle; };
  }, []);

  async function copyLink() {
    const url = new URL(giveawayPath, window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setCopyStatus('copied');
    } catch {
      setCopyStatus('manual');
    }
  }

  return (
    <article className="giveaway" aria-labelledby="giveaway-title">
      <div className="giveaway__container">
        <div className="giveaway__toolbar">
          <Link to="/"><ArrowLeft size={18} aria-hidden="true" />Volver al inicio</Link>
          <button type="button" onClick={copyLink} aria-live="polite">
            {copyStatus === 'copied'
              ? <><Check size={18} aria-hidden="true" />Enlace copiado</>
              : <><Link2 size={18} aria-hidden="true" />Copiar enlace</>}
          </button>
        </div>
        {copyStatus === 'manual' && (
          <p className="giveaway__copy" role="status">Copia este enlace para compartir el sorteo
            <input readOnly aria-label="Enlace del sorteo" value={new URL(giveawayPath, window.location.origin).href}
              onFocus={(event) => event.target.select()} />
          </p>
        )}
        <div className="giveaway__hero">
          <h1 id="giveaway-title">
            <span><Gift size={19} aria-hidden="true" />Sorteo</span>
            iPhone 18 Pro
          </h1>
          <img className="giveaway__phones" src={phones} alt="" width="500" height="480" />
          <dl className="giveaway__details">
            <div>
              <dt><CalendarDays size={18} aria-hidden="true" />Fecha del sorteo</dt>
              <dd><time dateTime="2026-12-23">23 de diciembre de 2026</time></dd>
            </div>
            <div>
              <dt><Ticket size={18} aria-hidden="true" />Por participación</dt>
              <dd>S/ 3.00</dd>
            </div>
          </dl>
          <a className="giveaway__calendar" href="/sorteo-iphone-18-pro.ics" download>
            <CalendarPlus size={20} aria-hidden="true" />Guardar en calendario
          </a>
        </div>
        <p className="giveaway__notice">
          <Info size={18} aria-hidden="true" />
          Las inscripciones y los pagos para este sorteo no están disponibles en Merz.
        </p>
      </div>
    </article>
  );
}
