(function(){
  var K = window.KIT, C = window.KIT_CONFIG;
  var kinds = { disposable: {label:'Disposables a week', qty:2, price:15}, pod: {label:'Pods a week', qty:4, price:5}, bottle: {label:'Bottles a week', qty:2, price:12} };
  var kind = 'disposable', used = false;
  var q = document.getElementById('qty'), p = document.getElementById('price');
  function num(el){ var v = parseFloat(String(el.value).replace(/[^0-9.]/g,'')); return isFinite(v) && v >= 0 ? Math.min(v, 999) : 0; }
  function money(n){ return '$' + Math.round(n).toLocaleString('en-US'); }
  var lastYearly = 0;
  function calc(){
    var weekly = num(q) * num(p), yearly = weekly * 52; lastYearly = yearly;
    document.getElementById('weekly').textContent = money(weekly);
    document.getElementById('monthly').textContent = money(yearly / 12);
    document.getElementById('yearly').textContent = money(yearly);
    document.getElementById('five').textContent = money(yearly * 5);
    var ul = document.getElementById('instead'); ul.innerHTML = '';
    var items = [];
    if (yearly >= 40) items.push(Math.floor(yearly / 40) + ' dinners out at $40');
    if (yearly >= 60) items.push(Math.floor(yearly / 60) + ' months of a $60 phone bill');
    if (yearly >= 300) items.push(Math.floor(yearly / 300) + ' weekend trips at $300');
    if (!items.length) items.push('Every dollar still counts.');
    items.forEach(function(t){ var li = document.createElement('li'); li.textContent = t; ul.appendChild(li); });
  }
  function touched(what){ if (!used) { used = true; K.track('calculator_used', { product_type: kind, first_action: what }); } }
  document.getElementById('kind').addEventListener('click', function(e){
    var b = e.target.closest('[data-kind]'); if (!b) return;
    this.querySelectorAll('button').forEach(function(x){ x.setAttribute('aria-pressed', x === b); });
    kind = b.dataset.kind; var k = kinds[kind];
    document.getElementById('unitLabel').textContent = k.label; q.value = k.qty; p.value = k.price;
    K.track('tracker_intent_selected', { intent: 'vape', product_type: kind }); touched('kind'); calc();
  });
  document.querySelectorAll('[data-step]').forEach(function(b){ b.addEventListener('click', function(){ var el = document.getElementById(b.dataset.step); var step = b.dataset.step === 'price' ? 1 : (kind === 'bottle' ? 1 : 1); el.value = Math.max(0, num(el) + step * (+b.dataset.d)); touched('stepper'); calc(); }); });
  [q, p].forEach(function(el){ el.addEventListener('input', function(){ touched('typed'); calc(); }); });

  // share card: big number, small link (the lever named in the playbook)
  function card(){
    var c = document.createElement('canvas'); c.width = 1080; c.height = 1920; var x = c.getContext('2d');
    var g = x.createLinearGradient(0, 0, 0, 1920); g.addColorStop(0, '#0F2E2A'); g.addColorStop(1, '#1F5A50'); x.fillStyle = g; x.fillRect(0, 0, 1080, 1920);
    x.fillStyle = '#5EE0B8'; x.textAlign = 'center';
    x.font = '800 54px -apple-system, Inter, system-ui, sans-serif'; x.fillText('Vaping costs me', 540, 640);
    x.fillStyle = '#F2FBF8'; x.font = '900 230px -apple-system, Inter, system-ui, sans-serif'; x.fillText(money(lastYearly), 540, 900);
    x.font = '800 64px -apple-system, Inter, system-ui, sans-serif'; x.fillText('a year', 540, 1000);
    x.fillStyle = '#A9C9C1'; x.font = '600 46px -apple-system, Inter, system-ui, sans-serif'; x.fillText(money(lastYearly * 5) + ' in 5 years', 540, 1110);
    x.fillStyle = '#5EE0B8'; x.font = '700 40px -apple-system, Inter, system-ui, sans-serif';
    x.fillText('Do your math: ' + (C.SITE_URL || '').replace(/^https?:\/\//, '').replace(/\/$/, ''), 540, 1640);
    return new Promise(function(res){ c.toBlob(res, 'image/png'); });
  }
  window.__qvCard = card;
  document.getElementById('shareCard').addEventListener('click', function(){
    touched('share'); K.track('calc_card_share', { product_type: kind });
    card().then(function(b){
      var f = new File([b], 'my-vape-math.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) { K.share({ kind: 'calc_card', channel: 'share_sheet', text: 'Do your vape math:', files: [f] }); }
      else { var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'my-vape-math.png'; document.body.appendChild(a); a.click(); setTimeout(function(){ a.remove(); }, 800); K.track('share_tap', { channel: 'download', kind: 'calc_card' }); K.toast('Card saved. Post it anywhere.'); }
    });
  });
  function buddy(src){ K.share({ kind: 'quit_buddy', channel: src, text: 'Want to quit vaping with me? This shows what it costs us:' }).then(function(r){ if (r === 'copied') K.toast('Link copied. Send it to your friend.'); }); }
  document.getElementById('buddy').addEventListener('click', function(){ buddy('calculator'); });
  document.getElementById('buddy2').addEventListener('click', function(){ buddy('confirmation'); });
  // 18+ required before submit
  var form = document.querySelector('form[data-waitlist]');
  form.addEventListener('submit', function(e){ if (!document.getElementById('adult').checked) { e.stopImmediatePropagation(); e.preventDefault(); var m = form.querySelector('.form-msg'); m.textContent = 'Please confirm you are 18 or older.'; m.className = 'form-msg err'; K.track('waitlist_error', { reason: 'age' }); } }, true);
  window.KIT_EXTRA = function(){ return { adult_confirmed: true }; };
  document.querySelectorAll('[data-price]').forEach(function(b){ b.addEventListener('click', function(){ document.querySelectorAll('[data-price]').forEach(function(x){ x.classList.remove('sel'); }); b.classList.add('sel'); document.getElementById('founding').style.display = 'block'; }); });
  calc();
})();
