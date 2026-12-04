// Logique : calculs purs de l'outil (dates, statuts, complétude, validation).
// Aucun accès à l'écran ni aux fichiers ici : tout est testé par outils/tester.sh.
// Les dates sont des textes "AAAA-MM-JJ", comparables directement.
var Logique = (function () {
  var JOUR = 86400000;
  var JOURS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
  var MOIS_COURT = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  var MOIS_LONG = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  var ZOOMS = { jour: [4, 12], semaine: [14, 49], mois: [33, 118] };
  var LECTURES = ["fine", "normale", "epaisse"];
  var CANAUX = ["instagram", "linkedin", "youtube", "site"];
  var FORMATS = {
    instagram: ["Story", "Post image + texte", "Carrousel", "Reel"],
    linkedin: ["Post", "Carrousel (document)", "Vidéo", "Article"],
    youtube: ["Short", "Vidéo longue"],
    site: ["Article", "Actualité"]
  };
  var TRIS = ["statut", "livraison", "debut", "nom", "chef"];
  var VERSION_DONNEES = 2; // v2 : publications multi-canaux, carnet de notes, rangement de la timeline

  // --- dates ---
  function ms(iso) { return Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)); }
  function iso(t) { return new Date(t).toISOString().slice(0, 10); }
  function ajouterJours(d, n) { return iso(ms(d) + n * JOUR); }
  function joursEntre(a, b) { return Math.round((ms(b) - ms(a)) / JOUR); }
  function estDate(d) { return typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && +d.slice(0, 4) >= 1000 && iso(ms(d)) === d; }
  function jourSemaine(d) { return new Date(ms(d)).getUTCDay(); }
  function formatDate(d) {
    var t = new Date(ms(d));
    return JOURS[t.getUTCDay()] + " " + t.getUTCDate() + " " + MOIS_COURT[t.getUTCMonth()];
  }
  function formatDateLongue(d) {
    var t = new Date(ms(d));
    return JOURS[t.getUTCDay()] + " " + t.getUTCDate() + " " + MOIS_LONG[t.getUTCMonth()] + " " + t.getUTCFullYear();
  }

  // --- phases ---
  function phasesParDefaut() {
    // Couleurs choisies sur la maquette (2026-12-03).
    return [
      { id: "discussion", nom: "Discussion", couleur: "#3B619A", ordre: 0 },
      { id: "negociation", nom: "Négociation", couleur: "#DF8934", ordre: 1 },
      { id: "conception", nom: "Conception", couleur: "#8770DF", ordre: 2 },
      { id: "preproduction", nom: "Préproduction", couleur: "#6DE6B8", ordre: 3 },
      { id: "production", nom: "Production", couleur: "#D64ADB", ordre: 4 },
      { id: "pose", nom: "Pose", couleur: "#A2EE4B", ordre: 5 }
    ];
  }

  // --- projets ---
  function periodes(projet) {
    var datees = [];
    projet.etapes.forEach(function (e, i) { if (estDate(e.debut)) datees.push({ e: e, i: i }); });
    datees.sort(function (a, b) { return a.e.debut < b.e.debut ? -1 : a.e.debut > b.e.debut ? 1 : a.i - b.i; });
    return datees.map(function (x, k) {
      var suivante = datees[k + 1];
      var fin = suivante ? suivante.e.debut : (estDate(projet.livraison) ? projet.livraison : null);
      return { phaseId: x.e.phaseId, debut: x.e.debut, fin: fin, index: x.i };
    });
  }
  function statutProjet(projet, aujourdhui) {
    var per = periodes(projet);
    if (!per.length) return { code: "a_completer", phaseId: null };
    if (aujourdhui < per[0].debut) return { code: "a_venir", phaseId: null };
    if (estDate(projet.livraison) && aujourdhui >= projet.livraison) return { code: "livre", phaseId: null };
    var actuelle = per[0];
    per.forEach(function (p) { if (p.debut <= aujourdhui) actuelle = p; });
    return { code: "en_cours", phaseId: actuelle.phaseId };
  }
  function trierProjets(projets, aujourdhui) {
    var rang = { en_cours: 0, a_venir: 1, livre: 2, a_completer: 3 };
    return projets.slice().sort(function (a, b) {
      var ra = rang[statutProjet(a, aujourdhui).code], rb = rang[statutProjet(b, aujourdhui).code];
      if (ra !== rb) return ra - rb;
      var da = (periodes(a)[0] || {}).debut || "", db = (periodes(b)[0] || {}).debut || "";
      return da < db ? -1 : da > db ? 1 : 0;
    });
  }
  function avancementPhase(projet, index, aujourdhui) {
    var p = periodes(projet).filter(function (x) { return x.index === index; })[0];
    if (!p) return null;
    var duree = p.fin ? Math.max(0, joursEntre(p.debut, p.fin)) : null;
    var etat = aujourdhui < p.debut ? "a_venir" : (p.fin && aujourdhui >= p.fin ? "terminee" : "en_cours");
    return { debut: p.debut, fin: p.fin, duree: duree, jour: joursEntre(p.debut, aujourdhui) + 1,
             dans: joursEntre(aujourdhui, p.debut), etat: etat };
  }
  function rempli(v) { return typeof v === "string" && v.trim() !== ""; }
  function completude(projet) {
    var rubriques = [
      ["Identité (client, chef de projet)", rempli(projet.nom) && rempli(projet.client) && rempli(projet.chef)],
      ["Équipe", projet.etapes.some(function (e) { return e.equipe.some(rempli); })],
      ["Calendrier (dates + livraison)", periodes(projet).length > 0 && estDate(projet.livraison)],
      ["Intention", rempli(projet.histoire.intention)],
      ["Conception", rempli(projet.histoire.conception)],
      ["Durée de vie", rempli(projet.histoire.duree)]
    ];
    var manquants = rubriques.filter(function (r) { return !r[1]; }).map(function (r) { return r[0]; });
    return { score: rubriques.length - manquants.length, total: rubriques.length, manquants: manquants };
  }
  function phasesUtilisees(phaseId, projets) {
    return projets.filter(function (p) {
      return p.etapes.some(function (e) { return e.phaseId === phaseId; });
    }).map(function (p) { return p.nom; });
  }

  // --- semaine et timeline ---
  function semaine(publications, aujourdhui) {
    var lundi = ajouterJours(aujourdhui, -((jourSemaine(aujourdhui) + 6) % 7));
    var jours = [];
    for (var k = 0; k < 7; k++) {
      var d = ajouterJours(lundi, k);
      jours.push({ date: d, libelle: formatDate(d),
        items: publications.filter(function (p) { return p.date === d; }) });
    }
    return jours;
  }
  function fenetre(aujourdhui, zoom, decalage) {
    var z = ZOOMS[zoom] || ZOOMS.mois;
    return { debut: ajouterJours(aujourdhui, decalage - z[0]), fin: ajouterJours(aujourdhui, decalage + z[1]) };
  }
  function position(date, fen) {
    var p = (ms(date) - ms(fen.debut)) / (ms(fen.fin) - ms(fen.debut)) * 100;
    return Math.max(0, Math.min(100, p));
  }
  function graduations(fen, zoom) {
    var out = [];
    for (var d = fen.debut; d <= fen.fin; d = ajouterJours(d, 1)) {
      var t = new Date(ms(d)), js = t.getUTCDay();
      if (zoom === "mois" && t.getUTCDate() === 1) out.push({ date: d, libelle: MOIS_LONG[t.getUTCMonth()], weekend: false });
      if (zoom === "semaine" && js === 1) out.push({ date: d, libelle: "sem. du " + t.getUTCDate() + " " + MOIS_COURT[t.getUTCMonth()], weekend: false });
      if (zoom === "jour") out.push({ date: d, libelle: JOURS[js] + " " + t.getUTCDate(), weekend: js === 0 || js === 6 });
    }
    return out;
  }

  // --- couleurs ---
  function luminance(hex) {
    var c = [1, 3, 5].map(function (i) {
      var v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  // Texte le plus lisible (contraste WCAG) sur une couleur de fond.
  function texteSur(hex) {
    var l = luminance(hex), sombre = luminance("#0B0F12");
    return (1.05 / (l + 0.05)) >= ((l + 0.05) / (sombre + 0.05)) ? "#FFFFFF" : "#0B0F12";
  }

  // --- validation du fichier (frontière de confiance : le fichier peut être abîmé ou modifié à la main) ---
  function txt(v) { return typeof v === "string" ? v : ""; }
  function liste(v) { return Array.isArray(v) ? v : []; }
  function objet(v) { return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
  function normaliserProjet(p) {
    p = objet(p);
    var h = objet(p.histoire), c = objet(p.canaux), canaux = {};
    CANAUX.forEach(function (k) { canaux[k] = c[k] === true || (k === "instagram" && c.story === true); });
    return {
      id: txt(p.id) || nouvelId(), nom: txt(p.nom), client: txt(p.client), chef: txt(p.chef),
      etapes: liste(p.etapes).map(function (e) {
        e = objet(e);
        return { phaseId: txt(e.phaseId), debut: estDate(e.debut) ? e.debut : "",
                 equipe: liste(e.equipe).filter(function (x) { return typeof x === "string"; }), notes: txt(e.notes) };
      }),
      livraison: estDate(p.livraison) ? p.livraison : "",
      histoire: { intention: txt(h.intention), conception: txt(h.conception), duree: txt(h.duree) },
      canaux: canaux, notes: txt(p.notes),
      carnet: liste(p.carnet).map(function (n) {
        n = objet(n);
        return { id: txt(n.id) || nouvelId(), titre: txt(n.titre), texte: txt(n.texte), creeLe: estDate(n.creeLe) ? n.creeLe : "" };
      })
    };
  }
  // Publication : un ou plusieurs canaux, chacun avec ses formats et sa case « publié ».
  // Les publications v1 (un seul canal, « story ») sont converties.
  function normaliserPublication(p) {
    p = objet(p);
    var canaux = [];
    var ajouter = function (canal, formats, fait, url) {
      if (canal === "story") canal = "instagram";
      if (CANAUX.indexOf(canal) < 0 || canaux.some(function (c) { return c.canal === canal; })) return;
      canaux.push({ canal: canal, formats: liste(formats).filter(function (f) { return FORMATS[canal].indexOf(f) >= 0; }), fait: fait === true, url: lienSur(url) });
    };
    if (Array.isArray(p.canaux)) p.canaux.map(objet).forEach(function (c) { ajouter(c.canal, c.formats, c.fait, c.url); });
    else ajouter(p.canal, p.canal === "story" ? ["Story"] : [], p.fait, "");
    canaux.sort(function (a, b) { return CANAUX.indexOf(a.canal) - CANAUX.indexOf(b.canal); });
    return { id: txt(p.id) || nouvelId(), date: estDate(p.date) ? p.date : "", titre: txt(p.titre), projetId: txt(p.projetId) || null, canaux: canaux };
  }
  // Lien d'un post : seulement http(s), jamais « javascript: » ni autre (frontière de confiance).
  function lienSur(u) { u = txt(u).trim(); return /^https?:\/\/\S+$/i.test(u) ? u : ""; }
  // Comment afficher un post sur l'écran télé, d'après son lien.
  function integration(url) {
    url = lienSur(url);
    if (!url) return { type: "aucun" };
    var m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/))([A-Za-z0-9_-]{11})/);
    if (m) return { type: "youtube", id: m[1], image: "https://i.ytimg.com/vi/" + m[1] + "/hqdefault.jpg" };
    m = url.match(/instagram\.com\/(p|reel|tv)\/([A-Za-z0-9_-]+)/);
    if (m) return { type: "instagram", src: "https://www.instagram.com/" + (m[1] === "reel" ? "reel" : "p") + "/" + m[2] + "/embed" };
    m = url.match(/urn:li:(activity|ugcPost|share):(\d+)/) || url.match(/linkedin\.com\/.*?(activity|ugcPost|share)-(\d{10,})/);
    if (m) return { type: "linkedin", src: "https://www.linkedin.com/embed/feed/update/urn:li:" + m[1] + ":" + m[2] };
    return { type: "lien" };
  }
  // Écran télé : un élément par canal publié avec lien, sur les `jours` derniers jours, du plus récent au plus ancien.
  function postsEcran(donnees, aujourdhui, jours) {
    var depuis = ajouterJours(aujourdhui, -(jours || 60)), noms = {}, out = [];
    donnees.projets.forEach(function (p) { noms[p.id] = p.nom; });
    donnees.publications.forEach(function (pub) {
      if (!pub.date || pub.date < depuis || pub.date > aujourdhui) return;
      pub.canaux.forEach(function (c) {
        if (c.fait && c.url) out.push({ titre: pub.titre, date: pub.date, canal: c.canal, formats: c.formats, url: c.url,
                                         projet: pub.projetId ? noms[pub.projetId] || "" : "", integration: integration(c.url) });
      });
    });
    return out.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
  }
  // Base des publications : filtres { canal, statut: "publiees"|"prevues", projetId, debut, fin, recherche }.
  function filtrerPublications(pubs, f) {
    f = objet(f);
    var q = f.recherche ? sansAccents(txt(f.recherche).trim()) : "";
    return pubs.filter(function (p) {
      if (f.canal && !p.canaux.some(function (c) { return c.canal === f.canal; })) return false;
      if (f.statut === "publiees" && !p.canaux.some(function (c) { return c.fait; })) return false;
      if (f.statut === "prevues" && pubFaite(p)) return false;
      if (f.projetId && p.projetId !== f.projetId) return false;
      if (estDate(f.debut) && p.date < f.debut) return false;
      if (estDate(f.fin) && p.date > f.fin) return false;
      return !q || sansAccents(p.titre).indexOf(q) >= 0;
    }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
  }
  function pubFaite(p) { return p.canaux.length > 0 && p.canaux.every(function (c) { return c.fait; }); }
  function normaliserRangement(r) {
    r = objet(r);
    return { tri: TRIS.indexOf(r.tri) >= 0 ? r.tri : "statut", masquerLivres: r.masquerLivres === true };
  }
  function donneesNeuves() {
    return { version: VERSION_DONNEES, phases: phasesParDefaut(), projets: [], publications: [], idees: [],
             reglages: { lecture: "normale", rangement: normaliserRangement({}) } };
  }
  function validerDonnees(texte) {
    // Un fichier vide ou sans rien de reconnaissable est traité comme abîmé (ex. fichier tronqué par une synchro) :
    // l'accepter reviendrait à écraser les vraies données au prochain enregistrement.
    if (typeof texte !== "string" || texte.trim() === "") return { ok: false, erreur: "Le fichier de données est vide." };
    var brut;
    try { brut = JSON.parse(texte); } catch (e) {
      return { ok: false, erreur: "Le fichier de données est abîmé (contenu illisible)." };
    }
    if (!brut || typeof brut !== "object" || Array.isArray(brut)) {
      return { ok: false, erreur: "Le fichier de données n'a pas la bonne forme." };
    }
    if (!["phases", "projets", "publications", "idees"].some(function (k) { return Array.isArray(brut[k]); })) {
      return { ok: false, erreur: "Le fichier de données ne contient rien de reconnaissable." };
    }
    if (typeof brut.version === "number" && brut.version > VERSION_DONNEES) {
      return { ok: false, erreur: "Ce fichier vient d'une version plus récente de l'outil : mets à jour l'outil sur ce Mac avant de l'ouvrir." };
    }
    var phases = liste(brut.phases).map(function (p, i) {
      p = objet(p);
      return { id: txt(p.id) || nouvelId(), nom: txt(p.nom) || "Phase", ordre: typeof p.ordre === "number" ? p.ordre : i,
               couleur: /^#[0-9A-Fa-f]{6}$/.test(p.couleur) ? p.couleur.toUpperCase() : "#8770DF" };
    }).sort(function (a, b) { return a.ordre - b.ordre; });
    var r = objet(brut.reglages);
    return { ok: true, donnees: {
      version: VERSION_DONNEES,
      phases: phases.length ? phases : phasesParDefaut(),
      projets: liste(brut.projets).map(normaliserProjet),
      publications: liste(brut.publications).map(normaliserPublication),
      idees: liste(brut.idees).map(function (x) {
        x = objet(x);
        return { id: txt(x.id) || nouvelId(), texte: txt(x.texte), projetId: txt(x.projetId) || null, creeLe: estDate(x.creeLe) ? x.creeLe : "" };
      }),
      reglages: { lecture: LECTURES.indexOf(r.lecture) >= 0 ? r.lecture : "normale", rangement: normaliserRangement(r.rangement) }
    } };
  }


  // --- import d'une recherche (format « outil-artho-import-v1 », produit par ChatGPT) ---
  // Frontière de confiance : le fichier vient de l'extérieur, tout est vérifié.
  // Règles : on complète ce qui est vide ; une date déjà saisie n'est jamais remplacée (conflit signalé) ;
  // le chef trouvé remplace l'ancien (gardé dans les notes) ; les données d'origine ne sont pas modifiées.
  function fusionnerImport(donnees, texte, aujourdhui) {
    var ex;
    try { ex = JSON.parse(texte); } catch (e) { return { ok: false, erreur: "Ce fichier n'est pas un JSON lisible." }; }
    if (!ex || ex.format !== "outil-artho-import-v1" || !Array.isArray(ex.projets)) {
      return { ok: false, erreur: "Ce fichier n'est pas une recherche au format attendu (outil-artho-import-v1)." };
    }
    var D = JSON.parse(JSON.stringify(donnees));
    var parNom = {};
    D.phases.forEach(function (ph) { parNom[ph.nom.trim().toLowerCase()] = ph.id; });
    var PH = { discussion: "discussion", negociation: "negociation", conception: "conception", preproduction: "preproduction",
               production: "production", pose: "pose", communication_finale: parNom["communication finale"], archivage: parNom["archivage"] };
    var rapport = [], conflits = [], ignores = [];
    var date = function (v) { return estDate(v) ? v : ""; };
    liste(ex.projets).forEach(function (x) {
      x = objet(x);
      var nom = txt(x.nom).trim();
      var p = D.projets.filter(function (q) { return q.nom.trim() === nom; })[0];
      if (!p) { if (nom) ignores.push(nom); return; }
      var ch = [], ecartees = [];
      // Après un premier import, le chef et l'intention ne sont plus remplacés : une différence devient un conflit.
      var dejaImporte = p.notes.indexOf("— Recherche importée") >= 0;
      var chef = txt(x.chef).trim();
      if (chef && chef !== p.chef && dejaImporte && p.chef) conflits.push(nom + " : chef déjà « " + p.chef + " », la recherche dit « " + chef + " » (gardé)");
      else if (chef && chef !== p.chef) {
        if (p.chef) p.notes += "\n\nPersonne ressource (avant import) : " + p.chef;
        ch.push("chef : « " + (p.chef || "—") + " » → « " + chef + " »"); p.chef = chef;
      }
      if (txt(x.client).trim() && !p.client) { p.client = txt(x.client).trim(); ch.push("client : " + p.client); }
      var liv = date(x.livraison);
      if (liv && !p.livraison) { p.livraison = liv; ch.push("livraison : " + formatDateLongue(liv)); }
      else if (liv && liv !== p.livraison) conflits.push(nom + " : livraison déjà au " + formatDateLongue(p.livraison) + ", la recherche dit " + formatDateLongue(liv) + " (gardée)");
      var piste = p.notes.indexOf("Piste de sujet") === 0 && !dejaImporte;
      if (txt(x.intention).trim() && (!p.histoire.intention || piste)) { p.histoire.intention = txt(x.intention).trim(); ch.push("intention"); }
      if (txt(x.conception).trim() && !p.histoire.conception) { p.histoire.conception = txt(x.conception).trim(); ch.push("conception"); }
      if ((x.duree === "durable" || x.duree === "éphémère") && !p.histoire.duree) { p.histoire.duree = x.duree; ch.push("durée de vie : " + x.duree); }
      liste(x.phases).forEach(function (ph) {
        ph = objet(ph);
        var pid = PH[txt(ph.phase)], debut = date(ph.debut), notes = txt(ph.notes).trim();
        if (!pid) { ecartees.push(txt(ph.phase) + " (phase inconnue)"); return; }
        if (debut && p.livraison && debut >= p.livraison) { ecartees.push(txt(ph.phase) + " le " + formatDateLongue(debut) + " (après la livraison)"); return; }
        var e = p.etapes.filter(function (q) { return q.phaseId === pid; })[0];
        if (!e) {
          if (!debut && !notes) return;
          e = { phaseId: pid, debut: "", equipe: [], notes: "" }; p.etapes.push(e);
          ch.push("+ phase " + txt(ph.phase) + (debut ? " le " + formatDateLongue(debut) : " (sans date)"));
          if (debut) e.debut = debut;
        } else if (debut && !e.debut) { e.debut = debut; ch.push("date " + txt(ph.phase) + " : " + formatDateLongue(debut)); }
        else if (debut && debut !== e.debut) conflits.push(nom + " : " + txt(ph.phase) + " déjà au " + formatDateLongue(e.debut) + ", la recherche dit " + formatDateLongue(debut) + " (gardé)");
        liste(ph.equipe).forEach(function (n) { if (typeof n === "string" && n.trim() && e.equipe.indexOf(n.trim()) < 0) e.equipe.push(n.trim()); });
        if (notes && e.notes.indexOf(notes) < 0) e.notes = (e.notes ? e.notes + "\n" : "") + notes;
      });
      var moments = [];
      liste(x.moments_a_capter).map(objet).forEach(function (m) {
        if (!estDate(m.date) || !txt(m.quoi).trim()) return;
        var debutTexte = "📷 À capter le " + formatDateLongue(m.date) + " : ";
        // Un moment déjà noté pour ce projet à cette date n'est pas ajouté deux fois.
        if (D.idees.some(function (i) { return i.projetId === p.id && i.texte.indexOf(debutTexte) === 0; })) return;
        D.idees.push({ id: nouvelId(), texte: debutTexte + txt(m.quoi).trim() + (txt(m.ou) ? " (" + txt(m.ou) + ")" : ""), projetId: p.id, creeLe: aujourdhui });
        moments.push(m);
      });
      if (moments.length) ch.push(moments.length + " moment(s) à capter → idées");
      if (ecartees.length) ch.push("écarté : " + ecartees.join(" ; "));
      var bloc = ["", "", "— Recherche importée le " + formatDateLongue(aujourdhui) + (estDate(ex.genere_le) ? " (générée le " + formatDateLongue(ex.genere_le) + ")" : "") +
                  " · confiance : " + (txt(x.confiance) || "?") + " —"];
      if (txt(x.contraintes_communication)) bloc.push("Contraintes de communication : " + txt(x.contraintes_communication));
      if (ecartees.length) bloc.push("Phases non affichées : " + ecartees.join(" ; "));
      var av = liste(x.a_verifier).filter(function (a) { return typeof a === "string"; });
      if (av.length) bloc = bloc.concat(["À vérifier :"], av.map(function (a) { return "• " + a; }));
      var li = liste(x.liens).map(objet).filter(function (l) { return txt(l.url); });
      if (li.length) bloc = bloc.concat(["Liens :"], li.map(function (l) { return "• " + txt(l.titre) + " : " + txt(l.url); }));
      var so = liste(x.sources).map(objet);
      if (so.length) bloc = bloc.concat(["Sources :"], so.map(function (s) {
        return "• " + txt(s.info) + " — " + txt(s.reference) + " (" + txt(s.outil) + (txt(s.date) ? ", " + txt(s.date) : "") + ") " + txt(s.lien);
      }));
      p.notes += bloc.join("\n");
      rapport.push({ nom: nom, confiance: txt(x.confiance), changements: ch });
    });
    var v = validerDonnees(JSON.stringify(D));
    if (!v.ok) return { ok: false, erreur: "La fusion a produit des données invalides : rien n'est appliqué." };
    return { ok: true, donnees: v.donnees, rapport: rapport, conflits: conflits, ignores: ignores };
  }
  // --- sauvegardes et identifiants ---
  function aSupprimer(noms, garder) {
    garder = garder || 30;
    var valides = noms.filter(function (n) { return /^\d{4}-\d{2}-\d{2}_\d{2}h\d{2}\.json$/.test(n); }).sort().reverse();
    return valides.slice(garder).sort();
  }
  var compteur = 0;
  function nouvelId() { compteur++; return Date.now().toString(36) + Math.random().toString(36).slice(2, 7) + compteur; }
  function horodatage(date, secondes) { // "AAAA-MM-JJ_HHhMM" (ou "…_HHhMMmSS") en heure locale
    var p = function (n) { return (n < 10 ? "0" : "") + n; };
    return date.getFullYear() + "-" + p(date.getMonth() + 1) + "-" + p(date.getDate()) + "_" + p(date.getHours()) + "h" + p(date.getMinutes()) +
      (secondes ? "m" + p(date.getSeconds()) : "");
  }
  // --- période des publications : semaine, mois ou plage libre ---
  function periodePublications(aujourdhui, mode, decalage, plage) {
    decalage = decalage || 0;
    if (mode === "plage" && plage && estDate(plage.debut) && estDate(plage.fin) && plage.debut <= plage.fin) {
      return { mode: "plage", debut: plage.debut, fin: plage.fin };
    }
    if (mode === "mois") {
      var a = +aujourdhui.slice(0, 4), m = +aujourdhui.slice(5, 7) - 1 + decalage;
      var debut = iso(Date.UTC(a, m, 1)), fin = iso(Date.UTC(a, m + 1, 0));
      return { mode: "mois", debut: debut, fin: fin, libelle: MOIS_LONG[+debut.slice(5, 7) - 1] + " " + debut.slice(0, 4) };
    }
    var lundi = ajouterJours(aujourdhui, -((jourSemaine(aujourdhui) + 6) % 7) + 7 * decalage);
    return { mode: "semaine", debut: lundi, fin: ajouterJours(lundi, 6) };
  }
  function triDate(a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }
  function publicationsDansPeriode(publications, per) {
    return publications.filter(function (p) { return p.date && p.date >= per.debut && p.date <= per.fin; }).sort(triDate);
  }
  // Hors de la période : en retard (avant, pas entièrement publiées) et plus tard (après).
  function horsPeriode(publications, per) {
    return {
      enRetard: publications.filter(function (p) { return p.date && p.date < per.debut && !pubFaite(p); }).sort(triDate),
      aVenir: publications.filter(function (p) { return p.date > per.fin; }).sort(triDate)
    };
  }

  // --- ranger les projets de la timeline ---
  function sansAccents(t) { return t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }
  function rangerProjets(projets, aujourdhui, rangement, recherche) {
    var r = normaliserRangement(rangement), q = sansAccents(txt(recherche).trim());
    var liste_ = projets.filter(function (p) {
      if (r.masquerLivres && statutProjet(p, aujourdhui).code === "livre") return false;
      return !q || sansAccents([p.nom, p.client, p.chef].join(" ")).indexOf(q) >= 0;
    });
    var parNom = function (a, b) { return a.nom.localeCompare(b.nom, "fr", { sensitivity: "base" }); };
    var parTexte = function (cle) {
      return function (a, b) { var x = cle(a), y = cle(b); if (!x && y) return 1; if (x && !y) return -1; return x < y ? -1 : x > y ? 1 : parNom(a, b); };
    };
    if (r.tri === "chef") {
      var groupes = {};
      liste_.forEach(function (p) { var c = p.chef.trim() || "Sans chef de projet"; (groupes[c] = groupes[c] || []).push(p); });
      return Object.keys(groupes).sort(function (a, b) {
        if (a === "Sans chef de projet") return 1; if (b === "Sans chef de projet") return -1; return a.localeCompare(b, "fr");
      }).map(function (c) { return { titre: c, projets: trierProjets(groupes[c], aujourdhui) }; });
    }
    var tries = r.tri === "nom" ? liste_.slice().sort(parNom)
      : r.tri === "livraison" ? liste_.slice().sort(parTexte(function (p) { return p.livraison; }))
      : r.tri === "debut" ? liste_.slice().sort(parTexte(function (p) { return (periodes(p)[0] || {}).debut || ""; }))
      : trierProjets(liste_, aujourdhui);
    return [{ titre: null, projets: tries }];
  }

  return {
    CANAUX: CANAUX, FORMATS: FORMATS, TRIS: TRIS, LECTURES: LECTURES, VERSION_DONNEES: VERSION_DONNEES,
    normaliserPublication: normaliserPublication, pubFaite: pubFaite, normaliserRangement: normaliserRangement,
    periodePublications: periodePublications, publicationsDansPeriode: publicationsDansPeriode, horsPeriode: horsPeriode,
    rangerProjets: rangerProjets, integration: integration, postsEcran: postsEcran, filtrerPublications: filtrerPublications, lienSur: lienSur,
    ajouterJours: ajouterJours, joursEntre: joursEntre, estDate: estDate, formatDate: formatDate, formatDateLongue: formatDateLongue,
    phasesParDefaut: phasesParDefaut, periodes: periodes, statutProjet: statutProjet, trierProjets: trierProjets,
    avancementPhase: avancementPhase, completude: completude, phasesUtilisees: phasesUtilisees,
    semaine: semaine, fenetre: fenetre, position: position, graduations: graduations, texteSur: texteSur,
    normaliserProjet: normaliserProjet, fusionnerImport: fusionnerImport, donneesNeuves: donneesNeuves, validerDonnees: validerDonnees,
    aSupprimer: aSupprimer, nouvelId: nouvelId, horodatage: horodatage
  };
})();
