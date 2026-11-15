(function () {
  'use strict';

  const DEFAULT_CATEGORIES = [
    { name: 'Sensors', prefix: 'SN' },
    { name: 'Microcontrollers', prefix: 'MC' },
    { name: 'Actuators', prefix: 'AC' },
    { name: 'Power', prefix: 'PW' },
    { name: 'Other', prefix: 'OT' }
  ];

  function normalizeItem(item) {
    return {
      id: String(item.qr_id || item.id || ''),
      name: String(item.name || item.equipment_name || ''),
      category: String(item.category || item.category_name || '')
    };
  }

  function normalizeCategory(category) {
    return {
      name: String(category.name || ''),
      prefix: String(category.prefix || '')
    };
  }

  function init(options) {
    options = options || {};
    const triggerSelector = options.triggerSelector || '[data-open-qr-generator]';
    const triggers = document.querySelectorAll(triggerSelector);

    if (!triggers.length) {
      throw new Error('QR generator trigger not found: ' + triggerSelector);
    }

    const items = (options.items || []).map(normalizeItem);
    let categories = (options.categories || DEFAULT_CATEGORIES).map(normalizeCategory);
    const modal = document.createElement('div');
    modal.className = 'rolim-qr-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'rolim-qr-title');
    modal.hidden = true;
    modal.innerHTML =
      '<div class="rolim-qr-dialog">' +
        '<button type="button" class="rolim-qr-close" aria-label="Close">&times;</button>' +
        '<h2 id="rolim-qr-title">Generate equipment QR label</h2>' +
        '<label class="rolim-qr-field">Choose an inventory item' +
          '<select class="rolim-qr-item"><option value="">Enter equipment manually</option></select>' +
        '</label>' +
        '<label class="rolim-qr-field">Equipment name' +
          '<input class="rolim-qr-name" type="text" autocomplete="off" required>' +
        '</label>' +
        '<label class="rolim-qr-field">Category' +
          '<select class="rolim-qr-category"></select>' +
        '</label>' +
        '<label class="rolim-qr-field">Equipment ID' +
          '<input class="rolim-qr-id" type="text" autocomplete="off" placeholder="For example, SN0001" required>' +
        '</label>' +
        '<div class="rolim-qr-actions">' +
          '<button type="button" class="rolim-qr-generate">Create label</button>' +
          '<button type="button" class="rolim-qr-download" data-format="png" disabled>Download PNG</button>' +
          '<button type="button" class="rolim-qr-download" data-format="jpg" disabled>Download JPG</button>' +
        '</div>' +
        '<p class="rolim-qr-status" role="status" aria-live="polite"></p>' +
        '<div class="rolim-qr-preview" aria-live="polite"></div>' +
        '<div class="rolim-qr-render" aria-hidden="true"></div>' +
      '</div>';

    const style = document.createElement('style');
    style.textContent =
      '.rolim-qr-modal{position:fixed;inset:0;z-index:10000;display:grid;place-items:center;padding:16px;background:#0009;font:14px/1.45 Arial,sans-serif}' +
      '.rolim-qr-modal[hidden]{display:none}' +
      '.rolim-qr-dialog{position:relative;box-sizing:border-box;width:min(100%,480px);max-height:90vh;overflow:auto;padding:24px;border-radius:10px;background:#fff;color:#172033;box-shadow:0 12px 40px #0004}' +
      '.rolim-qr-dialog h2{margin:0 32px 18px 0;font-size:21px}' +
      '.rolim-qr-close{position:absolute;top:12px;right:14px;border:0;background:none;font-size:28px;cursor:pointer}' +
      '.rolim-qr-field{display:grid;gap:6px;margin:12px 0;font-weight:600}' +
      '.rolim-qr-field input,.rolim-qr-field select{box-sizing:border-box;width:100%;padding:10px;border:1px solid #cbd5e1;border-radius:5px;font:inherit;font-weight:400}' +
      '.rolim-qr-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:18px}' +
      '.rolim-qr-actions button{padding:9px 12px;border:0;border-radius:5px;background:#0876b9;color:#fff;font:inherit;cursor:pointer}' +
      '.rolim-qr-actions button:disabled{background:#94a3b8;cursor:not-allowed}' +
      '.rolim-qr-status{min-height:1.4em;color:#334155}' +
      '.rolim-qr-preview canvas{display:block;width:min(100%,320px);height:auto;margin:12px auto;border:1px solid #e2e8f0}' +
      '.rolim-qr-render{position:absolute;left:-10000px;top:0}';

    document.head.appendChild(style);
    document.body.appendChild(modal);

    const itemSelect = modal.querySelector('.rolim-qr-item');
    const nameInput = modal.querySelector('.rolim-qr-name');
    const categorySelect = modal.querySelector('.rolim-qr-category');
    const idInput = modal.querySelector('.rolim-qr-id');
    const preview = modal.querySelector('.rolim-qr-preview');
    const renderTarget = modal.querySelector('.rolim-qr-render');
    const status = modal.querySelector('.rolim-qr-status');
    const downloadButtons = modal.querySelectorAll('.rolim-qr-download');
    let labelCanvas = null;

    function updateCategories(newCategories) {
      const selectedCategory = categorySelect.value;
      const normalizedCategories = (newCategories || []).map(normalizeCategory);
      categories.splice(0, categories.length);
      normalizedCategories.forEach(function (category) {
        categories.push(category);
      });
      categorySelect.replaceChildren();
      categories.forEach(function (category) {
        categorySelect.add(new Option(category.name, category.name));
      });
      categorySelect.value = categories.some(function (category) {
        return category.name === selectedCategory;
      }) ? selectedCategory : (categories[0] ? categories[0].name : '');
      const category = categories.find(function (item) { return item.name === categorySelect.value; });
      idInput.placeholder = category
        ? 'For example, ' + category.prefix + '0001'
        : 'Enter an equipment ID';
    }

    updateCategories(categories);
    categorySelect.addEventListener('change', function () {
      const category = categories.find(function (item) { return item.name === categorySelect.value; });
      idInput.placeholder = category
        ? 'For example, ' + category.prefix + '0001'
        : 'Enter an equipment ID';
    });

    items.forEach(function (item, index) {
      const option = document.createElement('option');
      option.value = String(index);
      option.textContent = item.name + ' (' + item.id + ')';
      itemSelect.appendChild(option);
    });

    function close() {
      modal.hidden = true;
    }

    function open(itemId) {
      modal.hidden = false;
      const selectedIndex = itemId
        ? items.findIndex(function (item) { return item.id === String(itemId); })
        : -1;
      itemSelect.value = selectedIndex < 0 ? '' : String(selectedIndex);
      itemSelect.dispatchEvent(new Event('change'));
      modal.querySelector('.rolim-qr-close').focus();
    }

    itemSelect.addEventListener('change', function () {
      const item = items[Number(itemSelect.value)];
      const hasItem = itemSelect.value !== '' && item;
      nameInput.value = hasItem ? item.name : '';
      idInput.value = hasItem ? item.id : '';
      if (hasItem && categories.some(function (category) { return category.name === item.category; })) {
        categorySelect.value = item.category;
      }
      labelCanvas = null;
      preview.replaceChildren();
      downloadButtons.forEach(function (button) { button.disabled = true; });
      status.textContent = '';
    });

    modal.querySelector('.rolim-qr-close').addEventListener('click', close);
    modal.addEventListener('click', function (event) {
      if (event.target === modal) close();
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !modal.hidden) close();
    });
    triggers.forEach(function (trigger) {
      trigger.addEventListener('click', function () {
        open(trigger.dataset.qrId || '');
      });
    });

    modal.querySelector('.rolim-qr-generate').addEventListener('click', function () {
      const name = nameInput.value.trim();
      const id = idInput.value.trim();
      if (!name || !id) {
        status.textContent = 'Enter both an equipment name and an ID.';
        return;
      }
      if (typeof window.QRCode !== 'function') {
        status.textContent = 'QR library is unavailable. Load qrcode.min.js before this module.';
        return;
      }

      renderTarget.replaceChildren();
      preview.replaceChildren();
      status.textContent = '';
      try {
        new window.QRCode(renderTarget, {
          text: id,
          width: 256,
          height: 256,
          correctLevel: window.QRCode.CorrectLevel.M
        });
        const qrCanvas = renderTarget.querySelector('canvas');
        if (!qrCanvas) {
          throw new Error('The QR library did not produce a canvas.');
        }

        labelCanvas = document.createElement('canvas');
        labelCanvas.width = 320;
        labelCanvas.height = 330;
        const context = labelCanvas.getContext('2d');
        if (!context) throw new Error('Canvas is unavailable in this browser.');

        context.fillStyle = '#fff';
        context.fillRect(0, 0, labelCanvas.width, labelCanvas.height);
        context.drawImage(qrCanvas, 32, 12, 256, 256);
        context.fillStyle = '#111827';
        context.textAlign = 'center';
        context.font = 'bold 18px Arial, sans-serif';
        context.fillText(name, 160, 295, 296);
        context.font = '16px Arial, sans-serif';
        context.fillText(id, 160, 319, 296);
        preview.appendChild(labelCanvas);
        downloadButtons.forEach(function (button) { button.disabled = false; });
      } catch (error) {
        labelCanvas = null;
        status.textContent = 'Could not create the QR label: ' + error.message;
      }
    });

    downloadButtons.forEach(function (button) {
      button.addEventListener('click', function () {
        if (!labelCanvas) return;
        const format = button.dataset.format;
        const mimeType = format === 'jpg' ? 'image/jpeg' : 'image/png';
        const extension = format === 'jpg' ? 'jpg' : 'png';
        const link = document.createElement('a');
        const safeId = idInput.value.trim().replace(/[^a-z0-9_-]/gi, '_');
        link.download = (safeId || 'equipment-qr') + '.' + extension;
        link.href = labelCanvas.toDataURL(mimeType, format === 'jpg' ? 0.95 : undefined);
        link.click();
      });
    });

    return {
      open: open,
      close: close,
      setItems: function (newItems) {
        items.splice(0, items.length);
        (newItems || []).forEach(function (item) { items.push(normalizeItem(item)); });
        itemSelect.replaceChildren(new Option('Enter equipment manually', ''));
        items.forEach(function (item, index) {
          itemSelect.add(new Option(item.name + ' (' + item.id + ')', String(index)));
        });
      },
      setCategories: updateCategories
    };
  }

  window.ROLIMQRGenerator = { init: init };
})();
