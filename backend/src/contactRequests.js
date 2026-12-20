import { contactRequestTypes } from '../../shared/contactRequests.js';

export function parseContactRequest(body = {}) {
  const text = (field) => typeof body?.[field] === 'string' ? body[field].trim() : '';
  const value = {
    requestType: text('requestType'), document: text('document'), subject: text('subject'),
    firstName: text('firstName'), lastName: text('lastName'), email: text('email').toLowerCase(),
    phone: text('phone'), message: text('message'),
  };
  if (!contactRequestTypes.includes(value.requestType)) return { error: 'Selecciona un tipo de solicitud válido.' };
  if (!/^[A-Za-z0-9-]{5,20}$/.test(value.document)) return { error: 'Ingresa un DNI o CE válido.' };
  if (value.subject.length < 3 || value.subject.length > 160 || value.firstName.length < 2 || value.firstName.length > 80
    || value.lastName.length < 2 || value.lastName.length > 80) return { error: 'Revisa el asunto, nombres y apellidos.' };
  if (value.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email)
    || !/^\+?[\d ()-]{7,30}$/.test(value.phone) || !/^\d{7,15}$/.test(value.phone.replace(/\D/g, ''))) {
    return { error: 'Revisa el correo electrónico y número de celular.' };
  }
  if (value.message.length < 10 || value.message.length > 500) return { error: 'El mensaje debe tener entre 10 y 500 caracteres.' };
  if (body?.accepted !== true) return { error: 'Acepta los términos y la política de privacidad para continuar.' };
  return { value };
}
