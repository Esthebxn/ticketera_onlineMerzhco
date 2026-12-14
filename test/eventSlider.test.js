import assert from 'node:assert/strict';
import test from 'node:test';
import { act, createElement, StrictMode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { JSDOM } from 'jsdom';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';
import { nextSlide, slideIndexes } from '../src/components/sliderNavigation.js';

test('las flechas recorren 15 afiches y vuelven al primero en ambos sentidos', () => {
  for (const step of [1, -1]) {
    let current = 0;
    const seen = new Set();
    for (let i = 0; i < 15; i++) {
      seen.add(current);
      const next = nextSlide(current, step, 15);
      assert.equal(next.previous, current);
      assert.equal(next.direction, step);
      assert.ok(slideIndexes(current, null, 15).includes(next.active));
      current = next.active;
    }
    assert.equal(seen.size, 15);
    assert.equal(current, 0);
  }
});

test('el salto directo conserva el afiche saliente sin duplicar imágenes', () => {
  const { active, previous } = nextSlide(0, 8, 15);
  assert.equal(active, 8);
  assert.deepEqual(slideIndexes(active, previous, 15).sort((a, b) => a - b), [0, 7, 8, 9]);
  assert.deepEqual(slideIndexes(0, 14, 2), [0, 1]);
  assert.deepEqual(slideIndexes(0, null, 1), [0]);
});

async function loadSlider(t) {
  const vite = await createServer({
    configFile: false, appType: 'custom', optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  });
  t.after(() => vite.close());
  return (await vite.ssrLoadModule('/src/components/EventSlider.jsx')).default;
}

test('el carrusel incluye cada evento y limita la precarga, incluso cuando falta el afiche', async (t) => {
  const Slider = await loadSlider(t);
  const render = (events) => renderToStaticMarkup(createElement(MemoryRouter, null, createElement(Slider, { events })));
  const fixtures = Array.from({ length: 15 }, (_, i) => ({
    id: i + 1, title: 'Festival ' + (i + 1), location: 'Lima', date: '2027-01-12', image: '/afiche-' + i + '.jpg',
  }));
  assert.equal(render([]), '');
  const single = render([{ ...fixtures[0], image: null }]);
  assert.match(single, /<strong>Festival 1<\/strong>/);
  assert.match(single, /href="\/evento-destacado\/1"/);
  assert.doesNotMatch(single, /<button/);
  const html = render(fixtures);
  assert.equal(html.match(/aria-label="Evento \d+:/g)?.length, 15);
  assert.equal(html.match(/<img /g)?.length, 3);
});

test('el carrusel avanza solo, respeta la navegación manual y se pausa al ocultar la pestaña', async (t) => {
  const Slider = await loadSlider(t);
  const { window } = new JSDOM('<div id="root"></div>', { pretendToBeVisual: true });
  const { document } = window;
  Object.assign(globalThis, { window, document, IS_REACT_ACT_ENVIRONMENT: true });
  const { createRoot } = await import('react-dom/client');
  const root = createRoot(document.getElementById('root'));
  t.after(async () => {
    await act(async () => root.unmount());
    window.close();
    delete globalThis.window;
    delete globalThis.document;
    delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  });
  const slides = [1, 2, 3].map((id) => ({ id, title: 'Evento ' + id, image: '/' + id + '.jpg' }));
  const render = (events) => act(async () => root.render(createElement(StrictMode, null,
    createElement(MemoryRouter, null, createElement(Slider, { events })))));
  const current = () => document.querySelector('.event-slider__link').getAttribute('href');
  const click = (label) => act(async () => document.querySelector('[aria-label="' + label + '"]').click());
  const visibility = (hidden) => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
    document.dispatchEvent(new window.Event('visibilitychange'));
  };
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const advance = (ms) => act(async () => { t.mock.timers.tick(ms); });
  await render(slides);
  await advance(4000);
  await render(slides.map((item) => ({ ...item })));
  await advance(1000);
  assert.equal(current(), '/evento-destacado/2');
  await advance(4000);
  await click('Siguiente evento');
  await advance(1000);
  assert.equal(current(), '/evento-destacado/3');
  await advance(4000);
  assert.equal(current(), '/evento-destacado/1');

  await click('Pausar carrusel');
  await click('Evento 3: Evento 3');
  await advance(10000);
  assert.equal(current(), '/evento-destacado/3');
  await click('Reanudar carrusel');
  visibility(true);
  await advance(10000);
  visibility(false);
  await advance(4999);
  assert.equal(current(), '/evento-destacado/3');
  await advance(1);
  assert.equal(current(), '/evento-destacado/1');
  await render(slides.slice(0, 1));
  await advance(10000);
  assert.equal(current(), '/evento-destacado/1');
  assert.equal(document.querySelector('.event-slider__playback'), null);
});
