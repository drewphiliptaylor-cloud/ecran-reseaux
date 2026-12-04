// Écran télé : posts publiés en boucle. LECTURE SEULE — aucune écriture dans le dossier.
(function () {
  var params = new URLSearchParams(location.search);
  var DEMO = params.has("demo");
  var DUREE = Math.min(120, Math.max(5, +params.get("duree") || 20)) * 1000;
  var JOURS = Math.min(365, Math.max(1, +params.get("jours") || 60));
  var NOMS = { instagram: "Instagram", linkedin: "LinkedIn", youtube: "YouTube", site: "Site web" };
  var scene = document.getElementById("scene");
  var dossier = null, posts = [], index = 0, minuteur = null, signature = "";

  function aujourdhui() { return Logique.horodatage(new Date()).slice(0, 10); }
  function h(tag, attrs) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === "text") e.textContent = v; else if (k === "class") e.className = v;
      else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), v); else e.setAttribute(k, v);
    });
    for (var i = 2; i < arguments.length; i++) if (arguments[i]) e.append(arguments[i]);
    return e;
  }
  function etat(t) { document.getElementById("etat").textContent = t; }

  // --- dossier (mémoire propre à l'écran, accès en lecture seule) ---
  function base() {
    return new Promise(function (ok, ko) {
      setTimeout(function () { ko(new Error("mémoire du navigateur indisponible")); }, 3000);
      var r = indexedDB.open("outil-artho-ecran", 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("reglages"); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = function () { ko(r.error); };
    });
  }
  async function memoriser(d) {
    var db = await base();
    await new Promise(function (ok) { var t = db.transaction("reglages", "readwrite"); t.objectStore("reglages").put(d, "dossier"); t.oncomplete = ok; });
  }
  async function memorise() {
    try {
      var db = await base();
      return await new Promise(function (ok) { var q = db.transaction("reglages").objectStore("reglages").get("dossier"); q.onsuccess = function () { ok(q.result || null); }; q.onerror = function () { ok(null); }; });
    } catch (e) { return null; }
  }
  async function lireDonnees() {
    if (DEMO) return DONNEES_DEMO();
    var dir = await dossier.getDirectoryHandle("donnees"); // jamais créé ici
    var texte = await (await (await dir.getFileHandle("outil-artho.json")).getFile()).text();
    var v = Logique.validerDonnees(texte);
    if (!v.ok) throw new Error(v.erreur);
    return v.donnees;
  }

  // --- affichage ---
  async function rafraichir() {
    try {
      var p = Logique.postsEcran(await lireDonnees(), aujourdhui(), JOURS);
      var sig = JSON.stringify(p.map(function (x) { return [x.url, x.date, x.titre]; }));
      etat("Mis à jour à " + new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }));
      if (sig !== signature) { signature = sig; posts = p; index = 0; afficher(); }
    } catch (e) {
      etat("Lecture impossible (" + e.message + "). Nouvel essai dans 5 min.");
      if (!posts.length) scene.replaceChildren(h("p", { class: "message", text: "Les données ne sont pas lisibles pour le moment. Vérifie que Google Drive est lancé." }));
    }
  }
  function quand(date) {
    var n = Logique.joursEntre(date, aujourdhui());
    return n <= 0 ? "Publié aujourd'hui" : n === 1 ? "Publié hier" : "Publié il y a " + n + " jours";
  }
  function media(post) {
    var i = post.integration;
    var enLigne = location.protocol === "https:" || location.protocol === "http:";
    if (i.type === "youtube" && enLigne) {
      // Page servie en ligne : la vidéo tourne, sans le son, en boucle.
      return h("div", { class: "media cadre youtube" }, h("iframe", { title: post.titre, allow: "autoplay; encrypted-media; picture-in-picture",
        referrerpolicy: "strict-origin-when-cross-origin",
        src: "https://www.youtube-nocookie.com/embed/" + i.id + "?autoplay=1&mute=1&loop=1&playlist=" + i.id + "&controls=0&modestbranding=1&rel=0" }));
    }
    if (i.type === "youtube") return h("div", { class: "media youtube" }, h("img", { src: i.image, alt: "" }), h("span", { class: "lecture", text: "▶" }));
    // Ouvert depuis un fichier (file://), LinkedIn et Instagram refusent l'intégration : on montre une carte à la place.
    // ponytail: plafond = pas d'aperçu du vrai post en file:// ; amélioration = servir la page en https (voir LISEZ-MOI).
    var integrable = location.protocol === "https:" || location.protocol === "http:";
    if ((i.type === "instagram" || i.type === "linkedin") && integrable) {
      return h("div", { class: "media cadre " + i.type }, h("iframe", { src: i.src, title: post.titre, loading: "eager",
        sandbox: "allow-scripts allow-same-origin allow-popups", referrerpolicy: "strict-origin-when-cross-origin" }));
    }
    var domaine = ""; try { domaine = new URL(post.url).hostname.replace(/^www\./, ""); } catch (e) { /* lien déjà vérifié */ }
    return h("div", { class: "media carte-lien " + post.canal }, h("span", { class: "grand-canal", text: NOMS[post.canal] }), h("span", { class: "domaine", text: domaine }));
  }
  function afficher() {
    clearTimeout(minuteur);
    var points = document.getElementById("points");
    if (!posts.length) {
      scene.replaceChildren(h("div", { class: "message" },
        h("p", { text: "Aucun post publié avec un lien sur les " + JOURS + " derniers jours." }),
        h("p", { class: "petit", text: "Dans l'outil : coche « publié » sur un canal, puis colle le lien du post." })));
      points.replaceChildren();
      return;
    }
    var p = posts[index];
    scene.replaceChildren(h("article", { class: "post" },
      media(p),
      h("div", { class: "infos" },
        h("span", { class: "badge " + p.canal, text: NOMS[p.canal] + (p.formats.length ? " · " + p.formats.join(", ") : "") }),
        h("h1", { text: p.titre || "Sans titre" }),
        p.projet ? h("p", { class: "projet", text: p.projet }) : null,
        h("p", { class: "quand", text: quand(p.date) }))));
    points.replaceChildren.apply(points, posts.map(function (_, k) { return h("span", { class: k === index ? "actif" : "" }); }));
    var barre = document.getElementById("barre");
    barre.style.transition = "none"; barre.style.width = "0%";
    requestAnimationFrame(function () { requestAnimationFrame(function () { barre.style.transition = "width " + DUREE + "ms linear"; barre.style.width = "100%"; }); });
    minuteur = setTimeout(function () { index = (index + 1) % posts.length; afficher(); }, DUREE);
  }
  function horloge() {
    var d = new Date();
    document.getElementById("horloge").textContent = Logique.formatDateLongue(aujourdhui()) + " · " + d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  }

  // --- démarrage ---
  function lancer() { rafraichir(); setInterval(rafraichir, 5 * 60 * 1000); }
  async function demarrer() {
    horloge(); setInterval(horloge, 30000);
    if (DEMO) return lancer();
    if (!("showDirectoryPicker" in window)) {
      scene.replaceChildren(h("p", { class: "message", text: "Ouvre cette page avec Google Chrome." })); return;
    }
    dossier = await memorise();
    if (dossier && (await dossier.queryPermission({ mode: "read" })) === "granted") return lancer();
    var bouton = h("button", { class: "gros-bouton", text: dossier ? "Autoriser la lecture du dossier « " + dossier.name + " »" : "Choisir le dossier de l'outil",
      onclick: async function () {
        try {
          if (dossier && (await dossier.requestPermission({ mode: "read" })) === "granted") return lancer();
          dossier = await window.showDirectoryPicker({ mode: "read", id: "outil-artho-ecran" });
          await memoriser(dossier); lancer();
        } catch (e) { if (e.name !== "AbortError") etat("Impossible : " + e.message); }
      } });
    scene.replaceChildren(h("div", { class: "message" },
      h("p", { text: "Choisis le dossier « Outil SPEKTR » dans Google Drive. L'écran ne fait que lire : il ne modifie jamais rien." }),
      h("p", { class: "petit", text: "Astuce : si Chrome propose « Autoriser à chaque visite », choisis-le pour ne plus avoir à cliquer." }),
      bouton));
  }

  // Clavier : → post suivant, ← précédent, F plein écran.
  document.addEventListener("keydown", function (e) {
    if (!posts.length && e.key.toLowerCase() !== "f") return;
    if (e.key === "ArrowRight") { index = (index + 1) % posts.length; afficher(); }
    else if (e.key === "ArrowLeft") { index = (index - 1 + posts.length) % posts.length; afficher(); }
    else if (e.key.toLowerCase() === "f") pleinEcran();
  });
  function pleinEcran() { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(function () {}); }
  document.getElementById("plein-ecran").addEventListener("click", pleinEcran);
  // Le pointeur et le bouton disparaissent après 4 s sans bouger la souris.
  var repos;
  document.addEventListener("mousemove", function () {
    document.body.classList.remove("repos"); clearTimeout(repos);
    repos = setTimeout(function () { document.body.classList.add("repos"); }, 4000);
  });
  demarrer();
})();
