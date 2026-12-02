import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import PhotoSlideshow, { slides } from '../src/components/PhotoSlideshow';

test('slideshow has historical and modern images, local files and descriptive labels', () => {
  assert.ok(slides.some(slide => slide.category === 'Historical photographs'));
  assert.ok(slides.some(slide => slide.category === 'Modern portraits'));
  assert.ok(slides.some(slide => slide.category === 'Contemporary life'));
  for (const slide of slides) {
    assert.ok(existsSync(`public/images/${slide.src}`), `Missing ${slide.src}`);
    assert.ok(slide.alt.length > 10);
  }
});

test('slideshow provides labelled controls and identifies illustrative photos', () => {
  const html = renderToStaticMarkup(createElement(PhotoSlideshow));
  assert.match(html, /aria-roledescription="carousel"/);
  assert.match(html, /Previous photograph/);
  assert.match(html, /Next photograph/);
  assert.match(html, /Play slideshow/);
  assert.match(html, /Illustrative photograph/);
});
