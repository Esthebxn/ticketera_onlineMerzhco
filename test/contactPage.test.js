import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { createServer } from 'vite';

test('el formulario de contacto aparece al elegir un tipo', async (t) => {
  const { window } = new JSDOM('<div id="root"></div>', { url: 'http://localhost/contacto' });
  const { document } = window;
  Object.assign(globalThis, {
    window, document, localStorage: window.localStorage, FormData: window.FormData,
    IS_REACT_ACT_ENVIRONMENT: true,
    fetch: async () => Response.json({ content: {} }),
  });
  const vite = await createServer({ configFile: false, appType: 'custom', optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, hmr: false, ws: false, watch: null } });
  const require = createRequire(new URL('../package.json', import.meta.url));
  const React = require('react');
  const { act } = React;
  const { createRoot } = require('react-dom/client');
  const { MemoryRouter } = require('react-router-dom');
  const { default: ContactPage } = await vite.ssrLoadModule('/src/pages/ContactPage.jsx');
  const root = createRoot(document.getElementById('root'));
  t.after(async () => { await act(async () => root.unmount()); window.close(); await vite.close(); });
  await act(async () => root.render(React.createElement(MemoryRouter, null, React.createElement(ContactPage))));
  assert.equal(document.querySelector('[name=document]'), null);
  const select = document.querySelector('[name=requestType]');
  await act(async () => {
    select.value = 'Necesito ayuda con mis boletos';
    select.dispatchEvent(new window.Event('change', { bubbles: true }));
  });
  assert.equal(document.querySelectorAll('.contact-page__fields input').length, 6);
  assert.equal(document.querySelector('.contact-page__counter').textContent, '0/500 caracteres');
  assert.equal(document.querySelector('[name=message]').maxLength, 500);
  assert.ok(document.querySelector('.contact-page__submit'));
});
