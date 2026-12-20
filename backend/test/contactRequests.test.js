import assert from 'node:assert/strict';
import test from 'node:test';
import { contactRequestTypes } from '../../shared/contactRequests.js';
import { parseContactRequest } from '../src/contactRequests.js';

const valid = {
  requestType: contactRequestTypes[0], document: '12345678', subject: 'Consulta de boletos',
  firstName: 'Ana', lastName: 'Pérez', email: 'Ana@Ejemplo.com', phone: '987654321',
  message: 'Necesito ayuda con mi pedido.', accepted: true,
};

test('valida y normaliza una solicitud de contacto', () => {
  const { value } = parseContactRequest(valid);
  assert.equal(value.email, 'ana@ejemplo.com');
  assert.equal(value.document, valid.document);
  assert.equal(value.message, valid.message);
  assert.equal('accepted' in value, false);
});

test('rechaza solicitudes incompletas y mensajes fuera del límite', () => {
  assert.ok(parseContactRequest(null).error);
  assert.ok(parseContactRequest({ ...valid, requestType: 'Otro' }).error);
  assert.ok(parseContactRequest({ ...valid, message: 'corto' }).error);
  assert.ok(parseContactRequest({ ...valid, message: 'x'.repeat(501) }).error);
  assert.ok(parseContactRequest({ ...valid, accepted: false }).error);
});
