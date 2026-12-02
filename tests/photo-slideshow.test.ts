import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import PhotoSlideshow, { slides } from '../src/components/PhotoSlideshow';

test('slideshow contains unique historical and modern images available locally', () => {
  assert.ok(slides.some(slide => slide.category === 'Historical photographs'));
  assert.ok(slides.some(slide => slide.category === 'Modern portraits'));
  assert.ok(slides.some(slide => slide.category === 'Contemporary life'));
  assert.equal(new Set(slides.map(slide => slide.src)).size, slides.length);
  for (const slide of slides) {
    assert.ok(existsSync(`public/images/${slide.src}`), `Missing ${slide.src}`);
    assert.ok(slide.alt.length > 10);
  }
});

test('slideshow images are not referenced elsewhere in the application', () => {
  function files(directory: string): string[] {
    return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
      const path = join(directory, entry.name);
      return entry.isDirectory() ? files(path) : /\.(tsx?|css|html)$/.test(path) ? [path] : [];
    });
  }
  for (const path of files('src').filter(file => !file.endsWith('PhotoSlideshow.tsx'))) {
    const content = readFileSync(path, 'utf8');
    for (const slide of slides) assert.ok(!content.includes(slide.src), `${slide.src} also referenced in ${path}`);
  }
});

test('slideshow has no visible caption and retains a keyboard-accessible pause', () => {
  const html = renderToStaticMarkup(createElement(PhotoSlideshow));
  assert.match(html, /aria-roledescription="carousel"/);
  assert.match(html, /Resume slideshow/);
  assert.doesNotMatch(html, /<figcaption|Previous photograph|Next photograph/);
  assert.match(readFileSync('src/components/PhotoSlideshow.tsx', 'utf8'), /}, 5000\);/);
});
