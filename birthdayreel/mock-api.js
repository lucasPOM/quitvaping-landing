// BirthdayReel browser preview: a stand-in for the links server (apps/web API routes).
// Everything lives in this browser (localStorage). No server, no Supabase, no uploads leave the device.
(function () {
  var KEY = "birthdayreel-preview-db";
  var origFetch = window.fetch.bind(window);
  var BLOCKED = ["kill yourself", "kys", "child porn", "nude child", "nigger", "faggot", "retard"];

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY) || "null") || { reels: [] }; } catch (e) { return { reels: [] }; }
  }
  function save(db) { localStorage.setItem(KEY, JSON.stringify(db)); }
  function token() {
    var b = new Uint8Array(16); crypto.getRandomValues(b);
    return Array.prototype.map.call(b, function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
  }
  function hash(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(16); }
  function textProblem(text, required) {
    var t = (text || "").trim();
    if (required && t.length === 0) return "Add your name first.";
    if (t.length > 80) return "Keep that under 80 characters.";
    var l = t.toLowerCase();
    for (var i = 0; i < BLOCKED.length; i++) if (l.indexOf(BLOCKED[i]) >= 0) return "That text is not allowed on a birthday film. Rewrite it, or contact lucas@trimvi.co.";
    return null;
  }
  function json(body, status) {
    return new Response(JSON.stringify(body), { status: status || 200, headers: { "content-type": "application/json" } });
  }
  function find(db, field, value) {
    for (var i = 0; i < db.reels.length; i++) if (db.reels[i][field] === value) return db.reels[i];
    return null;
  }
  window.BirthdayReelDemo = {
    load: load, save: save,
    byContributor: function (t) { return find(load(), "contributorToken", t); },
    byWatch: function (t) { return find(load(), "watchToken", t); },
    byAdmin: function (t) { return find(load(), "adminToken", t); }
  };

  window.fetch = function (input, init) {
    var url = typeof input === "string" ? input : (input && input.url) || "";
    var path;
    try { path = new URL(url, window.location.href).pathname; } catch (e) { return origFetch(input, init); }
    var idx = path.indexOf("/api/birthdayreel/");
    if (idx < 0) return origFetch(input, init);
    var rest = path.slice(idx + "/api/birthdayreel/".length).split("/");
    var method = ((init && init.method) || (input && input.method) || "GET").toUpperCase();
    var db = load();

    // POST /reels
    if (rest[0] === "reels" && method === "POST") {
      return Promise.resolve(init && init.body ? init.body : "{}").then(function (raw) {
        var body = JSON.parse(raw || "{}");
        var honoree = (body.honoree || "").trim();
        var prompt = (body.prompt || ("One thing you love about " + honoree)).trim();
        var ownerKey = (body.ownerKey || "").trim();
        if (!ownerKey || ownerKey.length < 16) return json({ error: "Missing owner key" }, 400);
        var p = textProblem(honoree, true) || textProblem(prompt, true);
        if (p) return json({ error: p }, 400);
        var reel = {
          id: "reel_" + token().slice(0, 10), honoree: honoree.slice(0, 40), prompt: prompt.slice(0, 140),
          paid: false, status: "collecting", watchToken: null,
          adminToken: token(), contributorToken: token(), clips: [], blocked: [], createdAt: Date.now()
        };
        db.reels.push(reel); save(db);
        return json({ reel: { id: reel.id, honoree: reel.honoree, prompt: reel.prompt, paid: false, status: reel.status }, adminToken: reel.adminToken, contributorToken: reel.contributorToken });
      });
    }

    // /admin/:token[...]
    if (rest[0] === "admin") {
      var reel = find(db, "adminToken", rest[1]);
      if (!reel) return json({ error: "Unknown film" }, 404);
      if (rest.length === 2 && method === "GET") {
        // Simulated stitch worker: a queued stitch finishes after a few seconds.
        if (reel.status === "stitching" && reel.stitchAt && Date.now() - reel.stitchAt > 5000) {
          reel.status = "ready"; reel.watchToken = reel.watchToken || token(); save(db);
        }
        return Promise.resolve(json({
          reel: { id: reel.id, honoree: reel.honoree, prompt: reel.prompt, paid: reel.paid, status: reel.status, watchToken: reel.status === "ready" ? reel.watchToken : null },
          clips: reel.clips.map(function (c) { return { id: c.id, name: c.name, hidden: c.hidden, uploaderTokenHash: c.uploaderTokenHash }; })
        }));
      }
      if (rest[2] === "clips" && rest[4] === "hide") {
        reel.clips.forEach(function (c) { if (c.id === rest[3]) c.hidden = true; }); save(db); return Promise.resolve(json({ ok: true }));
      }
      if (rest[2] === "block") {
        return Promise.resolve(init && init.body ? init.body : "{}").then(function (raw) {
          var b = JSON.parse(raw || "{}");
          if (b.uploaderTokenHash) reel.blocked.push(b.uploaderTokenHash);
          reel.clips.forEach(function (c) { if (c.uploaderTokenHash === b.uploaderTokenHash) c.hidden = true; });
          save(db); return json({ ok: true });
        });
      }
      if (rest[2] === "report") {
        return Promise.resolve(init && init.body ? init.body : "{}").then(function (raw) {
          var b = JSON.parse(raw || "{}");
          reel.clips.forEach(function (c) { if (c.id === b.clipId && b.hide) c.hidden = true; });
          save(db); return json({ ok: true });
        });
      }
      if (rest[2] === "stitch") {
        if (reel.clips.filter(function (c) { return !c.hidden; }).length < 1) return Promise.resolve(json({ error: "Add at least one clip first." }, 400));
        reel.status = "stitching"; reel.stitchAt = Date.now(); save(db);
        return Promise.resolve(json({ ok: true, job: { id: "job_" + token().slice(0, 8), status: "queued" } }));
      }
      if (rest[2] === "unlock") {
        reel.paid = true; save(db); return Promise.resolve(json({ ok: true, verified: false }));
      }
    }

    // /contribute/:token[/clips]
    if (rest[0] === "contribute") {
      var r = find(db, "contributorToken", rest[1]);
      if (!r) return Promise.resolve(json({ error: "This link is not active." }, 404));
      if (rest[2] === "clips" && method === "POST") {
        var form = init && init.body;
        var get = function (k) { return form && form.get ? String(form.get(k) || "") : ""; };
        if (get("acceptedTerms") !== "yes") return Promise.resolve(json({ error: "Accept the terms before you send a clip." }, 400));
        var name = get("name");
        var up = get("uploaderToken");
        var p2 = textProblem(name, true);
        if (p2) return Promise.resolve(json({ error: p2 }, 400));
        if (up.length < 16) return Promise.resolve(json({ error: "Missing device token" }, 400));
        var file = form && form.get ? form.get("file") : null;
        if (!file) return Promise.resolve(json({ error: "Choose a video first." }, 400));
        var cap = r.paid ? 20 : 6;
        if (r.clips.filter(function (c) { return !c.hidden; }).length >= cap) {
          return Promise.resolve(json({ error: r.paid ? "This HD reel already has 20 clips." : "A free reel holds 6 clips. HD ($6.99) holds 20 and drops the corner mark." }, 400));
        }
        var h = hash(up);
        if (r.blocked.indexOf(h) >= 0) return Promise.resolve(json({ error: "The organizer blocked this device." }, 403));
        var clip = { id: "clip_" + token().slice(0, 10), name: (name.trim() || "Friend").slice(0, 40), uploaderTokenHash: h, hidden: false };
        r.clips.push(clip); save(db);
        return Promise.resolve(json({ ok: true, clip: { id: clip.id, contributor_name: clip.name } }));
      }
      return Promise.resolve(json({ honoree: r.honoree, prompt: r.prompt, clips: r.clips.filter(function (c) { return !c.hidden; }).length, cap: r.paid ? 20 : 6 }));
    }

    // /watch/:token[/report|/file]
    if (rest[0] === "watch") {
      var w = find(db, "watchToken", rest[1]);
      if (!w) return Promise.resolve(json({ error: "This film is not ready." }, 404));
      if (rest[2] === "report") return Promise.resolve(json({ ok: true }));
      return Promise.resolve(json({ honoree: w.honoree, ready: w.status === "ready" }));
    }

    if (rest[0] === "account" && rest[1] === "delete") {
      save({ reels: [] }); return Promise.resolve(json({ ok: true }));
    }
    return origFetch(input, init);
  };
})();
