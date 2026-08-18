/**
 * Universe Explorer — entry point
 * Begins in the existing Solar System; zoom out to explore the cosmos.
 */

import { App } from './core/App.js';

const app = new App();

app.init().catch((err) => {
  console.error('Failed to initialize Universe Explorer:', err);
  const text = document.getElementById('progress-text');
  if (text) {
    text.textContent = 'Error loading — see console';
    text.style.color = '#ef476f';
  }
});

// HMR safety
if (import.meta.hot) {
  import.meta.hot.dispose(() => app.dispose());
}

export default app;
