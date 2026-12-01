'use strict';

(() => {
  const button = document.getElementById('installApp');
  const help = document.getElementById('installHelp');
  const standalone = matchMedia('(display-mode: standalone)');
  let promptEvent;

  function updateButton() {
    button.hidden = standalone.matches || window.navigator.standalone === true;
    button.setAttribute('aria-haspopup', promptEvent ? 'false' : 'dialog');
  }

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    promptEvent = event;
    updateButton();
  });

  window.addEventListener('appinstalled', () => {
    promptEvent = undefined;
    button.hidden = true;
    if (help.open) help.close();
  });

  standalone.addEventListener('change', updateButton);
  updateButton();

  button.addEventListener('click', async () => {
    const currentPrompt = promptEvent;
    if (currentPrompt) {
      promptEvent = undefined;
      updateButton();
      try {
        await currentPrompt.prompt();
        return;
      } catch {
        // Some browser contexts require installation from the browser menu.
      }
    }

    const apple = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const android = /Android/i.test(navigator.userAgent);
    document.getElementById('installApple').hidden = !apple;
    document.getElementById('installAndroid').hidden = !android || apple;
    document.getElementById('installDesktop').hidden = apple || android;
    help.showModal();
  });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(error => {
      console.warn('أزهى: تعذّر تشغيل خدمة التطبيق.', error);
    });
  }
})();
