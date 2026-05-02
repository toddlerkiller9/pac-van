// calculator.js - Premium Calculator Logic
document.addEventListener('DOMContentLoaded', () => {
  const display = document.getElementById('display');
  const buttons = document.querySelectorAll('.btn');
  const clearBtn = document.getElementById('clear');
  const equalsBtn = document.getElementById('equals');
  const themeSwitch = document.getElementById('themeSwitch');
  const root = document.documentElement;

  // Append value to display
  const appendValue = (val) => {
    if (display.value === '0' && !isNaN(val)) {
      display.value = val;
    } else {
      display.value += val;
    }
  };

  // Evaluate expression safely
  const evaluate = () => {
    try {
      // Replace unicode operators with JS equivalents
      const expr = display.value.replace(/÷/g, '/').replace(/×/g, '*');
      // eslint-disable-next-line no-eval
      const result = Function(`'use strict'; return (${expr})`)();
      display.value = Number.isFinite(result) ? String(result) : 'Error';
    } catch (e) {
      display.value = 'Error';
    }
  };

  // Clear display
  const clearDisplay = () => (display.value = '');

  // Attach button listeners
  buttons.forEach(btn => {
    const val = btn.dataset.value;
    if (!val) return; // skip non-data buttons (clear, equal)
    btn.addEventListener('click', () => appendValue(val));
  });

  clearBtn.addEventListener('click', clearDisplay);
  equalsBtn.addEventListener('click', evaluate);

  // Theme toggle handling
  const setTheme = (dark) => {
    document.body.classList.toggle('dark', dark);
    themeSwitch.checked = dark;
  };

  themeSwitch.addEventListener('change', (e) => setTheme(e.target.checked));

  // Initialize – prefer system dark mode if available
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  setTheme(prefersDark);
});
