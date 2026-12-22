/* 3A client reviews: the list on the home page and the form on /review/. */
(function () {
  "use strict";
  var S = window.__3AR || {};
  var local = /^(127\.0\.0\.1|localhost)$/.test(location.hostname);
  var API = local ? "http://127.0.0.1:8787" : S.api;
  var $ = function (s) { return document.querySelector(s); };

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }
  function post(path, body) {
    return fetch(API + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (d) { return { status: r.status, data: d }; }); });
  }

  // ---- home page: published reviews. The floor stays hidden until there is at least one.
  var floor = $("#reviews");
  if (floor) {
    fetch(API + "/reviews").then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) {
      if (!d.reviews.length) return;
      var list = $("#rev-list"), more = $("#rev-more"), PAGE = 6;
      d.reviews.forEach(function (r, i) {
        var li = el("li", "rev"), stars = el("p", "rev-stars"), who = el("p", "rev-who");
        stars.setAttribute("role", "img");
        stars.setAttribute("aria-label", S.starsTpl.replace("{n}", r.stars));
        for (var k = 1; k <= 5; k++) stars.appendChild(el("span", k <= r.stars ? "on" : "", "★"));
        var text = el("blockquote", "rev-text", r.text);
        text.dir = "auto"; text.lang = r.lang;
        var name = el("strong", "", r.name); name.dir = "auto"; who.appendChild(name);
        if (r.company) { var co = el("span", "", r.company); co.dir = "auto"; who.appendChild(co); }
        li.append(stars, text, who);
        li.hidden = i >= PAGE;
        list.appendChild(li);
      });
      more.hidden = d.reviews.length <= PAGE;
      more.addEventListener("click", function () {
        var first = list.querySelector("[hidden]");
        list.querySelectorAll("[hidden]").forEach(function (n) { n.hidden = false; });
        more.hidden = true; first.tabIndex = -1; first.focus();
      });
      floor.hidden = false;
      $("#contact").dataset.floor = "08"; // the reviews floor takes 07
      window.dispatchEvent(new Event("resize"));
    }).catch(function () { /* the floor stays hidden */ });
  }

  // ---- private review page
  var form = $("#rev-form");
  if (!form) return;
  var token = location.hash.slice(1), err = $("#rev-err"), btn = form.querySelector("[type=submit]");
  function show(id) {
    ["rev-load", "rev-form", "rev-msg", "rev-done"].forEach(function (x) { document.getElementById(x).hidden = x !== id; });
  }
  function message(text) { $("#rev-msg").textContent = text; show("rev-msg"); }
  function fail(text) { err.textContent = text; err.hidden = false; err.focus(); }

  window.addEventListener("hashchange", function () { location.reload(); });
  if (!token) { message(S.badLink); return; }
  post("/link", { token: token }).then(function (r) {
    if (r.status === 403) return message(S.badLink);
    if (r.status !== 200) return message(S.offline);
    if (r.data.used) return message(S.used);
    form.elements.name.value = r.data.name;
    form.elements.company.value = r.data.company;
    show("rev-form");
  }).catch(function () { message(S.offline); });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var fd = new FormData(form), stars = Number(fd.get("stars")), text = fd.get("text").trim(), name = fd.get("name").trim();
    form.elements.name.setAttribute("aria-invalid", String(!name));
    form.elements.text.setAttribute("aria-invalid", String(!text));
    if (!stars) return fail(S.errStars);
    if (!text) return fail(S.errText);
    if (!name) return fail(S.errName);
    err.hidden = true; btn.disabled = true;
    post("/reviews", { token: token, stars: stars, text: text, name: name, company: fd.get("company"), lang: document.documentElement.lang })
      .then(function (r) {
        if (r.status === 409) return message(S.used);
        if (r.status === 403) return message(S.badLink);
        if (r.status !== 201) { btn.disabled = false; return fail(S.offline); }
        $("#rev-result").textContent = r.data.published ? S.published : S.received;
        // Google has no way to receive a review from another site: copy the text and let the client paste it.
        // Offered for every rating, because Google forbids asking only happy clients.
        $("#rev-copy").value = text;
        $("#rev-google").addEventListener("click", function () {
          if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { $("#rev-copied").hidden = false; }, function () {});
        });
        show("rev-done"); $("#rev-done-h").focus();
      })
      .catch(function () { btn.disabled = false; fail(S.offline); });
  });
})();
