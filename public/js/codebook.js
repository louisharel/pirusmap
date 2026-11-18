// Dictionnaire des variables PIRUS gardées (en-têtes VERTS et JAUNES du fichier Excel).
// Libellés traduits du codebook officiel PIRUS V5 (START, février 2025).
// Les colonnes à en-tête ROUGE ne sont ni chargées ni décrites ici.

const INCONNU = { "-99": "Inconnu", "-88": "Sans objet" };
const NON_OUI = { 0: "Non", 1: "Oui" };

// type : "cat" (codes), "multi" (plusieurs colonnes, mêmes codes), "num" (nombre), "texte" (valeur libre)
export const THEMES = [
  {
    id: "activite", titre: "Activité et conséquences",
    variables: [
      { col: "Violent", libelle: "Violent", type: "cat", codes: NON_OUI,
        aide: "A participé à une action ayant fait, ou visant à faire, des victimes (ou inculpé de complot pour tuer/blesser)." },
      { cols: ["Plot_Target1", "Plot_Target2", "Plot_Target3"], libelle: "Cible du projet violent (jusqu'à 3)", type: "multi", codes: {
        1: "Entreprises", 2: "Gouvernement (général)", 3: "Police", 4: "Armée", 5: "Lié à l'avortement",
        6: "Aéroports et avions", 7: "Gouvernement (diplomatique)", 8: "Établissement d'enseignement",
        9: "Eau ou alimentation", 10: "Journalistes et médias", 11: "Maritime", 12: "ONG", 13: "Autre (ambulances, pompiers…)",
        14: "Particuliers et biens privés", 15: "Figures / lieux religieux", 16: "Télécommunications",
        17: "Terroristes / milices non étatiques", 18: "Touristes", 19: "Transports", 20: "Services publics (eau, énergie)",
        "-88": "Pas de projet violent" } },
      { col: "Extent_Plot", libelle: "Avancement du projet", type: "cat", codes: {
        0: "Pas de projet", 1: "Projet vague (idées, menaces)", 2: "Tentative d'acquisition de matériel",
        3: "Matériel acquis et détenu", 4: "Exécution tentée, échouée", 5: "Exécution réussie" } },
      { col: "Attack_Preparation", libelle: "Préparation de l'attaque", type: "cat", codes: {
        0: "Aucune", 1: "Préparation modérée", 2: "Préparation poussée", 3: "Code 3 (hors codebook)" } },
      { col: "Changing_Target", libelle: "Cible modifiée en cours de projet", type: "cat", codes: NON_OUI },
      { col: "Anticp_Fatals_Targ", libelle: "Nombre de morts envisagé", type: "cat", codes: {
        0: "Aucun", 1: "Quelques-uns (1 à 20)", 2: "Beaucoup (plus de 20)", 3: "Massif (plus de 100)" } },
      { col: "Internet_Use_Plot", libelle: "Internet utilisé pour préparer le projet", type: "cat", codes: NON_OUI },
      { col: "Primary_Event_Mass_Casualty_Incident", libelle: "Incident de masse visé (≥ 4 victimes)", type: "cat", codes: NON_OUI,
        aide: "Codé par PIRUS de 1990 à 2021 seulement ; vide = non codé." },
      { col: "Primary_Event_Mass_Casualty_Incident_Type", libelle: "Incident de masse : issue", type: "cat", codes: { 0: "Visé / échoué", 1: "Réussi" } },
      { col: "Primary_Event_Mass_Casualty_Incident_Killed", libelle: "Incident de masse : ≥ 4 morts", type: "cat", codes: NON_OUI },
      { col: "Foreign_Fighter", libelle: "Combattant étranger (départ pour rejoindre une organisation)", type: "cat", codes: NON_OUI },
      { col: "Criminal_Severity", libelle: "Gravité maximale des actes", type: "cat", codes: {
        0: "Non criminel", 1: "Complicité après les faits (fausses déclarations…)", 2: "Manifestation illégale / intrusion",
        3: "Délit financier / vandalisme", 4: "Recrutement / incitation", 5: "Entraînement, soutien matériel, détention illégale",
        6: "Menaces (délit mineur)", 7: "Complot pour tuer ou blesser", 8: "Menaces (crime)",
        9: "Violence contre des biens / incendie", 10: "Violence contre des personnes / vol à main armée" } },
      { col: "Criminal_Charges", libelle: "Type d'inculpation", type: "cat", codes: { 1: "Délit (misdemeanor)", 2: "Crime (felony)", 4: "Code 4 (hors codebook)", 8: "Code 8 (hors codebook)" } },
      { col: "Indict_Arrest", libelle: "Arrestation / inculpation", type: "cat", codes: {
        1: "Arrêté seulement", 2: "Arrêté, inculpation inconnue", 3: "Inculpé seulement", 4: "Inculpé et arrêté" } },
      { col: "Current_Status", libelle: "Situation actuelle", type: "cat", codes: {
        1: "En liberté (non recherché)", 2: "En liberté (recherché)", 3: "Arrêté, en attente de procès", 4: "Condamné",
        5: "Acquitté", 6: "Décédé (cause naturelle)", 7: "Décédé (suicide)", 8: "Tué par les forces de l'ordre / l'armée",
        9: "Tué par un adversaire" } },
    ],
  },
  {
    id: "groupe", titre: "Groupe et recrutement",
    variables: [
      { col: "Group_Membership", libelle: "Appartenance à un groupe", type: "cat", codes: {
        0: "Aucun groupe", 1: "Mouvement politique / militant légal", 2: "Groupe informel d'extrémistes (cellule)",
        3: "Organisation ou mouvement extrémiste formel" } },
      { col: "Role_Group", libelle: "Rôle dans le groupe", type: "cat", codes: { 1: "Associé lointain", 2: "Suiveur", 3: "Leader" } },
      { col: "Length_Group", libelle: "Durée d'appartenance au groupe (mois)", type: "num", unite: "mois" },
      { col: "Actively_Recruited", libelle: "Recruté activement", type: "cat", codes: NON_OUI },
      { cols: ["Recruiter1", "Recruiter2", "Recruiter3"], libelle: "Recruteur (jusqu'à 3)", type: "multi", codes: {
        1: "Membre d'un groupe terroriste / extrémiste violent", 2: "Membre de la famille", 3: "Ami", 4: "Autre", "-88": "Pas recruté" } },
      { col: "Actively_Connect", libelle: "A cherché lui-même à rejoindre un groupe", type: "cat", codes: {
        0: "Non", 1: "Oui, avant les actes radicaux", 2: "Oui, après les actes radicaux" } },
      { col: "Group_Competition", libelle: "Rivalités dans / entre groupes", type: "cat", codes: NON_OUI },
    ],
  },
  {
    id: "ideologie", titre: "Idéologie",
    variables: [
      { col: "Radicalization_Islamist", libelle: "Islamiste / djihadiste", type: "cat", codes: NON_OUI },
      { col: "Radicalization_Far_Right", libelle: "Extrême droite", type: "cat", codes: NON_OUI },
      { col: "Radicalization_Far_Left", libelle: "Extrême gauche", type: "cat", codes: NON_OUI },
      { col: "Radicalization_Single_Issue", libelle: "Cause unique", type: "cat", codes: NON_OUI },
      { cols: ["Ideological_Sub_Category1", "Ideological_Sub_Category2"], libelle: "Sous-catégorie idéologique (jusqu'à 2)", type: "multi", codes: {
        1: "Milices / droit aux armes", 2: "Suprémacisme blanc / KKK / néonazi", 3: "Xénophobe / anti-immigration",
        4: "Anti-gouvernement / citoyens souverains", 5: "Christian Identity", 6: "Droits des animaux / environnement",
        7: "Nouvelle gauche (années 1960, anti-Vietnam)", 8: "Nationalisme / séparatisme noir", 9: "Anticapitaliste / communiste / anti-impérialiste",
        10: "Anarchiste", 11: "Islamiste", 12: "Indépendantisme portoricain", 13: "IRA (Armée républicaine irlandaise)",
        14: "Secte / idiosyncratique", 15: "Anti-avortement", 16: "Jewish Defense League", 17: "Anti-LGBTQ", 18: "Autre",
        19: "Suprémacisme masculin / incel", 20: "Citoyens souverains maures", 21: "Extrémiste pro-Trump", 22: "Extrémiste anti-Trump",
        23: "Anti-forces de l'ordre", 24: "Pro-choix" } },
      { col: "Other_Ideologies", libelle: "A adhéré à une autre idéologie auparavant", type: "cat", codes: NON_OUI },
    ],
  },
  {
    id: "radicalisation", titre: "Radicalisation",
    variables: [
      { col: "Internet_Radicalization", libelle: "Rôle d'Internet", type: "cat", codes: {
        0: "Aucun rôle connu", 1: "Un rôle, pas le principal", 2: "Moyen principal", "-88": "Sans objet (avant 1995)" } },
      { col: "Social_Media", libelle: "Rôle des réseaux sociaux", type: "cat", codes: {
        0: "Non", 1: "Un rôle, pas le principal", 2: "Moyen principal", "-88": "Sans objet (avant 2005)" } },
      { col: "Media_Radicalization", libelle: "Rôle des autres médias (livres, TV, radio…)", type: "cat", codes: {
        0: "Aucun rôle connu", 1: "Un rôle, pas le principal", 2: "Moyen principal" } },
      { col: "Rad_duration", libelle: "Durée de la radicalisation", type: "cat", codes: {
        1: "Courte (moins d'un an)", 2: "Moyenne (1 à 5 ans)", 3: "Longue (plus de 5 ans)" } },
      { col: "Radical_Behaviors", libelle: "Degré maximal des comportements", type: "cat", codes: {
        0: "Aucun comportement radical", 1: "Fréquente des radicaux", 2: "Change de mode de vie", 3: "Cherche à convertir",
        4: "S'éloigne de ses proches", 5: "Militantisme légal", 6: "Soutien matériel / financier", 7: "Soutien logistique",
        8: "Cherche un entraînement opérationnel", 9: "Action sans intention de victimes", 10: "Action visant des victimes" } },
      { col: "Radical_Beliefs", libelle: "Degré maximal des croyances", type: "cat", codes: {
        0: "Idéologie sans version radicale", 1: "Exposition à l'idéologie radicale", 2: "Cherche à s'informer",
        3: "Connaît toute la doctrine", 4: "Partage beaucoup de croyances", 5: "Engagement profond" } },
      { col: "Radicalization_Sequence", libelle: "Ordre de la radicalisation", type: "cat", codes: {
        0: "Code 0 (hors codebook)", 1: "Croyances avant comportements", 2: "Comportements avant croyances", 3: "En même temps" } },
      { col: "Event_Influence1", libelle: "Événement déclencheur ou accélérateur", type: "cat", codes: {
        0: "Aucun", 1: "Attentats du 11 septembre", 2: "Guerre du Vietnam", 3: "Guerre froide", 4: "Première guerre du Golfe",
        5: "Guerres d'Afghanistan / d'Irak", 6: "Ruby Ridge / Waco", 7: "Printemps arabe / guerre en Syrie", 8: "Autre",
        9: "Rassemblement de Charlottesville", 10: "Mort de George Floyd et manifestations", 11: "Présidentielle 2016",
        12: "Pandémie de Covid-19", 13: "Présidentielle 2020" } },
      { col: "US_Govt_Leader", libelle: "Liée à des actions du gouvernement / dirigeants américains", type: "cat", codes: NON_OUI },
      { col: "Foreign_Govt_Leader", libelle: "Liée à des actions d'un gouvernement étranger", type: "cat", codes: NON_OUI },
      { col: "Angry_US", libelle: "Colère contre la société américaine", type: "cat", codes: NON_OUI },
      { col: "Group_Grievance", libelle: "S'identifie à un groupe jugé menacé", type: "cat", codes: {
        0: "Non", 1: "Oui, sans lien personnel", 2: "Oui, par un lien personnel", 3: "Oui, par expérience directe" } },
      { col: "Radicalization_Place", libelle: "Lieu lié à la radicalisation", type: "cat", codes: {
        0: "Aucun", 1: "Lieu de culte", 2: "Établissement d'enseignement", 3: "Club social" } },
      { col: "Prison_Radicalize", libelle: "Rôle de la prison", type: "cat", codes: {
        0: "Non (radicalisé avant la prison)", 1: "Oui, radicalisation commencée avant", 2: "Oui, maximum atteint après la prison",
        3: "Oui, commencée et aboutie en prison", "-88": "Jamais allé en prison" } },
      { col: "External_Rad", libelle: "Radicalisation en partie hors des États-Unis", type: "cat", codes: NON_OUI },
      { col: "Itinerant", libelle: "A vécu dans plusieurs lieux (> 1 mois)", type: "cat", codes: NON_OUI },
    ],
  },
  {
    id: "demographie", titre: "Démographie",
    variables: [
      { col: "Sex", libelle: "Sexe", type: "cat", codes: { 1: "Femme", 2: "Homme" } },
      { col: "Age", libelle: "Âge au moment des faits", type: "num", unite: "ans" },
      { col: "Broad_Ethnicity", libelle: "Origine ethnique", type: "cat", codes: {
        1: "Hispanique / latino", 2: "Noir / afro-américain", 3: "Blanc", 4: "Moyen-Orient / Afrique du Nord",
        5: "Amérindien", 6: "Asiatique (dont Iran, Afghanistan, Pakistan)", 7: "Autre" } },
      { col: "Marital_Status", libelle: "Situation familiale", type: "cat", codes: {
        1: "Célibataire", 2: "Marié", 3: "Divorcé ou séparé", 4: "Veuf" } },
      { col: "Children", libelle: "Nombre d'enfants", type: "num", unite: "enfants" },
      { col: "Religious_Background", libelle: "Religion d'origine", type: "cat", codes: {
        1: "Islam sunnite", 2: "Islam chiite", 3: "Islam soufi", 4: "Autre islam", 5: "Islam (non précisé)",
        6: "Protestantisme évangélique", 7: "Protestantisme historique", 8: "Catholicisme", 9: "Christianisme orthodoxe",
        10: "Autre christianisme", 11: "Christianisme (non précisé)", 12: "Judaïsme", 13: "Bouddhisme", 14: "Hindouisme",
        15: "Nouvelle religion", 16: "Agnostique", 17: "Athée", 18: "Autre" } },
      { col: "Convert", libelle: "Converti", type: "cat", codes: {
        0: "Non", 1: "Oui, avant la radicalisation", 2: "Oui, pendant", 3: "Oui, après" } },
      { col: "Reawakening", libelle: "Renouveau religieux", type: "cat", codes: {
        0: "Non", 1: "Oui, avant la radicalisation", 2: "Oui, pendant", 3: "Oui, après" } },
      { col: "Residency_Status", libelle: "Statut de résidence", type: "cat", codes: {
        1: "Citoyen de naissance", 2: "Naturalisé", 3: "Résident permanent", 4: "Résident temporaire", 5: "Sans papiers" } },
      { col: "Immigrant_Generation", libelle: "Génération d'immigration", type: "cat", codes: {
        0: "3e génération ou plus", 1: "1re génération", 2: "2e génération" } },
      { col: "Time_US_Months", libelle: "Temps passé aux États-Unis", type: "num", unite: "mois" },
      { col: "Citizenship", libelle: "Nationalité", type: "texte" },
      { col: "Nativity", libelle: "Pays de naissance", type: "texte" },
      { col: "Immigrant_Source", libelle: "Pays d'origine (immigrés)", type: "texte", ignorer: [-88] },
    ],
  },
  {
    id: "socio", titre: "Situation socio-économique",
    variables: [
      { col: "Education", libelle: "Niveau d'études", type: "cat", codes: {
        1: "Pas de lycée", 2: "Lycée non terminé", 3: "Diplôme de fin de lycée", 4: "Université non terminée",
        5: "Licence (college degree)", 6: "Formation professionnelle non terminée", 7: "Diplôme professionnel",
        8: "Master non terminé", 9: "Master", 10: "Doctorat non terminé", 11: "Doctorat / diplôme professionnel supérieur" } },
      { col: "Student", libelle: "Étudiant pendant la radicalisation", type: "cat", codes: NON_OUI },
      { col: "Employment_Status", libelle: "Emploi au moment des faits", type: "cat", codes: {
        1: "Salarié", 2: "Indépendant", 3: "Chômeur cherchant un emploi", 4: "Sans emploi, n'en cherche pas", 5: "Étudiant", 6: "Retraité" } },
      { col: "Work_History", libelle: "Parcours professionnel", type: "cat", codes: {
        1: "Chômage de longue durée", 2: "Sous-emploi", 3: "Emplois successifs", 4: "Emploi stable" } },
      { col: "Military", libelle: "A servi dans l'armée américaine", type: "cat", codes: NON_OUI },
      { col: "Military_Status_Arrest", libelle: "En service lors des faits", type: "cat", codes: { 0: "Pas en service", 1: "En service" } },
      { col: "Foreign_Military", libelle: "A servi dans une armée étrangère", type: "cat", codes: NON_OUI },
      { col: "Social_Stratum_Childhood", libelle: "Milieu social (enfance)", type: "cat", codes: { 1: "Modeste", 2: "Moyen", 3: "Aisé" } },
      { col: "Social_Stratum_Adulthood", libelle: "Milieu social (adulte)", type: "cat", codes: { 1: "Modeste", 2: "Moyen", 3: "Aisé", "-88": "Mineur lors des faits" } },
    ],
  },
  {
    id: "personnel", titre: "Parcours personnel",
    variables: [
      { col: "Psychological", libelle: "Troubles psychiques", type: "cat", codes: {
        0: "Non", 1: "Oui, selon la rumeur publique", 2: "Oui, diagnostic professionnel" } },
      { col: "Alcohol_Drug", libelle: "Abus d'alcool ou de drogue", type: "cat", codes: NON_OUI },
      { col: "Abuse_Child", libelle: "Maltraité enfant", type: "cat", codes: {
        0: "Non", 1: "Oui, hors famille", 2: "Oui, par la famille", 3: "Oui, famille et hors famille" } },
      { col: "Abuse_Adult", libelle: "Maltraité adulte", type: "cat", codes: {
        0: "Non", 1: "Oui, hors famille", 2: "Oui, par la famille", 3: "Oui, famille et hors famille", "-88": "Mineur lors des faits" } },
      { col: "Abuse_Type1", libelle: "Type de maltraitance (principal)", type: "cat", codes: {
        1: "Sexuelle", 2: "Autre violence physique", 3: "Psychologique", "-88": "Pas de maltraitance" } },
      { col: "Trauma", libelle: "Traumatisme avant la radicalisation", type: "cat", codes: {
        0: "Non", 1: "Oui, moment inconnu", 2: "Oui, longtemps avant", 3: "Oui, peu avant" } },
      { col: "Radical_Friend", libelle: "Ami proche radical", type: "cat", codes: {
        0: "Non", 1: "Oui, activités légales", 2: "Oui, illégales non violentes", 3: "Oui, violence extrémiste" } },
      { col: "Radical_Family", libelle: "Membre de la famille radical", type: "cat", codes: {
        0: "Non", 1: "Oui, activités légales", 2: "Oui, illégales non violentes", 3: "Oui, violence extrémiste" } },
      { col: "Radical_Signif_Other", libelle: "Conjoint radical", type: "cat", codes: {
        0: "Non (ou pas de conjoint)", 1: "Oui, activités légales", 2: "Oui, illégales non violentes", 3: "Oui, violence extrémiste" } },
    ],
  },
  {
    id: "criminel", titre: "Antécédents criminels",
    variables: [
      { col: "Previous_Criminal_Activity", libelle: "Délinquance avant la radicalisation", type: "cat", codes: {
        0: "Aucune", 1: "Délits mineurs non violents", 2: "Délits graves non violents", 3: "Crime violent" } },
      { col: "Previous_Criminal_Activity_Type1", libelle: "Type d'antécédent (principal)", type: "cat", codes: {
        1: "Homicide", 2: "Viol", 3: "Vol avec violence", 4: "Agression aggravée", 5: "Cambriolage", 6: "Vol simple",
        7: "Vol de véhicule", 8: "Incendie criminel", 9: "Agression simple", 10: "Fraude", 11: "Faux", 12: "Détournement",
        13: "Conduite en état d'ivresse", 14: "Prostitution", 15: "Vandalisme", 16: "Trafic de drogue", 17: "Violation de conditionnelle",
        18: "Arme à feu illégale", 19: "Violences conjugales", 20: "Autre", "-88": "Aucun antécédent" } },
      { col: "Previous_Criminal_Activity_Age", libelle: "Âge du premier délit", type: "cat", codes: {
        1: "Moins de 18 ans", 2: "18–24 ans", 3: "25–34 ans", 4: "35–44 ans", 5: "45 ans et plus", "-88": "Aucun antécédent" } },
      { col: "Gang", libelle: "Gang ou crime organisé", type: "cat", codes: {
        0: "Non", 1: "Gang de rue", 2: "Crime organisé", 3: "Les deux" } },
      { col: "Gang_Age_Joined", libelle: "Âge d'entrée dans le gang", type: "cat", codes: {
        1: "Petite enfance (≤ 8 ans)", 2: "Enfance (8–12)", 3: "Adolescence (13–19)", 4: "Jeune adulte (20–39)",
        5: "Adulte", 6: "65 ans et plus", "-88": "Pas de gang" } },
    ],
  },
  {
    id: "reseau", titre: "Réseau (SoNAR)",
    variables: [
      { col: "Lone_Offender", libelle: "Acteur isolé", type: "cat", codes: NON_OUI,
        aide: "A agi seul, sans contact connu avec d'autres extrémistes américains." },
      { col: "Clique", libelle: "Membre d'une clique isolée", type: "cat", codes: NON_OUI },
      { col: "Degree_Centrality", libelle: "Nombre de liens (degré)", type: "num", unite: "liens" },
      { col: "Component_Density", libelle: "Densité du réseau", type: "num", ignorer: [-88], decimales: 3 },
      { col: "Betweenness_Centrality", libelle: "Intermédiarité", type: "num", decimales: 4 },
      { col: "Closeness_Centrality", libelle: "Proximité", type: "num", decimales: 3 },
      { col: "Component_ID", libelle: "Réseaux distincts", type: "composante" },
    ],
  },
  {
    id: "lieux", titre: "Lieux",
    variables: [
      { col: "Loc_Plot_City1", libelle: "Ville de l'activité", type: "texte" },
      { col: "Loc_Plot_State2", libelle: "Second état de l'activité", type: "texte", etat: true },
      { col: "Loc_Plot_City2", libelle: "Seconde ville de l'activité", type: "texte" },
      { col: "Loc_Habitation_City1", libelle: "Ville d'habitation", type: "texte" },
      { col: "Loc_Habitation_State2", libelle: "Second état d'habitation", type: "texte", etat: true },
      { col: "Loc_Habitation_City2", libelle: "Seconde ville d'habitation", type: "texte" },
    ],
  },
];

export function libelleCode(variable, code) {
  if (code === null || code === undefined) return "Non renseigné";
  const k = String(code);
  if (variable.codes && k in variable.codes) return variable.codes[k];
  if (k in INCONNU) return INCONNU[k];
  return "Code " + k;
}

// Indicateurs : critères oui/non calculés pour chaque individu.
// Ils servent à colorier la carte, aux courbes des fiches et au calcul de similarité.
const v = (r, c) => r[c];
export const INDICATEURS = [
  { id: "violent", libelle: "Violents", court: "Violents", test: r => v(r, "Violent") === 1 },
  { id: "islamiste", libelle: "Idéologie islamiste", court: "Islamistes", test: r => v(r, "Radicalization_Islamist") === 1 },
  { id: "droite", libelle: "Idéologie d'extrême droite", court: "Extrême droite", test: r => v(r, "Radicalization_Far_Right") === 1 },
  { id: "gauche", libelle: "Idéologie d'extrême gauche", court: "Extrême gauche", test: r => v(r, "Radicalization_Far_Left") === 1 },
  { id: "unique", libelle: "Cause unique", court: "Cause unique", test: r => v(r, "Radicalization_Single_Issue") === 1 },
  { id: "reussi", libelle: "Projet exécuté avec succès", court: "Projets réussis", test: r => v(r, "Extent_Plot") === 5 },
  { id: "masse", libelle: "Incident de masse visé", court: "Incidents de masse", test: r => v(r, "Primary_Event_Mass_Casualty_Incident") === 1 },
  { id: "etranger", libelle: "Combattant étranger", court: "Combattants étrangers", test: r => v(r, "Foreign_Fighter") === 1 },
  { id: "isole", libelle: "Acteur isolé", court: "Acteurs isolés", test: r => v(r, "Lone_Offender") === 1 },
  { id: "organisation", libelle: "Membre d'une organisation formelle", court: "Organisation formelle", test: r => v(r, "Group_Membership") === 3 },
  { id: "internet", libelle: "Internet a joué un rôle", court: "Rôle d'Internet", test: r => [1, 2].includes(v(r, "Internet_Radicalization")) },
  { id: "reseaux", libelle: "Réseaux sociaux ont joué un rôle", court: "Rôle des réseaux sociaux", test: r => [1, 2].includes(v(r, "Social_Media")) },
  { id: "femme", libelle: "Femmes", court: "Femmes", test: r => v(r, "Sex") === 1 },
  { id: "jeune", libelle: "Moins de 25 ans", court: "Moins de 25 ans", test: r => typeof v(r, "Age") === "number" && v(r, "Age") >= 0 && v(r, "Age") < 25 },
  { id: "militaire", libelle: "Passé dans l'armée américaine", court: "Anciens militaires", test: r => v(r, "Military") === 1 },
  { id: "antecedents", libelle: "Antécédents criminels", court: "Antécédents criminels", test: r => [1, 2, 3].includes(v(r, "Previous_Criminal_Activity")) },
  { id: "psy", libelle: "Troubles psychiques", court: "Troubles psychiques", test: r => [1, 2].includes(v(r, "Psychological")) },
  { id: "immigre", libelle: "Immigré (1re ou 2e génération)", court: "Immigrés", test: r => [1, 2].includes(v(r, "Immigrant_Generation")) },
];

export const LIEUX = {
  activite: { col: "Loc_Plot_State1", libelle: "Lieu de l'activité", court: "activité" },
  habitation: { col: "Loc_Habitation_State1", libelle: "Lieu d'habitation", court: "habitation" },
};
