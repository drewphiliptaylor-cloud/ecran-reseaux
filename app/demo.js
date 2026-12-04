// Données de démonstration, entièrement FICTIVES (aucun vrai client).
// Utilisées seulement avec « ?demo » dans l'adresse. Les dates suivent la date du jour.
function DONNEES_DEMO() {
  var a = new Date(), p = function (n) { return (n < 10 ? "0" : "") + n; };
  var AUJ = a.getFullYear() + "-" + p(a.getMonth() + 1) + "-" + p(a.getDate());
  var j = function (n) { return Logique.ajouterJours(AUJ, n); };
  var lundi = Logique.ajouterJours(AUJ, -((new Date(AUJ + "T12:00:00Z").getUTCDay() + 6) % 7));
  var s = function (n) { return Logique.ajouterJours(lundi, n); };
  var e = function (phaseId, debut, equipe, notes) { return { phaseId: phaseId, debut: debut, equipe: equipe || [], notes: notes || "" }; };
  return {
    version: 1,
    phases: Logique.phasesParDefaut(),
    projets: [
      { id: "demo-foret", nom: "Forêt sonore", client: "Musée fictif A", chef: "Léa", livraison: j(15),
        etapes: [e("discussion", j(-44), ["Léa"]), e("conception", j(-31), ["Jules"], "Premiers croquis validés."),
                 e("production", j(-10), ["Jules", "Inès"], "Ponçage des troncs, essais sonores jeudi. Bon moment pour filmer l'atelier."),
                 e("pose", j(7), ["Malo", "Jules"], "Pose sur 3 jours, accès au musée à confirmer.")],
        histoire: { intention: "Faire entendre la forêt aux enfants, par le toucher.", conception: "", duree: "durable" },
        carnet: [{ id: "n1", titre: "Interview de Jules (atelier bois)", texte: "Essences : chêne et hêtre.\nLe ponçage prend 2 jours par tronc.\nÀ filmer : le premier essai sonore jeudi.", creeLe: j(-3) }],
        canaux: { instagram: true, linkedin: false, site: false, youtube: false }, notes: "" },
      { id: "demo-cabinet", nom: "Cabinet de curiosités", client: "Muséum fictif B", chef: "Hugo", livraison: j(85),
        etapes: [e("negociation", j(-17), ["Hugo"]), e("conception", j(-2), ["Jules"]), e("preproduction", j(39)),
                 e("production", j(53)), e("pose", j(74))],
        histoire: { intention: "", conception: "", duree: "" }, canaux: { instagram: false, linkedin: false, site: false, youtube: false }, notes: "" },
      { id: "demo-port", nom: "Maquette du port", client: "Centre fictif C", chef: "Inès", livraison: j(-6),
        etapes: [e("preproduction", j(-38), ["Inès"]), e("production", j(-29), ["Jules"]), e("pose", j(-13), ["Malo"])],
        histoire: { intention: "Raconter l'histoire du port en relief.", conception: "Fraisage 3 axes, médium teinté.", duree: "éphémère" },
        canaux: { instagram: true, linkedin: true, site: false, youtube: false }, notes: "" },
      { id: "demo-atlas", nom: "Atlas des vents", client: "Musée fictif D", chef: "Malo", livraison: j(106),
        etapes: [e("discussion", j(11)), e("negociation", j(32)), e("conception", j(53)), e("production", j(81))],
        histoire: { intention: "", conception: "", duree: "" }, canaux: { instagram: false, linkedin: false, site: false, youtube: false }, notes: "" },
      { id: "demo-marees", nom: "Table des marées", client: "", chef: "", livraison: "",
        etapes: [], histoire: { intention: "", conception: "", duree: "" }, canaux: { instagram: false, linkedin: false, site: false, youtube: false }, notes: "" }
    ],
    publications: [
      { id: "pub1", date: s(0), titre: "Ponçage des troncs", projetId: "demo-foret", canaux: [{ canal: "instagram", formats: ["Story"], fait: true, url: "https://www.example.com/demo-story" }] },
      { id: "pub2", date: s(1), titre: "C'est livré !", projetId: "demo-port", canaux: [{ canal: "linkedin", formats: ["Post"], fait: true, url: "https://www.example.com/demo-linkedin" }, { canal: "instagram", formats: ["Carrousel"], fait: true }] },
      { id: "pub3", date: s(2), titre: "Coulisses atelier bois", projetId: null, canaux: [{ canal: "instagram", formats: ["Reel"], fait: false }] },
      { id: "pub4", date: s(3), titre: "Essais sonores", projetId: "demo-foret", canaux: [{ canal: "instagram", formats: ["Story", "Reel"], fait: false }, { canal: "youtube", formats: ["Short"], fait: false }] },
      { id: "pub5", date: s(4), titre: "Le port en relief : le film", projetId: "demo-port", canaux: [{ canal: "youtube", formats: ["Vidéo longue"], fait: false }, { canal: "site", formats: ["Article"], fait: false }, { canal: "linkedin", formats: ["Vidéo"], fait: false }] },
      { id: "pub6", date: j(12), titre: "Pose de la forêt", projetId: "demo-foret", canaux: [{ canal: "linkedin", formats: ["Carrousel (document)"], fait: false }] }
    ],
    idees: [
      { id: "id1", texte: "Timelapse de la pose de la forêt", projetId: "demo-foret", creeLe: AUJ },
      { id: "id2", texte: "Portrait d'un membre de l'atelier par mois", projetId: null, creeLe: AUJ },
      { id: "id3", texte: "Avant / après du cabinet", projetId: "demo-cabinet", creeLe: AUJ }
    ],
    reglages: { lecture: "normale", rangement: { tri: "statut", masquerLivres: false } }
  };
}
