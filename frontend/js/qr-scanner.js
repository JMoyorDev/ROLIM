(function () {
  'use strict';

  function extractQrId(decodedText) {
    const value = decodedText.trim();
    if (!value) return '';

    try {
      const payload = JSON.parse(value);
      if (payload && typeof payload === 'object') {
        return String(payload.qr_id || payload.id || '').trim();
      }
    } catch (error) {
      // QR labels may contain the raw ID rather than JSON.
    }

    try {
      const parsedUrl = new URL(value);
      return parsedUrl.searchParams.get('qr_id') || value;
    } catch (error) {
      return value;
    }
  }

  function init(options) {
    options = options || {};
    const container = document.getElementById(options.containerId || 'qr-scanner');
    if (!container) {
      throw new Error('QR scanner container not found.');
    }
    if (typeof window.Html5Qrcode !== 'function') {
      throw new Error('html5-qrcode is unavailable. Load its CDN script before this module.');
    }

    const endpoint = options.endpoint || '../backend/api/return.php';
    const sessionEndpoint = options.sessionEndpoint ||
      new URL('session.php', new URL(endpoint, window.location.href)).toString();
    container.innerHTML =
      '<div class="rolim-scanner-controls grid gap-3">' +
        '<button type="button" class="rolim-scanner-toggle w-fit rounded-md bg-forest px-4 py-2 text-sm font-bold text-white">Start camera</button>' +
        '<p class="rolim-scanner-status text-sm text-slate-600" role="status" aria-live="polite">Ready to scan a return label.</p>' +
        '<div class="rolim-scanner-reader overflow-hidden rounded-md"></div>' +
      '</div>';

    const toggleButton = container.querySelector('.rolim-scanner-toggle');
    const status = container.querySelector('.rolim-scanner-status');
    const readerId = 'rolim-qr-reader-' + Math.random().toString(36).slice(2);
    const reader = container.querySelector('.rolim-scanner-reader');
    reader.id = readerId;

    const scanner = new window.Html5Qrcode(readerId);
    let running = false;
    let processing = false;

    function stopCamera() {
      if (!running) return Promise.resolve();
      return scanner.stop().then(function () {
        running = false;
        toggleButton.textContent = 'Start camera';
      });
    }

    function returnItem(qrId) {
      processing = true;
      toggleButton.disabled = true;
      status.textContent = 'Recording return for ' + qrId + '…';

      return stopCamera()
        .then(function () {
          return fetch(sessionEndpoint, {
            credentials: 'same-origin',
            headers: { Accept: 'application/json' }
          });
        })
        .then(function (response) {
          return response.json().then(function (session) {
            if (!response.ok) {
              throw new Error(session.error || 'Could not verify the current session.');
            }
            if (!session.authenticated || !session.user || session.user.role !== 'admin') {
              throw new Error('Sign in with an administrator account to record returns.');
            }
            if (typeof session.csrf_token !== 'string') {
              throw new Error('The session did not provide a CSRF token.');
            }
            return session.csrf_token;
          });
        })
        .then(function (csrfToken) {
          return fetch(endpoint, {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
              'X-CSRF-Token': csrfToken
            },
            body: new URLSearchParams({ qr_id: qrId }).toString()
          });
        })
        .then(function (response) {
          return response.text().then(function (text) {
            let result;
            try {
              result = JSON.parse(text);
            } catch (error) {
              throw new Error('Return API did not return valid JSON.');
            }
            if (!response.ok || result.success === false) {
              throw new Error(result.message || result.error || 'Return request failed (HTTP ' + response.status + ').');
            }
            status.textContent = result.message || 'Return recorded for ' + qrId + '.';
            if (typeof options.onReturned === 'function') {
              try {
                options.onReturned(result, qrId);
              } catch (error) {
                console.error('Return was recorded, but the inventory refresh callback failed.', error);
                status.textContent += ' Inventory refresh failed: ' + error.message;
              }
            }
          });
        })
        .catch(function (error) {
          status.textContent = 'Could not record return: ' + error.message;
        })
        .then(function () {
          processing = false;
          toggleButton.disabled = false;
        });
    }

    function onScanSuccess(decodedText) {
      if (processing) return;
      const qrId = extractQrId(decodedText);
      if (!qrId) {
        status.textContent = 'The scanned QR code does not contain an equipment ID.';
        return;
      }
      returnItem(qrId);
    }

    toggleButton.addEventListener('click', function () {
      if (running) {
        stopCamera()
          .then(function () { status.textContent = 'Camera stopped.'; })
          .catch(function (error) { status.textContent = 'Could not stop camera: ' + error.message; });
        return;
      }

      if (typeof window.isSecureContext === 'boolean' && !window.isSecureContext) {
        status.textContent = 'Camera access requires HTTPS or localhost.';
        return;
      }

      toggleButton.disabled = true;
      status.textContent = 'Starting camera…';
      scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 250, height: 250 } },
        onScanSuccess,
        function () {}
      ).then(function () {
        running = true;
        toggleButton.textContent = 'Stop camera';
        status.textContent = 'Point the camera at an equipment QR label.';
        toggleButton.disabled = false;
      }).catch(function (error) {
        status.textContent = 'Could not start camera: ' + error.message;
        toggleButton.disabled = false;
      });
    });

    return {
      start: function () { toggleButton.click(); },
      stop: stopCamera,
      destroy: function () {
        return stopCamera().then(function () {
          scanner.clear();
          container.replaceChildren();
        });
      }
    };
  }

  window.ROLIMQRScanner = { init: init };
})();
