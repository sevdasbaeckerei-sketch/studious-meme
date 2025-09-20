// --- Basic state ---
const state = {
  items: [
    { name: 'Pide', price: 2.50, qty: 0 },
    { name: 'Simit', price: 1.50, qty: 0 },
    { name: 'Börek', price: 3.00, qty: 0 },
    { name: 'Acma', price: 1.80, qty: 0 },
  ],
  business: {
    name: 'Sevdas Bäckerei',
    phone: '+49XXXXXXXXXXX', // set your WhatsApp number (international format without spaces)
    currency: '€',
    address: 'Rohrackerstr. 7, 70329 Stuttgart'
  },
  formEndpoint: '' // e.g. https://formspree.io/f/xxxxx or https://formsubmit.co/YOUR@EMAIL
};

function formatPrice(v) { return (Math.round(v*100)/100).toFixed(2); }

function renderItems() {
  const list = document.querySelector('#itemList');
  list.innerHTML = '';
  state.items.forEach((item, idx) => {
    const row = document.createElement('div');
    row.className = 'item-row';
    row.innerHTML = `
      <div style="flex:2">
        <div style="font-weight:600">${item.name}</div>
        <div class="small">Preis: ${formatPrice(item.price)} ${state.business.currency}</div>
      </div>
      <input class="input qty" type="number" min="0" step="1" value="${item.qty}" data-idx="${idx}">
      <input class="input price" type="number" min="0" step="0.01" value="${item.price}" data-idx="${idx}" data-price="1" title="Preis anpassen">
      <button class="secondary remove-btn" data-remove="${idx}" title="Artikel entfernen">×</button>
    `;
    list.appendChild(row);
  });
  updateTotals();
}

function updateTotals() {
  const subtotal = state.items.reduce((s, it) => s + it.price * (it.qty||0), 0);
  document.querySelector('#subtotal').textContent = `${formatPrice(subtotal)} ${state.business.currency}`;
}

document.addEventListener('input', (e) => {
  if (e.target.matches('.qty')) {
    const idx = +e.target.dataset.idx;
    state.items[idx].qty = parseInt(e.target.value || '0', 10);
    updateTotals();
    saveLocal();
  } else if (e.target.matches('.price')) {
    const idx = +e.target.dataset.idx;
    state.items[idx].price = parseFloat(e.target.value || '0');
    updateTotals();
    saveLocal();
  }
});

document.addEventListener('click', (e) => {
  if (e.target.dataset.remove != null) {
    const idx = +e.target.dataset.remove;
    state.items.splice(idx,1);
    renderItems();
    saveLocal();
  }
});

document.querySelector('#addItem').addEventListener('click', () => {
  const name = prompt('Artikelname?');
  if (!name) return;
  const price = parseFloat(prompt('Preis? z.B. 2.50') || '0');
  state.items.push({ name, price: isNaN(price)?0:price, qty: 0 });
  renderItems();
  saveLocal();
});

function buildOrderSummary(extra={}) {
  const lines = [];
  lines.push(`${state.business.name}`);
  lines.push(state.business.address);
  lines.push('--- Bestellung ---');
  state.items.filter(i => (i.qty||0) > 0).forEach(it => {
    lines.push(`${it.name} x ${it.qty} = ${formatPrice(it.qty*it.price)} ${state.business.currency}`);
  });
  lines.push(`Summe: ${document.querySelector('#subtotal').textContent}`);
  lines.push('--- Kunde ---');
  lines.push(`Name: ${extra.name||''}`);
  lines.push(`Telefon: ${extra.phone||''}`);
  lines.push(`Adresse: ${extra.addr||''}`);
  lines.push(`Hinweise: ${extra.notes||''}`);
  return lines.join('\n');
}

function toast(msg) {
  const t = document.querySelector('.toast');
  t.textContent = msg;
  t.style.display = 'block';
  setTimeout(() => t.style.display = 'none', 2500);
}

document.querySelector('#btnWhatsApp').addEventListener('click', () => {
  const name = document.querySelector('#custName').value.trim();
  const phone = document.querySelector('#custPhone').value.trim();
  const addr = document.querySelector('#custAddr').value.trim();
  const notes = document.querySelector('#custNotes').value.trim();

  const msg = encodeURIComponent(buildOrderSummary({name, phone, addr, notes}));
  const num = state.business.phone.replace(/\D/g,'');
  if (!num) { toast('Bitte Geschäftsnummer in app.js setzen.'); return; }
  const url = `https://wa.me/${num}?text=${msg}`;
  window.open(url, '_blank');
});

document.querySelector('#btnEmail').addEventListener('click', async () => {
  const endpoint = state.formEndpoint;
  if (!endpoint) { toast('Bitte Form-Endpoint in app.js setzen.'); return; }

  const name = document.querySelector('#custName').value.trim();
  const phone = document.querySelector('#custPhone').value.trim();
  const addr = document.querySelector('#custAddr').value.trim();
  const notes = document.querySelector('#custNotes').value.trim();

  const payload = {
    order: buildOrderSummary({name, phone, addr, notes}),
    name, phone, addr, notes,
    created_at: new Date().toISOString()
  };

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (res.ok) {
      toast('Bestellung gesendet!');
      clearOrder();
    } else {
      toast('Senden fehlgeschlagen.');
    }
  } catch (e) {
    toast('Keine Verbindung. Später erneut versuchen.');
  }
});

function clearOrder() {
  state.items.forEach(i => i.qty = 0);
  document.querySelectorAll('.qty').forEach(q => q.value = 0);
  updateTotals();
  document.querySelector('#custName').value = '';
  document.querySelector('#custPhone').value = '';
  document.querySelector('#custAddr').value = '';
  document.querySelector('#custNotes').value = '';
  saveLocal();
}

// Local persistence
function saveLocal() {
  localStorage.setItem('orderState', JSON.stringify(state));
}
function loadLocal() {
  const raw = localStorage.getItem('orderState');
  if (!raw) return;
  try {
    const s = JSON.parse(raw);
    if (s.items) state.items = s.items;
    if (s.business) state.business = Object.assign(state.business, s.business);
    if (s.formEndpoint) state.formEndpoint = s.formEndpoint;
  } catch {}
}

window.addEventListener('load', () => {
  loadLocal();
  renderItems();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js');
  }
});