/* Test kit runtime: analytics, UTM capture, waitlist, share.
   Shared by every TrimVi landing page. No build step. Reads window.KIT_CONFIG from config.js. */
(function () {
  var C = window.KIT_CONFIG || {};
  var APP = C.APP || 'unknown';
  var LS = window.localStorage, SS = window.sessionStorage;
  var log = (window.__kitEvents = window.__kitEvents || []);
  var phReady = false;
  var HEALTH_SAFE = C.NO_PIXEL_PROPS === true; // Quit Vaping: pixels get event names only

  function placeholder(v) { return !v || /REPLACE|^$/.test(String(v)); }
  function rid(n) { var s = '', a = 'abcdefghjkmnpqrstuvwxyz23456789'; var r = new Uint8Array(n || 10); (window.crypto || window.msCrypto).getRandomValues(r); for (var i = 0; i < r.length; i++) s += a[r[i] % a.length]; return s; }
  function qs() { var o = {}; new URLSearchParams(location.search).forEach(function (v, k) { o[k] = v; }); return o; }

  // ---------- UTM capture (first touch kept, last touch per session) ----------
  var Q = qs();
  var UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
  var touch = {};
  UTM_KEYS.forEach(function (k) { if (Q[k]) touch[k] = Q[k].slice(0, 80); });
  ['gclid', 'msclkid', 'rdt_cid', 'epik', 'ScCid', 'fbclid'].forEach(function (k) { if (Q[k]) touch.click_id_type = k; });
  if (Q.ref) touch.ref = Q.ref.slice(0, 24);
  touch.landing_path = location.pathname;
  touch.referrer = document.referrer ? document.referrer.split('?')[0].slice(0, 200) : '';
  var first = null;
  try { first = JSON.parse(LS.getItem('kit_ft_' + APP) || 'null'); } catch (e) {}
  if (!first) { first = touch; try { LS.setItem('kit_ft_' + APP, JSON.stringify(first)); } catch (e) {} }
  if (Object.keys(touch).some(function (k) { return k.indexOf('utm_') === 0; })) { try { SS.setItem('kit_lt_' + APP, JSON.stringify(touch)); } catch (e) {} }
  var last = touch;
  try { last = JSON.parse(SS.getItem('kit_lt_' + APP) || 'null') || touch; } catch (e) {}

  var variant = (Q.v || C.DEFAULT_VARIANT || 'a').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 4);
  var inviteId = null;
  try { inviteId = LS.getItem('kit_inv_' + APP); } catch (e) {}
  if (!inviteId) { inviteId = rid(10); try { LS.setItem('kit_inv_' + APP, inviteId); } catch (e) {} }

  var base = {
    app: APP, page_variant: variant,
    utm_source: last.utm_source || '', utm_medium: last.utm_medium || '', utm_campaign: last.utm_campaign || '', utm_content: last.utm_content || '',
    first_utm_source: first.utm_source || '', first_utm_medium: first.utm_medium || '',
    is_friends: (first.utm_source === 'friends' || last.utm_source === 'friends')
  };

  // ---------- PostHog (placeholder key = console only) ----------
  if (!placeholder(C.POSTHOG_KEY)) {
    !function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="init capture register register_once identify setPersonProperties reset get_distinct_id getFeatureFlag isFeatureEnabled onFeatureFlags opt_out_capturing opt_in_capturing".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
    posthog.init(C.POSTHOG_KEY, {
      api_host: C.POSTHOG_HOST || 'https://us.i.posthog.com',
      person_profiles: 'identified_only',
      capture_pageview: true, autocapture: false, disable_session_recording: true,
      persistence: 'localStorage+cookie'
    });
    posthog.register(base);
    phReady = true;
  }

  function track(event, props) {
    var p = Object.assign({}, base, props || {});
    log.push({ event: event, props: p, t: Date.now() });
    if (phReady) { try { posthog.capture(event, p); } catch (e) {} }
    if (C.DEBUG || placeholder(C.POSTHOG_KEY)) { try { console.log('[kit]', event, p); } catch (e) {} }
  }

  // ---------- Ad pixels: only load when an ID is filled in ----------
  function loadScript(src) { var s = document.createElement('script'); s.async = true; s.src = src; document.head.appendChild(s); }
  var px = { reddit: !placeholder(C.REDDIT_PIXEL_ID), pinterest: !placeholder(C.PINTEREST_TAG_ID), uet: !placeholder(C.MS_UET_ID), snap: !placeholder(C.SNAP_PIXEL_ID) };
  if (px.reddit) { !function(w,d){if(!w.rdt){var p=w.rdt=function(){p.sendEvent?p.sendEvent.apply(p,arguments):p.callQueue.push(arguments)};p.callQueue=[];loadScript('https://www.redditstatic.com/ads/pixel.js')}}(window,document); rdt('init', C.REDDIT_PIXEL_ID); rdt('track', 'PageVisit'); }
  if (px.pinterest) { !function(e){if(!window.pintrk){window.pintrk=function(){window.pintrk.queue.push(Array.prototype.slice.call(arguments))};var n=window.pintrk;n.queue=[],n.version="3.0";loadScript('https://s.pinimg.com/ct/core.js')}}(); pintrk('load', C.PINTEREST_TAG_ID); pintrk('page'); }
  if (px.uet) { window.uetq = window.uetq || []; (function(w,d,t,r,u){var f,n,i;w[u]=w[u]||[],f=function(){var o={ti:C.MS_UET_ID,enableAutoSpaTracking:false};o.q=w[u],w[u]=new UET(o),w[u].push("pageLoad")},n=d.createElement(t),n.src=r,n.async=1,n.onload=n.onreadystatechange=function(){var s=this.readyState;s&&s!=="loaded"&&s!=="complete"||(f(),n.onload=n.onreadystatechange=null)},i=d.getElementsByTagName(t)[0],i.parentNode.insertBefore(n,i)})(window,document,"script","//bat.bing.com/bat.js","uetq"); }
  if (px.snap) { (function(e,t,n){if(e.snaptr)return;var a=e.snaptr=function(){a.handleRequest?a.handleRequest.apply(a,arguments):a.queue.push(arguments)};a.queue=[];loadScript('https://sc-static.net/scevent.min.js')})(window,document); snaptr('init', C.SNAP_PIXEL_ID, {}); snaptr('track', 'PAGE_VIEW'); }
  function pixelLead() {
    try { if (px.reddit) rdt('track', 'Lead'); } catch (e) {}
    try { if (px.pinterest) pintrk('track', 'signup', HEALTH_SAFE ? {} : { lead_type: APP }); } catch (e) {}
    try { if (px.uet) window.uetq.push('event', 'signup', {}); } catch (e) {}
    try { if (px.snap) snaptr('track', 'SIGN_UP'); } catch (e) {}
  }

  // ---------- page view ----------
  track('page_view', { path: location.pathname });
  track('waitlist_view', { path: location.pathname });
  if (Q.ref) track('link_opened', { invite_id: Q.ref, referrer: touch.referrer });

  // ---------- email check (single opt in, format plus common typos) ----------
  var TYPO = { 'gmial.com': 'gmail.com', 'gmal.com': 'gmail.com', 'gmail.co': 'gmail.com', 'gamil.com': 'gmail.com', 'gnail.com': 'gmail.com', 'gmail.con': 'gmail.com', 'hotmial.com': 'hotmail.com', 'hotmail.co': 'hotmail.com', 'yahooo.com': 'yahoo.com', 'yaho.com': 'yahoo.com', 'icloud.co': 'icloud.com', 'iclod.com': 'icloud.com', 'outlok.com': 'outlook.com' };
  function checkEmail(raw) {
    var e = String(raw || '').trim().toLowerCase();
    if (e.length > 254) return { ok: false, msg: 'That email looks too long.' };
    if (!/^[a-z0-9._%+'-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(e) || e.indexOf('..') > -1) return { ok: false, msg: 'Please check your email. It should look like name@example.com.' };
    var dom = e.split('@')[1];
    if (TYPO[dom]) return { ok: false, msg: 'Did you mean ' + e.split('@')[0] + '@' + TYPO[dom] + '?', fix: e.split('@')[0] + '@' + TYPO[dom] };
    return { ok: true, email: e, domain: dom };
  }

  // ---------- waitlist submit: Supabase RPC, else direct insert, else local demo ----------
  function supa(path, body, minimal) {
    return fetch(C.SUPABASE_URL.replace(/\/$/, '') + path, {
      method: 'POST',
      headers: { 'apikey': C.SUPABASE_ANON_KEY, 'Authorization': 'Bearer ' + C.SUPABASE_ANON_KEY, 'Content-Type': 'application/json', 'Prefer': minimal ? 'return=minimal' : 'return=representation' },
      body: JSON.stringify(body)
    });
  }
  function saveSignup(email, extra) {
    var row = {
      p_app: APP, p_email: email, p_invite_id: inviteId, p_ref_by: first.ref || last.ref || null,
      p_variant: variant, p_utm_source: first.utm_source || null, p_utm_medium: first.utm_medium || null,
      p_utm_campaign: first.utm_campaign || null, p_utm_content: first.utm_content || null,
      p_last_utm_source: last.utm_source || null, p_extra: extra || {}
    };
    if (placeholder(C.SUPABASE_URL) || placeholder(C.SUPABASE_ANON_KEY)) {
      try { var L = JSON.parse(LS.getItem('kit_demo_list') || '[]'); L.push(row); LS.setItem('kit_demo_list', JSON.stringify(L)); } catch (e) {}
      return Promise.resolve({ ok: true, demo: true, position: null });
    }
    return supa('/rest/v1/rpc/waitlist_join', row).then(function (r) {
      if (r.ok) return r.json().then(function (pos) { return { ok: true, position: pos }; }, function () { return { ok: true, position: null }; });
      // fallback to direct insert (RLS insert only) if the RPC is missing
      var direct = {}; Object.keys(row).forEach(function (k) { direct[k.slice(2)] = row[k]; });
      return supa('/rest/v1/waitlist', direct, true).then(function (r2) {
        if (r2.ok || r2.status === 409) return { ok: true, position: null, dup: r2.status === 409 };
        return { ok: false };
      });
    }).catch(function () { return { ok: false }; });
  }

  function signup(email, extra) {
    var c = checkEmail(email);
    if (!c.ok) { track('waitlist_error', { reason: c.fix ? 'typo' : 'format' }); return Promise.resolve(c); }
    return saveSignup(c.email, extra).then(function (res) {
      if (!res.ok) { track('waitlist_error', { reason: 'network' }); return { ok: false, msg: 'Something went wrong. Please try again in a minute.' }; }
      var props = { email_domain: c.domain, invite_id: inviteId, ref_by: first.ref || last.ref || '', demo: !!res.demo };
      if (phReady) { try { posthog.identify(c.email, { app: APP, email_domain: c.domain }); } catch (e) {} }
      track('signup', props);
      track('waitlist_submit', props);
      pixelLead();
      return { ok: true, email: c.email, position: res.position, demo: !!res.demo };
    });
  }

  // ---------- share ----------
  function inviteUrl(extra) {
    var u = new URL(C.SITE_URL || location.origin + location.pathname);
    u.searchParams.set('ref', inviteId); u.searchParams.set('utm_source', 'share'); u.searchParams.set('utm_medium', 'referral'); u.searchParams.set('utm_campaign', APP + '_gate1');
    if (extra) Object.keys(extra).forEach(function (k) { u.searchParams.set(k, extra[k]); });
    return u.toString();
  }
  function share(opts) {
    opts = opts || {};
    var url = opts.url || inviteUrl();
    track('share_tap', { channel: opts.channel || 'share_sheet', invite_id: inviteId, kind: opts.kind || 'invite' });
    var data = { title: opts.title || document.title, text: opts.text || '', url: url };
    if (opts.files && navigator.canShare && navigator.canShare({ files: opts.files })) data.files = opts.files;
    if (navigator.share) {
      return navigator.share(data).then(function () { track('share_sent', { channel: 'share_sheet', invite_id: inviteId, kind: opts.kind || 'invite' }); return 'shared'; })
        .catch(function () { return 'cancelled'; });
    }
    return copy((opts.text ? opts.text + ' ' : '') + url).then(function (ok) { if (ok) track('share_sent', { channel: 'copy', invite_id: inviteId, kind: opts.kind || 'invite' }); return ok ? 'copied' : 'failed'; });
  }
  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return fallbackCopy(text); });
    return Promise.resolve(fallbackCopy(text));
  }
  function fallbackCopy(text) { var t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) {} t.remove(); return ok; }

  // ---------- generic wiring by data attributes ----------
  function toast(msg) { var el = document.getElementById('kit-toast'); if (!el) { el = document.createElement('div'); el.id = 'kit-toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); } el.textContent = msg; el.className = 'show'; clearTimeout(el._t); el._t = setTimeout(function () { el.className = ''; }, 2600); }
  document.addEventListener('click', function (ev) {
    var a = ev.target.closest('[data-cta]');
    if (a) track('cta_tap', { cta: a.getAttribute('data-cta') });
    var p = ev.target.closest('[data-price]');
    if (p) { track('price_click', { plan: p.getAttribute('data-price') }); }
    var tf = ev.target.closest('[data-testflight]');
    if (tf) track('testflight_click', {});
    var s = ev.target.closest('[data-share]');
    if (s) { ev.preventDefault(); share({ text: s.getAttribute('data-share-text') || C.SHARE_TEXT, kind: s.getAttribute('data-share') }).then(function (r) { if (r === 'copied') toast('Link copied. Paste it to a friend.'); }); }
  });
  var started = false;
  document.addEventListener('focusin', function (ev) { if (!started && ev.target.matches && ev.target.matches('form[data-waitlist] input')) { started = true; track('waitlist_form_start', {}); } });
  document.addEventListener('submit', function (ev) {
    var f = ev.target; if (!f.matches('form[data-waitlist]')) return;
    ev.preventDefault();
    var inp = f.querySelector('input[type=email]'); var msg = f.querySelector('.form-msg'); var btn = f.querySelector('button[type=submit]');
    var extra = {}; f.querySelectorAll('[data-extra]').forEach(function (x) { if (x.value) extra[x.getAttribute('data-extra')] = String(x.value).slice(0, 60); });
    if (window.KIT_EXTRA) Object.assign(extra, window.KIT_EXTRA());
    btn && (btn.disabled = true);
    signup(inp.value, extra).then(function (r) {
      btn && (btn.disabled = false);
      if (!r.ok) { if (msg) { msg.textContent = r.msg; msg.className = 'form-msg err'; } if (r.fix) inp.value = r.fix; inp.focus(); return; }
      if (msg) { msg.textContent = ''; msg.className = 'form-msg'; }
      document.dispatchEvent(new CustomEvent('kit:signup', { detail: r }));
      var done = document.getElementById('done');
      if (done) {
        done.hidden = false;
        var pos = done.querySelector('[data-position]');
        if (pos) pos.textContent = r.position ? ('You are number ' + r.position + ' on the list.') : 'You are on the list.';
        done.scrollIntoView({ behavior: 'smooth', block: 'center' });
        track('share_prompt_view', {});
      }
      var tfl = document.querySelectorAll('[data-testflight]');
      tfl.forEach(function (x) { if (!placeholder(C.TESTFLIGHT_URL)) { x.href = C.TESTFLIGHT_URL; x.hidden = false; } });
    });
  });

  window.KIT = { track: track, signup: signup, share: share, copy: copy, toast: toast, checkEmail: checkEmail, inviteUrl: inviteUrl, inviteId: inviteId, variant: variant, first: first, last: last, config: C };
})();
