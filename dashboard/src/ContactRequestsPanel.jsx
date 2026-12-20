import { Mail } from 'lucide-react';
import { Empty, Heading } from './AdminUI';
import { dateLabel } from './format';
import './ContactRequestsPanel.css';

export default function ContactRequestsPanel({ requests }) {
  return <>
    <Heading title="Solicitudes de contacto" description="Consultas enviadas desde la página de contacto." />
    <section className="admin-panel">
      {requests.length ? <div className="contact-requests-list">
        {requests.map((request) => <article className="contact-request-card" key={request.id}>
          <div className="contact-request-card__head">
            <div><strong>MC-{request.id} · {request.subject}</strong><small>{request.requestType}</small></div>
            <time>{dateLabel(request.createdAt)}</time>
          </div>
          <p>{request.message}</p>
          <div className="contact-request-card__details">
            <span>{request.firstName} {request.lastName}</span>
            <span>DNI/CE: {request.document}</span>
            <a href={`mailto:${request.email}`}>{request.email}</a>
            <a href={`tel:${request.phone.replace(/[^\d+]/g, '')}`}>{request.phone}</a>
          </div>
        </article>)}
      </div> : <Empty icon={Mail}>Todavía no hay solicitudes de contacto.</Empty>}
    </section>
  </>;
}
