import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { test } from 'node:test';

test('the home page replaces the directory and keeps a route to project discovery', () => {
  const home = readFileSync('src/pages/HomePage.tsx', 'utf8');
  const projects = readFileSync('src/pages/ProjectsPage.tsx', 'utf8');
  const app = readFileSync('src/App.tsx', 'utf8');
  assert.match(home, /Your voice matters/);
  assert.doesNotMatch(home, /PROJECT DIRECTORY|No projects are currently listed|hi_public_survey_catalog/);
  assert.match(home, /to="\/projects"/);
  assert.match(projects, /hi_public_survey_catalog/);
  assert.match(app, /path="\/projects"/);
});
