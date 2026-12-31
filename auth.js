// ─── SYSTÈME DE CONNEXION 327TH ──────────────────────────────────
//
// Les comptes sont gérés par Firebase Authentication : c'est Firebase
// (Google) qui vérifie le mot de passe et l'adresse mail, pas le
// navigateur. Les droits (Gérant, Officier, Gérance administrative,
// Amirauté, grade Discord) sont vérifiés par les RÈGLES de la base
// Firebase (firebase-rules-update.json, générées depuis firebase/) :
// ce que ce fichier affiche ou cache n'est que de l'interface. Modifier
// le navigateur (localStorage, console…) ne donne AUCUN droit sur les
// données.
//
// Ce qui reste public quoi qu'il arrive : le contenu HTML des pages
// (GitHub Pages sert les fichiers à tout le monde). Ne jamais écrire
// de secret dans une page.
//
// Anciens comptes : ils n'existaient que dans le navigateur
// (localStorage « 327th_accounts »). À la première connexion avec le
// bon mot de passe, le compte est recréé dans Firebase (migration
// automatique), puis un mail de confirmation est envoyé.
//
(function () {
  'use strict';

  const KEY_ACCOUNTS = '327th_accounts';
  const KEY_SESSION   = '327th_session';
  const KEY_RESET     = '327th_reset';

  // ── Firebase Authentication ──
  // Console Firebase → ⚙ Paramètres du projet → Général → « Vos
  // applications » → application Web : copier la valeur « apiKey »
  // ci-dessous. Cette clé n'est PAS secrète (elle identifie le projet) :
  // la sécurité vient des règles de la base. Voir SECURITE.md.
  const FIREBASE_API_KEY = 'AIzaSyAVethtuaG88RZ134xSGEOXWLrxTJYQ8yE';
  const FIREBASE_PROJECT_ID = 'th-site-f3656';
  const FIREBASE_SDK_VERSION = '10.14.1';

  // ── Configuration Discord (connexion « Se connecter avec Discord ») ──
  // 1. https://discord.com/developers/applications → New Application
  // 2. Onglet OAuth2 → copier le « Client ID » ci-dessous
  // 3. Onglet OAuth2 → Redirects → ajouter l'adresse EXACTE de la page
  //    index.html du site en ligne (ex : https://exemple.github.io/site-327th/index.html)
  // Aucun secret n'est nécessaire (flux « implicite », 100 % navigateur).
  const DISCORD_CLIENT_ID = '1574055859078701056';
  const KEY_DISCORD_OAUTH = '327th_discord_oauth';
  // Adresse de retour après Discord : toujours index.html, à côté de auth.js
  // (une seule adresse à déclarer chez Discord, quelle que soit la page).
  const DISCORD_REDIRECT_URI = (function () {
    try {
      const src = (document.currentScript && document.currentScript.src) || location.href;
      return new URL('index.html', src).href;
    } catch (e) { return location.origin + '/index.html'; }
  })();
  // ── Relais Discord (webhooks protégés) ──
  // Les liens des webhooks ne sont plus dans le site : ils sont gardés en
  // secret par le relais Cloudflare (dossier discord-relay/). Mettre ici
  // l'adresse du relais une fois déployé (ex : https://327th-discord.xxx.workers.dev).
  const DISCORD_RELAY_URL = 'https://327th-discord.lucas-masure.workers.dev';

  // Grade Discord requis pour certaines pages : il faut être connecté avec
  // Discord (ou avoir lié son Discord) ET avoir ce grade sur ce serveur.
  // Les Gérants et l'accès par code Amirauté passent outre.
  const DISCORD_GUILD_ID = '733070665569140769';
  const DISCORD_REQUIRED_ROLE_ID = '734436392612134952';
  const DISCORD_ROLE_PAGES = ['recrutement.html', 'formulairerecrutement.html', 'rapport.html', 'rapportunites.html'];
  const KEY_DISCORD_TOKEN = '327th_discord_token';
  // Compte créé avec Discord sans email vérifié : adresse « discord:<id> »
  const DISCORD_EMAIL_PREFIX = 'discord:';
  function isPlaceholderEmail(email) { return String(email || '').indexOf(DISCORD_EMAIL_PREFIX) === 0; }
  const DISCORD_ICON_SVG ='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.74 19.74 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.1 13.1 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.126-.094.252-.192.372-.291a.074.074 0 0 1 .078-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.009c.12.1.246.198.373.292a.077.077 0 0 1-.006.127 12.3 12.3 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.84 19.84 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/></svg>';

  // ── Rôles ────────────────────────────────────────────────────
  // Rôles rangés dans Firebase « access/<adresse> » = { email, role, pages }
  // (les « . » de l'adresse deviennent des « , »). Seul un Gérant peut
  // les modifier, et les règles de la base vérifient le rôle à chaque
  // lecture / écriture. Seul le rôle Gérant exige en plus une adresse
  // confirmée par mail (les membres n'ont rien à valider).
  //
  // Gérant de secours : garde toujours le rôle, même si « access » est
  // vide. Doit être identique à BOOT_EMAIL dans firebase/build-rules.ps1.
  const ADMIN_EMAILS = ['lucas.masure@gmail.com'];
  const OFFICER_EMAILS = [];
  const ADMINISTRATIVE_EMAILS = [];
  const ROLE_ADMINISTRATIVE = 'Gérance administrative';

  // Pages du menu Officier / Gérant. Le Gérant peut ouvrir chacune
  // d'elles à une adresse de la Gérance administrative (cases à cocher
  // du panneau « Gérer l'Administratif ») : sur ces pages-là, elle a les
  // mêmes droits qu'un Officier. inMenu: false = case à cocher seulement,
  // sans lien dans le Menu (l'effectif est déjà dans la navigation).
  // group / desc : rubrique et courte description affichées dans le Menu.
  // restricted: true = réservée au Gérant et à l'Amirauté : un Officier
  // ou la Gérance administrative n'y a accès que si le Gérant lui a coché
  // la page (panneaux « Officiers » / « Administratif »).
  const MENU_PAGES = [
    { href: 'effectif.html',            icon: '📁', name: 'Effectif (modification)', inMenu: false },
    { href: 'reponsesrapport.html',     icon: '📝', name: 'Rapport',                  group: 'Rapports',     desc: 'Réponses aux rapports' },
    { href: 'reponsesrapports.html',    icon: '📋', name: 'Rapports sur unités',      group: 'Rapports',     desc: 'Consulter les rapports reçus' },
    { href: 'aremettre.html',           icon: '✏️', name: 'À Remettre',               group: 'Organisation', desc: 'Éléments en attente' },
    { href: 'blame.html',               icon: '⚠️', name: 'Blâme',                    group: 'Discipline',   desc: 'Émettre un blâme' },
    { href: 'gestionblame.html',        icon: '⚖️', name: 'Gestion Blâme effectif',   group: 'Discipline',   desc: 'Suivi des blâmes par membre' },
    { href: 'gestionabsence.html',      icon: '🚫', name: 'Gestion Absence',          group: 'Organisation', desc: 'Absences déclarées' },
    { href: 'planningreuhg.html',       icon: '🗓️', name: 'Planning Reu HG',          group: 'Organisation', desc: 'Réunions du haut gradé' },
    { href: 'gestionentrainement.html', icon: '🏋️', name: 'Gestion entraînement',     group: 'Organisation', desc: 'Planifier les entraînements' },
    { href: 'vote.html',                icon: '🗳️', name: 'Vote',                     group: 'Organisation', desc: 'Votes en cours' },
    { href: 'freezepromote.html',       icon: '❄️', name: 'Freeze promote',           group: 'Organisation', desc: 'Geler la promotion d’un membre', noAdmiralty: true },
    { href: 'pretestarc.html',          icon: '🎯', name: 'ARC 327th',                group: 'Pré tests',    desc: 'Pré test ARC', restricted: true },
    { href: 'pretestrc.html',           icon: '🎯', name: 'RC 327th',                 group: 'Pré tests',    desc: 'Pré test RC', restricted: true },
    { href: 'recrut7th.html',           icon: '🛡️', name: '7th Légion',               group: 'Recrutement Spécialisations', desc: 'Recrutement 7th Légion', restricted: true },
    { href: 'recrutbacta.html',         icon: '🩺', name: 'Compagnie Bacta',          group: 'Recrutement Spécialisations', desc: 'Recrutement Compagnie Bacta', restricted: true },
    { href: 'recrutk.html',             icon: '🗡️', name: 'Compagnie K',              group: 'Recrutement Spécialisations', desc: 'Recrutement Compagnie K', restricted: true }
  ].map(function (p) { p.label = p.icon + ' ' + p.name; return p; });
  const MENU_GROUPS = ['Rapports', 'Discipline', 'Organisation', 'Pré tests', 'Recrutement Spécialisations'];

  // Icônes personnalisées du Menu (et de la barre d'outils, officier.js) :
  // petites illustrations en couleur 24×24, une par page, qui montrent ce
  // que contient la page. L'emoji `icon` reste utilisé dans les textes
  // (cases à cocher de la gestion des accès…).
  // S(couleur, épaisseur) : attributs d'un trait sans remplissage.
  function S(c, w) { return ' fill="none" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"'; }
  // Étoile à 5 branches de centre (x, y) et de rayon r
  function star(x, y, r, fill) {
    let d = '';
    for (let i = 0; i < 10; i++) {
      const a = Math.PI / 5 * i - Math.PI / 2;
      const rr = i % 2 ? r * 0.42 : r;
      d += (i ? 'L' : 'M') + (x + rr * Math.cos(a)).toFixed(2) + ' ' + (y + rr * Math.sin(a)).toFixed(2);
    }
    return '<path d="' + d + 'Z" fill="' + fill + '"/>';
  }
  const MENU_ICONS = {
    // Rapport : feuille de rapport et crayon
    'reponsesrapport.html':
      '<path d="M6.5 2.5h8l4 4v14a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-17a1 1 0 0 1 1-1z" fill="#E8EEF7"/>'
      + '<path d="M14.5 2.5v3a1 1 0 0 0 1 1h3z" fill="#AEBBD0"/>'
      + '<rect x="8" y="9" width="7" height="1.3" rx=".65" fill="#4A90E2"/>'
      + '<rect x="8" y="12" width="5.5" height="1.3" rx=".65" fill="#4A90E2"/>'
      + '<rect x="8" y="15" width="3.5" height="1.3" rx=".65" fill="#4A90E2"/>'
      + '<g transform="translate(16.6 14.6) rotate(45)">'
      +   '<rect x="-1.4" y="-6" width="2.8" height="1.6" rx=".5" fill="#F06292"/>'
      +   '<rect x="-1.4" y="-4.4" width="2.8" height="7.9" fill="#F5A623"/>'
      +   '<rect x="-.35" y="-4.4" width=".7" height="7.9" fill="#FFC861"/>'
      +   '<path d="M-1.4 3.5h2.8L0 6.2z" fill="#FFD9A0"/><path d="M-.5 5.2h1L0 6.2z" fill="#37474F"/>'
      + '</g>',
    // Rapports sur unités : fiche d'un soldat, avis positif / négatif
    'reponsesrapports.html':
      '<rect x="4" y="3.5" width="16" height="18.5" rx="2" fill="#8D6E63"/>'
      + '<rect x="6" y="6" width="12" height="14" rx="1" fill="#F5F5F5"/>'
      + '<rect x="8.5" y="2" width="7" height="3.5" rx="1" fill="#B0BEC5"/>'
      + '<circle cx="9.3" cy="10" r="1.8" fill="#4A90E2"/><path d="M6.7 14.6a2.6 2.6 0 0 1 5.2 0z" fill="#4A90E2"/>'
      + '<path d="M13.2 9.9l1.2 1.2 2.2-2.4"' + S('#2ECC71', 1.6) + '/>'
      + '<path d="M13.5 13.4l2.6 2.6M16.1 13.4l-2.6 2.6"' + S('#E74C3C', 1.6) + '/>'
      + '<rect x="7.5" y="17.6" width="9" height="1.1" rx=".55" fill="#BDBDBD"/>',
    // À Remettre : médaille à remettre
    'aremettre.html':
      '<path d="M7 2h4l2.5 7.5h-4z" fill="#E74C3C"/><path d="M17 2h-4l-2.5 7.5h4z" fill="#3F7FD8"/>'
      + '<circle cx="12" cy="15" r="6" fill="#E09A10"/><circle cx="12" cy="15" r="4.6" fill="#FFD45C"/>'
      + star(12, 15.2, 3.1, '#E09A10'),
    // Blâme : panneau d'avertissement
    'blame.html':
      '<path d="M12 3 21.5 20H2.5z" fill="#FFD54F"' + ' stroke="#E53935" stroke-width="2" stroke-linejoin="round"/>'
      + '<rect x="11.1" y="9" width="1.8" height="5.6" rx=".9" fill="#3E2723"/><circle cx="12" cy="17" r="1.1" fill="#3E2723"/>',
    // Gestion Blâme effectif : fichier disciplinaire, tiroir ouvert avec
    // un dossier rouge qui dépasse
    'gestionblame.html':
      '<rect x="4.5" y="2.5" width="15" height="19" rx="1.5" fill="#455A64"/>'
      + '<rect x="6" y="4" width="12" height="5" rx=".8" fill="#78909C"/>'
      + '<rect x="10" y="6" width="4" height="1" rx=".5" fill="#CFD8DC"/>'
      + '<rect x="5" y="10" width="14" height="5" rx=".8" fill="#90A4AE"/>'
      + '<rect x="7.5" y="8.6" width="2.6" height="1.6" rx=".3" fill="#F5F0E1"/>'
      + '<rect x="11" y="8.3" width="2.6" height="1.9" rx=".3" fill="#E53935"/>'
      + '<rect x="14.4" y="8.6" width="2.6" height="1.6" rx=".3" fill="#F5F0E1"/>'
      + '<rect x="10" y="12" width="4" height="1" rx=".5" fill="#ECEFF1"/>'
      + '<rect x="6" y="16" width="12" height="4" rx=".8" fill="#78909C"/>'
      + '<rect x="10" y="17.5" width="4" height="1" rx=".5" fill="#CFD8DC"/>',
    // Gestion Absence : calendrier avec un jour d'absence
    'gestionabsence.html':
      '<rect x="3" y="4.5" width="18" height="17" rx="2" fill="#ECEFF1"/>'
      + '<path d="M3 9.5V6.5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3z" fill="#E53935"/>'
      + '<rect x="7" y="2.5" width="1.8" height="4" rx=".9" fill="#546E7A"/><rect x="15.2" y="2.5" width="1.8" height="4" rx=".9" fill="#546E7A"/>'
      + '<rect x="5.5" y="11.5" width="3.5" height="3" rx=".6" fill="#B0BEC5"/><rect x="10.25" y="11.5" width="3.5" height="3" rx=".6" fill="#B0BEC5"/>'
      + '<rect x="15" y="11.5" width="3.5" height="3" rx=".6" fill="#B0BEC5"/><rect x="5.5" y="16.3" width="3.5" height="3" rx=".6" fill="#B0BEC5"/>'
      + '<rect x="10.25" y="16.3" width="3.5" height="3" rx=".6" fill="#B0BEC5"/>'
      + '<path d="M15.3 16.1l3 3.4M18.3 16.1l-3 3.4"' + S('#E53935', 1.8) + '/>',
    // Planning Reu HG : réunion des hauts gradés autour d'une table
    'planningreuhg.html':
      '<circle cx="5.5" cy="8" r="1.9" fill="#FFCC80"/><path d="M2.5 14v-1.5a3 3 0 0 1 6 0V14z" fill="#3F51B5"/>'
      + '<circle cx="18.5" cy="8" r="1.9" fill="#FFCC80"/><path d="M15.5 14v-1.5a3 3 0 0 1 6 0V14z" fill="#3F51B5"/>'
      + '<circle cx="12" cy="6.2" r="2.1" fill="#FFCC80"/><path d="M8.6 14v-3a3.4 3.4 0 0 1 6.8 0v3z" fill="#283593"/>'
      + star(12, 11.4, 1.5, '#F5B82E')
      + '<ellipse cx="12" cy="17" rx="9" ry="3.6" fill="#6D4C41"/><ellipse cx="12" cy="16.2" rx="9" ry="3.2" fill="#A1887F"/>',
    // Gestion entraînement : haltère
    'gestionentrainement.html':
      '<rect x="5" y="11" width="14" height="2" rx="1" fill="#B0BEC5"/>'
      + '<rect x="2.5" y="8.5" width="2.8" height="7" rx="1" fill="#C62828"/><rect x="18.7" y="8.5" width="2.8" height="7" rx="1" fill="#C62828"/>'
      + '<rect x="5" y="6" width="3.2" height="12" rx="1.1" fill="#E53935"/><rect x="15.8" y="6" width="3.2" height="12" rx="1.1" fill="#E53935"/>'
      + '<rect x="5.7" y="7" width=".8" height="10" rx=".4" fill="#FF8A80"/><rect x="16.5" y="7" width=".8" height="10" rx=".4" fill="#FF8A80"/>',
    // Vote : urne et bulletin coché
    'vote.html':
      '<rect x="8.5" y="2.5" width="7" height="8" rx=".7" fill="#FFFFFF"/>'
      + '<path d="M10.2 5.7l1.3 1.3 2.4-2.6"' + S('#2ECC71', 1.6) + '/>'
      + '<path d="M3.5 11 5.5 8h13l2 3z" fill="#5C9BEF"/><rect x="8" y="9" width="8" height="1.1" rx=".55" fill="#1E3A6B"/>'
      + '<rect x="3.5" y="11" width="17" height="10" rx="1.5" fill="#3F7FD8"/>'
      + '<rect x="8.5" y="14" width="7" height="3.6" rx=".8" fill="#E3EEFD"/>',
    // Freeze promote : galons de grade bloqués par un cadenas de glace
    'freezepromote.html':
      '<path d="M3.5 11.5l5.5-4.5 5.5 4.5M3.5 16.5l5.5-4.5 5.5 4.5"' + S('#F5B82E', 2.4) + '/>'
      + '<path d="M15 14v-2a2.6 2.6 0 0 1 5.2 0v2"' + S('#B3E5FC', 1.6) + '/>'
      + '<rect x="13.8" y="14" width="7.6" height="6.5" rx="1.3" fill="#4FC3F7"/>'
      + '<circle cx="17.6" cy="16.6" r=".9" fill="#01579B"/><rect x="17.2" y="16.8" width=".8" height="2" fill="#01579B"/>',
    // ARC 327th : casque ARC (blanc et jaune, télémètre)
    'pretestarc.html':
      '<path d="M5 11.5a7 7 0 0 1 14 0V17l-2.2 3.5h-3L13 19h-2l-.8 1.5h-3L5 17z" fill="#ECEFF1"/>'
      + '<path d="M10.6 4.65a7 7 0 0 1 2.8 0V9h-2.8z" fill="#F5B82E"/>'
      + '<path d="M6.8 10.4h10.4v2.5h-3.8v4.7h-2.8v-4.7H6.8z" fill="#1B1B1B"/>'
      + '<rect x="18.7" y="5.2" width="1.3" height="7" rx=".6" fill="#78909C"/><rect x="18.1" y="4" width="2.5" height="1.7" rx=".5" fill="#F5B82E"/>',
    // RC 327th : casque de Commando (gris, anguleux)
    'pretestrc.html':
      '<path d="M5 9.5 8 4.5h8l3 5v8l-3 3H8l-3-3z" fill="#8D9BA6"/>'
      + '<path d="M9 5.9h6l.8 1.6H8.2z" fill="#F5B82E"/>'
      + '<path d="M7 9.5h10v2.6h-3.6v5.4h-2.8v-5.4H7z" fill="#1B1B1B"/>'
      + '<circle cx="8.6" cy="16.6" r=".9" fill="#5D6D78"/><circle cx="15.4" cy="16.6" r=".9" fill="#5D6D78"/>'
      + '<path d="M10.5 19.3h3"' + S('#5D6D78', 1) + '/>',
    // 7th Légion (armement lourd) : canon rotatif Z-6 en diagonale, bouche
    // vers le haut à gauche. Dessiné à l'horizontale autour de (0, 0) puis
    // tourné de 45° : canons et bobine orange, colliers, corps arrière
    // percé, culasse et poignée de transport.
    'recrut7th.html':
      '<g transform="translate(12 12) rotate(45)">'
      // Rail supérieur et guidon
      + '<rect x="-9.5" y="-4" width="10" height=".9" fill="#546E7A"/>'
      + '<path d="M-10.2-3.1-9.6-5h1.3l-.3 1.9z" fill="#455A64"/>'
      // Bobine orange entre les canons
      + '<rect x="-8" y="-2.2" width="8.5" height="4.4" fill="#7A4A1E"/>'
      + [-7.4, -6.5, -5.6, -4.7, -3.8, -2.9, -2, -1.1, -.2].map(function (x) {
        return '<rect x="' + x + '" y="-2.2" width=".5" height="4.4" fill="#E0963F"/>';
      }).join('')
      // Canons (haut, milieu, bas) avec reflet et embouts
      + [-2.7, -.6, 1.5].map(function (y) {
        return '<rect x="-11.2" y="' + y + '" width="11.6" height="1.2" rx=".5" fill="#90A4AE"/>'
          + '<rect x="-10.8" y="' + y + '" width="11" height=".35" fill="#ECEFF1" fill-opacity=".55"/>'
          + '<rect x="-12" y="' + (y + .07) + '" width="1" height="1.05" rx=".3" fill="#37474F"/>';
      }).join('')
      // Plaque avant et colliers
      + '<rect x="-10.4" y="-3.1" width=".8" height="6.2" rx=".3" fill="#607D8B"/>'
      + '<rect x="-6.6" y="-3.4" width="1" height="6.8" rx=".45" fill="#455A64"/>'
      + '<rect x=".2" y="-3.7" width="1.4" height="7.4" rx=".6" fill="#546E7A"/>'
      // Corps arrière percé, bobine visible et culasse
      + '<rect x="1.5" y="-3" width="8" height="6" rx="1.1" fill="#607D8B"/>'
      + '<rect x="1.5" y="-3" width="8" height=".5" rx=".25" fill="#90A4AE"/>'
      + [3, 4.4, 5.8, 7.2].map(function (x) {
        return '<circle cx="' + x + '" cy="-.9" r=".4" fill="#263238"/><circle cx="' + x + '" cy=".9" r=".4" fill="#263238"/>';
      }).join('')
      + '<rect x="8" y="-2.6" width=".9" height="5.2" fill="#E0963F"/>'
      + '<rect x="9.4" y="-2.5" width="2.4" height="5" rx="1" fill="#455A64"/>'
      + '<rect x="11.6" y="-1.2" width=".6" height="2.4" rx=".2" fill="#37474F"/>'
      // Poignée de transport
      + '<path d="M3-3V-5.6h4.8V-3"' + S('#455A64', 1.1) + '/>'
      + '<rect x="3.6" y="-6.3" width="3.6" height=".95" rx=".47" fill="#37474F"/>'
      + '</g>',
    // Compagnie Bacta (soins) : cœur, ligne de pouls et croix bacta
    'recrutbacta.html':
      '<path d="M12 20.5S3 15 3 9.2A4.7 4.7 0 0 1 12 7a4.7 4.7 0 0 1 9 2.2C21 15 12 20.5 12 20.5z" fill="#E53935"/>'
      + '<path d="M3.8 12.5h4l1.5-3 2.5 6 2-4.5 1.2 1.5h5"' + S('#FFFFFF', 1.6) + '/>'
      + '<circle cx="18.5" cy="18" r="3.4" fill="#26C6DA" stroke="#14141f" stroke-width="1"/>'
      + '<path d="M18.5 16.2v3.6M16.7 18h3.6"' + S('#FFFFFF', 1.4) + '/>',
    // Compagnie K (sniper) : vue dans la lunette de visée
    'recrutk.html':
      '<circle cx="12" cy="12" r="9.5" fill="#263238" stroke="#F5B82E" stroke-width="1.3"/>'
      + '<circle cx="12" cy="12" r="7.6" fill="#1B3A4B"/>'
      + '<path d="M7.2 8.4a6 6 0 0 1 3.6-2.6"' + S('#4FC3F7', 1) + ' opacity=".8"/>'
      + '<path d="M12 4.4v5.4M12 14.2v5.4M4.4 12h5.4M14.2 12h5.4"' + S('#E53935', 1.2) + '/>'
      + '<circle cx="12" cy="7" r=".5" fill="#E53935"/><circle cx="12" cy="17" r=".5" fill="#E53935"/>'
      + '<circle cx="7" cy="12" r=".5" fill="#E53935"/><circle cx="17" cy="12" r=".5" fill="#E53935"/>'
      + '<circle cx="12" cy="12" r=".9" fill="#E53935"/>'
  };
  function menuIconSvg(p) {
    const d = MENU_ICONS[p.href];
    if (!d) return p.icon;
    return '<svg class="menu-svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + d + '</svg>';
  }

  // Accès d'un rôle à une page du Menu Officier / Gérant
  function canOpenMenuPage(p, role) {
    if (role === 'Gérant') return true;
    if (role === 'Amirauté') return !p.noAdmiralty;
    if (role === 'Officier') return !p.restricted || getSessionPages().indexOf(p.href) !== -1;
    if (role === ROLE_ADMINISTRATIVE) return getSessionPages().indexOf(p.href) !== -1;
    return false;
  }

  function currentPageFile() {
    try { return decodeURIComponent(location.pathname.split('/').pop() || 'index.html'); }
    catch (e) { return location.pathname.split('/').pop(); }
  }

  // ── Base Firebase (Realtime Database) ────────────────────────
  const FIREBASE_DB_URL = 'https://th-site-f3656-default-rtdb.europe-west1.firebasedatabase.app';

  function isFirebaseConfigured() {
    return !!FIREBASE_DB_URL && FIREBASE_DB_URL.indexOf('REMPLACER') !== 0;
  }

  function isAuthConfigured() {
    return !!FIREBASE_API_KEY && FIREBASE_API_KEY.indexOf('REMPLACER') !== 0;
  }

  // ── Firebase Authentication : chargement et compte connecté ──
  // fbAuth : objet firebase.auth() une fois chargé (null sinon).
  // authReady : résolu au premier état connu (connecté ou non), pour
  // que les lectures de la base partent avec le bon jeton.
  let fbAuth = null;
  let authReadyResolve;
  const authReady = new Promise(function (resolve) { authReadyResolve = resolve; });
  let authReadyDone = false;
  function markAuthReady() {
    if (authReadyDone) return;
    authReadyDone = true;
    authReadyResolve();
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = function () { reject(new Error('Chargement impossible : ' + src)); };
      document.head.appendChild(s);
    });
  }

  function currentUser() { return fbAuth ? fbAuth.currentUser : null; }

  // Jeton d'identité Firebase du compte connecté (null si personne).
  // Le SDK le renouvelle tout seul avant son expiration (1 h).
  async function getIdToken(forceRefresh) {
    await authReady;
    const u = currentUser();
    if (!u) return null;
    try { return await u.getIdToken(!!forceRefresh); } catch (e) { return null; }
  }

  // Adresse REST d'un chemin de la base, avec le jeton si connecté
  async function dbUrl(path, extraQuery) {
    const token = await getIdToken(false);
    const params = new URLSearchParams(extraQuery || {});
    if (token) params.set('auth', token);
    const qs = params.toString();
    return FIREBASE_DB_URL + '/' + String(path).replace(/^\/+/, '') + '.json' + (qs ? '?' + qs : '');
  }

  async function dbFetch(path, method, body) {
    const opts = { method: method || 'GET', cache: 'no-store' };
    if (body !== undefined) {
      opts.headers = { 'Content-Type': 'application/json' };
      opts.body = JSON.stringify(body);
    }
    return fetch(await dbUrl(path), opts);
  }

  // Lecture : null si absent, refusé (401) ou réseau indisponible
  function dbGet(path) {
    if (!isFirebaseConfigured()) return Promise.resolve(null);
    return dbFetch(path).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }

  function dbWrite(path, method, value) {
    if (!isFirebaseConfigured()) {
      return Promise.reject(new Error("La synchronisation n'est pas encore configurée sur ce site. Contactez un administrateur."));
    }
    return dbFetch(path, method, value).then(function (r) {
      if (r.status === 401) throw new Error('Accès refusé : votre rôle ne permet pas cette modification (ou votre session a expiré : reconnectez-vous).');
      if (!r.ok) throw new Error('Erreur de synchronisation (' + r.status + '). Réessayez.');
      return value;
    });
  }
  function dbPut(path, value) { return dbWrite(path, 'PUT', value); }
  function dbPatch(path, fields) { return dbWrite(path, 'PATCH', fields); }

  // ── API publique minimale exposée aux pages ─────────────────
  // Permet à une page (ex: 327mois.html) de lire/écrire dans la même
  // base Firebase que le reste du site, et de réagir au mode
  // modification / à l'ouverture du menu Gérant, sans dupliquer la
  // config Firebase ni le système d'auth dans chaque page.
  window.site327 = {
    isEditMode: isEditMode,
    isFirebaseConfigured: isFirebaseConfigured,
    // Adresse d'envoi vers un salon Discord via le relais
    // ('recrutement', 'resultats', 'vote', 'freeze', 'entrainement')
    discordWebhookUrl: function (channel) {
      return DISCORD_RELAY_URL.replace(/\/+$/, '') + '/' + channel;
    },
    getCurrentRole: function () {
      return effectiveRole();
    },
    // Rôle à utiliser pour les droits d'une page du menu : une adresse
    // de la Gérance administrative à qui le Gérant a ouvert la page en
    // cours y compte comme un Officier.
    getPageRole: function () {
      const role = effectiveRole();
      // Officier sur une page réservée qui ne lui a pas été cochée
      const page = MENU_PAGES.find(function (p) { return p.href === currentPageFile(); });
      if (role === 'Officier' && page && !canOpenMenuPage(page, role)) return 'Membre';
      if (role !== ROLE_ADMINISTRATIVE) return role;
      return getSessionPages().indexOf(currentPageFile()) !== -1 ? 'Officier' : role;
    },
    // Page réservée au Gérant et à l'Amirauté (sauf accès coché) ?
    isRestrictedPage: function (href) {
      return MENU_PAGES.some(function (x) { return x.href === href && x.restricted; });
    },
    // Le rôle en cours peut-il ouvrir cette page du Menu ?
    canOpenPage: function (href) {
      const p = MENU_PAGES.find(function (x) { return x.href === href; });
      return !p || canOpenMenuPage(p, effectiveRole());
    },
    getCurrentSession: function () {
      return getSession();
    },
    // Le Discord noté dans l'effectif est-il celui du compte connecté ?
    // (Discord vérifié par le relais, pas le pseudo choisi sur le site)
    // L'ID enregistré sur la ligne passe avant le nom, qui peut changer.
    isMyRow: function (row) {
      const s = getSession();
      return isDiscordRow(row, s && s.discord);
    },
    discordKey: discordKey,
    // Peut voir les pages réservées (menu Officier) : Gérant, Officier, Amirauté
    canViewOfficer: function () {
      const r = this.getCurrentRole();
      return r === 'Gérant' || r === 'Officier' || r === 'Amirauté';
    },
    // Pages du Menu ouvertes au rôle en cours (même filtre que le Menu)
    getMenuPages: function () {
      const role = effectiveRole();
      return MENU_PAGES.filter(function (p) {
        return p.inMenu !== false && canOpenMenuPage(p, role);
      }).map(function (p) {
        return { href: p.href, icon: p.icon, svg: menuIconSvg(p), name: p.name, group: p.group, desc: p.desc };
      });
    },
    // Rubriques du Menu, dans l'ordre d'affichage
    getMenuGroups: function () {
      return MENU_GROUPS.slice();
    },
    // Icône dessinée (SVG) d'une page du Menu, quel que soit le rôle ;
    // null si la page n'en a pas
    getMenuIcon: function (href) {
      const p = MENU_PAGES.find(function (x) { return x.href === href; });
      return p && MENU_ICONS[p.href] ? menuIconSvg(p) : null;
    },
    // Amirauté : consultation uniquement
    isReadOnly: function () {
      return this.getCurrentRole() === 'Amirauté';
    },
    // Lecture / écriture dans la base, avec le jeton du compte connecté.
    // Les règles Firebase décident : une écriture refusée renvoie une
    // erreur « Accès refusé ».
    firebaseGet: function (path) { return dbGet(path); },
    firebasePut: function (path, value) { return dbPut(path, value); },
    // Modifie seulement les champs donnés sous `path` (les autres ne
    // bougent pas). Les clés peuvent être des chemins : "a/0/b".
    firebasePatch: function (path, fields) { return dbPatch(path, fields); },
    // Appelle onChange() à chaque modification de `path` dans Firebase,
    // quel que soit l'appareil qui l'a faite (flux temps réel de l'API
    // REST ; relevé toutes les 30 s si le navigateur ne le gère pas).
    // Le flux est rouvert avec un jeton neuf avant qu'il expire.
    // Renvoie une fonction pour arrêter l'écoute.
    firebaseListen: function (path, onChange) {
      if (!isFirebaseConfigured()) return function () {};
      if (!window.EventSource) {
        const timer = setInterval(onChange, 30000);
        return function () { clearInterval(timer); };
      }
      let es = null;
      let stopped = false;
      let renewTimer = null;
      const open = async function (skipFirst) {
        if (stopped) return;
        if (es) es.close();
        const url = await dbUrl(path);
        if (stopped) return;
        es = new EventSource(url);
        let first = skipFirst;
        const handler = function () {
          // Le 1er événement contient la valeur actuelle, déjà chargée par la page
          if (first) { first = false; return; }
          onChange();
        };
        es.addEventListener('put', handler);
        es.addEventListener('patch', handler);
        // Jeton expiré ou retiré : on rouvre avec un jeton neuf
        es.addEventListener('auth_revoked', function () { open(false); });
        clearTimeout(renewTimer);
        renewTimer = setTimeout(function () { open(false); }, 45 * 60 * 1000);
      };
      open(true);
      // Connexion / déconnexion : le flux suit le nouveau compte
      const onSession = function () { open(false); };
      document.addEventListener('327th-auth-change', onSession);
      return function () {
        stopped = true;
        clearTimeout(renewTimer);
        document.removeEventListener('327th-auth-change', onSession);
        if (es) es.close();
      };
    },
    // En-têtes à joindre aux envois vers le relais Discord : le relais
    // vérifie le jeton (compte connecté, rôle / grade Discord).
    relayHeaders: async function (headers) {
      const out = Object.assign({}, headers || {});
      const token = await getIdToken(false);
      if (token) out.Authorization = 'Bearer ' + token;
      return out;
    },
    // Envoi vers un salon Discord par le relais, jeton joint
    // (channel : 'resultats', 'vote', 'freeze', 'recrutement?wait=true'…)
    relayFetch: async function (channel, opts) {
      const o = Object.assign({}, opts || {});
      o.headers = await window.site327.relayHeaders(o.headers);
      return fetch(window.site327.discordWebhookUrl(channel), o);
    },
    // Promesse résolue quand l'état de connexion Firebase est connu
    whenAuthReady: function () { return authReady; },
    // Freeze promote en cours aujourd'hui pour ce membre (page
    // freezepromote.html, freezePromote/members) : renvoie le freeze
    // { matricule, start, end, note, by } ou null. Lu à chaque appel.
    getActiveFreeze: function (name) {
      const clean = function (s) { return String(s || '').replace(/\s+/g, ' ').trim().toLowerCase(); };
      const who = clean(name);
      if (!who) return Promise.resolve(null);
      const d = new Date();
      const today = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      const self = this;
      return this.firebaseGet('freezePromote/members').then(function (raw) {
        raw = self.purgeExpiredFreezes(raw);
        if (!raw) return null;
        const hits = Object.keys(raw).map(function (k) { return raw[k]; }).filter(function (f) {
          return f && clean(f.matricule) === who && f.start <= today && f.end >= today;
        });
        // Le freeze qui dure le plus longtemps
        hits.sort(function (a, b) { return String(b.end).localeCompare(String(a.end)); });
        return hits[0] || null;
      });
    },
    // Supprime de Firebase les freezes dont la date de fin est passée et
    // renvoie les données sans eux (null si rien). Appelé à chaque lecture
    // de freezePromote/members : un freeze terminé disparaît tout seul.
    purgeExpiredFreezes: function (raw) {
      if (!raw || typeof raw !== 'object') return null;
      const d = new Date();
      const today = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      const kept = {};
      const self = this;
      Object.keys(raw).forEach(function (k) {
        const f = raw[k];
        if (f && f.end && String(f.end) < today) {
          self.firebasePut('freezePromote/members/' + k, null).catch(function () {});
        } else {
          kept[k] = f;
        }
      });
      return Object.keys(kept).length ? kept : null;
    },
    // Texte affiché quand une promotion est bloquée par un freeze
    freezeMessage: function (name, f) {
      const fr = function (iso) { const p = String(iso || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : iso; };
      return 'Promotion impossible pour ' + name + ' — Raison : Freeze promote en cours (du '
        + fr(f.start) + ' au ' + fr(f.end) + ').' + (f.note ? ' Note : ' + f.note : '');
    }
  };

  // ── Rôles : « access/<adresse> » ─────────────────────────────
  // accessCache : clé → { email, role, pages: { <page sans .html>: true } }
  //  - un Gérant lit toute la liste (panneau « Gestion des accès ») ;
  //  - les autres comptes ne lisent que leur propre entrée.
  // Les listes remote…Cache en sont dérivées pour le panneau.
  // Rappel : ces listes ne servent qu'à l'affichage, les règles de la
  // base vérifient elles-mêmes le rôle à chaque lecture / écriture.
  let accessCache = {};
  let accessPromise = null;
  let accessInflight = null;
  let remoteAdminEmailsCache = [];
  let remoteOfficerEmailsCache = [];
  let remoteAdministrativeEmailsCache = [];
  let remoteAdministrativeAccessCache = {};

  function lc(e) { return String(e || '').trim().toLowerCase(); }

  // Firebase n'accepte pas de « . » dans une clé : remplacé par « , »
  function accessKey(email) { return lc(email).replace(/\./g, ','); }
  function accessPath(email) { return 'access/' + encodeURIComponent(accessKey(email)); }
  function pageKey(href) { return String(href).replace(/\.html$/, ''); }
  function pageHref(key) { return key + '.html'; }

  function rebuildRoleCaches() {
    const byRole = function (r) {
      return Object.keys(accessCache)
        .filter(function (k) { return accessCache[k] && accessCache[k].role === r; })
        .map(function (k) { return lc(accessCache[k].email); })
        .filter(Boolean);
    };
    remoteAdminEmailsCache = byRole('Gérant');
    remoteOfficerEmailsCache = byRole('Officier');
    remoteAdministrativeEmailsCache = byRole(ROLE_ADMINISTRATIVE);
    remoteAdministrativeAccessCache = {};
    Object.keys(accessCache).forEach(function (k) {
      const p = accessCache[k] && accessCache[k].pages;
      if (p && typeof p === 'object') {
        remoteAdministrativeAccessCache[k] = Object.keys(p).filter(function (x) { return p[x] === true; }).map(pageHref);
      }
    });
  }

  // Charge les rôles visibles par le compte connecté
  async function fetchAccess() {
    await authReady;
    const u = currentUser();
    let data = {};
    if (u && !u.isAnonymous) {
      // Toute la liste si Gérant (sinon refusé par les règles)…
      const all = await dbGet('access');
      if (all && typeof all === 'object') {
        data = all;
      } else if (u.email) {
        // …sinon seulement sa propre entrée
        const own = await dbGet(accessPath(u.email));
        if (own) data[accessKey(u.email)] = own;
      }
    }
    accessCache = data;
    rebuildRoleCaches();
    return accessCache;
  }

  function ensureAccessLoaded() {
    if (!accessPromise) accessPromise = reloadAccess();
    return accessPromise;
  }

  // Relit les rôles (une seule lecture à la fois)
  function reloadAccess() {
    if (!accessInflight) {
      accessInflight = fetchAccess().catch(function () { return accessCache; });
      accessPromise = accessInflight;
      accessInflight.then(function () { accessInflight = null; });
    }
    return accessInflight;
  }

  // Noms gardés pour le panneau « Gestion des accès »
  function fetchRemoteAdminEmails() { return reloadAccess().then(function () { return remoteAdminEmailsCache; }); }
  function fetchRemoteOfficerEmails() { return reloadAccess().then(function () { return remoteOfficerEmailsCache; }); }
  function fetchRemoteAdministrativeEmails() { return reloadAccess().then(function () { return remoteAdministrativeEmailsCache; }); }
  function fetchRemoteAdministrativeAccess() { return reloadAccess().then(function () { return remoteAdministrativeAccessCache; }); }
  function ensureRolesLoaded() { return ensureAccessLoaded(); }

  // Donne un rôle à une adresse (Gérant uniquement), ou le retire (role = null).
  // Une adresse n'a qu'un rôle : en donner un autre remplace l'ancien.
  function setAccess(email, role, pages) {
    const key = accessKey(email);
    const value = role ? { email: lc(email), role: role } : null;
    if (value && pages && Object.keys(pages).length) value.pages = pages;
    return dbPut(accessPath(email), value).then(function () {
      if (value) accessCache[key] = value; else delete accessCache[key];
      rebuildRoleCaches();
    });
  }

  async function saveRoleList(role, list, current) {
    const next = list.map(lc);
    const added = next.filter(function (e) { return current.indexOf(e) === -1; });
    const removed = current.filter(function (e) { return next.indexOf(e) === -1; });
    for (const e of added) await setAccess(e, role, null);
    for (const e of removed) await setAccess(e, null);
  }
  function saveRemoteAdminEmails(list) { return saveRoleList('Gérant', list, remoteAdminEmailsCache.slice()); }
  function saveRemoteOfficerEmails(list) { return saveRoleList('Officier', list, remoteOfficerEmailsCache.slice()); }
  function saveRemoteAdministrativeEmails(list) { return saveRoleList(ROLE_ADMINISTRATIVE, list, remoteAdministrativeEmailsCache.slice()); }

  function getAllAdminEmails() { return ADMIN_EMAILS.map(lc).concat(remoteAdminEmailsCache); }
  function getAllOfficerEmails() { return OFFICER_EMAILS.map(lc).concat(remoteOfficerEmailsCache); }
  function getAllAdministrativeEmails() { return ADMINISTRATIVE_EMAILS.map(lc).concat(remoteAdministrativeEmailsCache); }

  // Pages ouvertes par le Gérant à une adresse (Gérance administrative :
  // pages du Menu ; Officier : pages réservées)
  function saveAdministrativeAccess(email, pages) {
    const key = accessKey(email);
    const entry = accessCache[key];
    if (!entry) return Promise.resolve();   // plus de rôle : rien à ouvrir
    const obj = {};
    pages.forEach(function (h) { obj[pageKey(h)] = true; });
    const value = Object.keys(obj).length ? obj : null;
    return dbPut(accessPath(email) + '/pages', value).then(function () {
      if (value) entry.pages = value; else delete entry.pages;
      rebuildRoleCaches();
    });
  }

  function getAdministrativePages(email) {
    if (!email) return [];
    const list = remoteAdministrativeAccessCache[accessKey(email)] || [];
    return list.filter(function (p) {
      return MENU_PAGES.some(function (m) { return m.href === p; });
    });
  }

  // Pages ouvertes au compte connecté (gardées dans la session pour
  // être connues dès le chargement de la page, sans attendre Firebase)
  function getSessionPages() {
    const session = getSession();
    const role = session ? (session.role || getRole(session.email)) : null;
    if (role !== ROLE_ADMINISTRATIVE && role !== 'Officier') return [];
    return Array.isArray(session.pages) ? session.pages : [];
  }

  // Officier : seules les pages réservées (restricted) comptent, le reste
  // du Menu lui est ouvert d'office.
  function getOfficerPages(email) {
    return getAdministrativePages(email).filter(function (h) {
      return MENU_PAGES.some(function (m) { return m.href === h && m.restricted; });
    });
  }

  function sessionPagesFor(email, role) {
    if (role === ROLE_ADMINISTRATIVE) return getAdministrativePages(email);
    if (role === 'Officier') return getOfficerPages(email);
    return [];
  }

  // Rôles dont le pseudo est publié pour les panneaux de gestion
  function isListedRole(role) {
    return role === 'Gérant' || role === 'Officier' || role === 'Amirauté' || role === ROLE_ADMINISTRATIVE;
  }

  // ── Rôle « Amirauté » : accès par code uniquement ────────────
  // Voit tout ce que voit un Officier, en lecture seule. Le Gérant
  // définit le code ; la base garde son empreinte (« admiraltySecret »,
  // lisible par le Gérant seul). Le navigateur d'un visiteur qui a entré
  // le code garde cette empreinte (comme avant la mise à jour) et
  // l'enregistre sous son identifiant Firebase (« admiraltyClaims/<uid> ») :
  // les règles n'acceptent l'écriture que si l'empreinte est la bonne, et
  // ne donnent l'accès en lecture que tant que le code n'a pas changé.
  // Un visiteur sans compte reçoit une identité Firebase anonyme, sans
  // rien avoir à faire. Changer le code retire l'accès à tout le monde.
  const KEY_ADMIRALTY_CODE = '327th_admiralty_access';   // empreinte du code entré
  let admiraltyCodeInfo;   // Gérant : undefined = pas encore lu ; null = aucun code ; { code, hash, updatedAt, updatedBy }

  async function hashAdmiraltyCode(code) {
    const data = new TextEncoder().encode('327th-amiraute:' + String(code).trim());
    const buf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  }

  function fetchAdmiraltyCode() {
    if (!isFirebaseConfigured()) { admiraltyCodeInfo = null; return Promise.resolve(null); }
    return dbFetch('admiraltySecret').then(function (r) {
      if (r.status === 401) throw new Error('Le code n\'est lisible que par un Gérant à l\'adresse confirmée.');
      if (!r.ok) throw new Error('Lecture du code impossible (' + r.status + ').');
      return r.json();
    }).then(function (data) {
      admiraltyCodeInfo = (data && data.hash) ? data : null;
      return admiraltyCodeInfo;
    });
  }

  function saveAdmiraltyCode(value) {
    return dbPut('admiraltySecret', value).then(function () {
      admiraltyCodeInfo = value;
      // « admiraltyPing » : lisible seulement avec un code valide, sert
      // aux visiteurs à vérifier que leur accès tient toujours
      return dbPut('admiraltyPing', value ? true : null).catch(function () {});
    });
  }

  function keptAdmiraltyHash() {
    let kept = null;
    try { kept = localStorage.getItem(KEY_ADMIRALTY_CODE); } catch (e) { kept = null; }
    return kept && /^[0-9a-f]{64}$/.test(kept) ? kept : null;
  }

  function hasAdmiraltyCodeAccess() { return !!keptAdmiraltyHash(); }

  // Enregistre l'empreinte pour l'identité Firebase en cours (anonyme si
  // besoin). true = acceptée par la base, false = refusée (mauvais code).
  async function claimAdmiraltyHash(hash) {
    await authReady;
    if (!fbAuth) throw new Error('Connexion sécurisée indisponible. Réessayez plus tard.');
    if (!currentUser()) await fbAuth.signInAnonymously();
    const r = await dbFetch('admiraltyClaims/' + encodeURIComponent(currentUser().uid), 'PUT', hash);
    if (r.status === 401) return false;
    if (!r.ok) throw new Error('Vérification impossible (' + r.status + '). Réessayez.');
    return true;
  }

  async function claimAdmiraltyCode(code) {
    const hash = await hashAdmiraltyCode(code);
    const ok = await claimAdmiraltyHash(hash);
    if (ok) localStorage.setItem(KEY_ADMIRALTY_CODE, hash);
    return ok;
  }

  async function leaveAdmiralty() {
    try { localStorage.removeItem(KEY_ADMIRALTY_CODE); } catch (e) { /* ignore */ }
    const u = currentUser();
    if (u) {
      try { await dbFetch('admiraltyClaims/' + encodeURIComponent(u.uid), 'DELETE'); } catch (e) { /* ignore */ }
      if (u.isAnonymous) { try { await fbAuth.signOut(); } catch (e) { /* ignore */ } }
    }
  }

  // Vérifie que l'accès tient toujours. S'il n'est pas encore enregistré
  // pour l'identité actuelle (première visite après la mise à jour,
  // déconnexion, autre compte…), l'empreinte gardée est réenregistrée
  // sans rien demander. Code changé par le Gérant : accès retiré.
  let admiraltyCheckedOnce = false;
  async function verifyAdmiraltyAccess() {
    const hash = keptAdmiraltyHash();
    if (!hash) return;
    try {
      await authReady;
      if (!fbAuth) return;
      const ping = currentUser() ? await dbFetch('admiraltyPing') : null;
      if (ping && ping.ok) { admiraltyCheckedOnce = true; return; }
      const ok = await claimAdmiraltyHash(hash);
      if (!ok) {
        try { localStorage.removeItem(KEY_ADMIRALTY_CODE); } catch (e) { /* ignore */ }
        location.reload();
        return;
      }
      // Première fois sur cette identité : la page se recharge une fois pour
      // relire les données avec les droits Amirauté
      admiraltyCheckedOnce = true;
      let reloaded = null;
      try { reloaded = sessionStorage.getItem('327th_admiralty_reloaded'); } catch (e) { reloaded = '1'; }
      if (!reloaded) {
        try { sessionStorage.setItem('327th_admiralty_reloaded', '1'); } catch (e) { /* ignore */ }
        location.reload();
      }
    } catch (e) { /* réseau indisponible : on réessaiera */ }
  }

  // ── Pseudos des personnes ayant un rôle (panneau du Gérant) ──
  // « staffPseudos/<adresse> » = { email, pseudo } : chacun écrit le
  // sien, seul le Gérant lit la liste.
  let remotePseudosCache = [];
  let remotePseudosPromise = null;

  function fetchRemotePseudos() {
    return dbGet('staffPseudos').then(function (data) {
      remotePseudosCache = data && typeof data === 'object'
        ? Object.keys(data).map(function (k) { return data[k]; }).filter(function (x) { return x && x.email; })
        : [];
      return remotePseudosCache;
    });
  }

  function ensurePseudosLoaded() {
    if (!remotePseudosPromise) remotePseudosPromise = fetchRemotePseudos();
    return remotePseudosPromise;
  }

  async function upsertRemotePseudo(email, pseudo) {
    if (!email || !pseudo) return;
    const entry = { email: lc(email), pseudo: String(pseudo).slice(0, 60) };
    try {
      await dbPut('staffPseudos/' + encodeURIComponent(accessKey(email)), entry);
      remotePseudosCache = remotePseudosCache.filter(function (e) { return lc(e.email) !== entry.email; }).concat([entry]);
    } catch (e) { /* best-effort, pas bloquant */ }
  }

  function getRemotePseudo(email) {
    const emailLc = lc(email);
    const entry = remotePseudosCache.find(function (e) { return lc(e.email) === emailLc; });
    return entry ? entry.pseudo : null;
  }

  // ── Ancien format : migration unique par un Gérant ────────────
  // Les anciens chemins (adminEmails, officerEmails, administrativeEmails,
  // administrativeAccess, pseudos, admiraltyCode) étaient lisibles et
  // modifiables par n'importe qui. Le premier Gérant connecté recopie les
  // rôles dans « access » et le code Amirauté dans « admiraltySecret »
  // (les visiteurs Amirauté gardent leur accès), puis les efface. L'ancien
  // code ayant été lisible par tous, il est conseillé de le changer.
  async function migrateLegacyData() {
    const names = ['adminEmails', 'officerEmails', 'administrativeEmails', 'administrativeAccess', 'pseudos', 'admiraltyCode'];
    const values = await Promise.all(names.map(function (n) { return dbGet(n); }));
    const legacy = {};
    names.forEach(function (n, i) { legacy[n] = values[i]; });
    if (!names.some(function (n) { return legacy[n] !== null && legacy[n] !== undefined; })) return false;

    await reloadAccess();
    const asList = function (v) {
      return (Array.isArray(v) ? v : (v && typeof v === 'object' ? Object.values(v) : [])).filter(Boolean).map(lc);
    };
    const oldPages = legacy.administrativeAccess && typeof legacy.administrativeAccess === 'object' ? legacy.administrativeAccess : {};
    const pagesFor = function (email) {
      const raw = oldPages[accessKey(email)];
      const arr = Array.isArray(raw) ? raw : (raw && typeof raw === 'object' ? Object.values(raw) : []);
      const obj = {};
      arr.forEach(function (h) {
        if (MENU_PAGES.some(function (m) { return m.href === h; })) obj[pageKey(h)] = true;
      });
      return obj;
    };
    const plan = [];
    asList(legacy.adminEmails).forEach(function (e) { plan.push([e, 'Gérant']); });
    asList(legacy.officerEmails).forEach(function (e) { plan.push([e, 'Officier']); });
    asList(legacy.administrativeEmails).forEach(function (e) { plan.push([e, ROLE_ADMINISTRATIVE]); });
    for (const item of plan) {
      if (accessCache[accessKey(item[0])]) continue;   // déjà dans le nouveau format
      await setAccess(item[0], item[1], item[1] === 'Gérant' ? null : pagesFor(item[0]));
    }
    // Pseudos des personnes ayant un rôle
    const oldPseudos = Array.isArray(legacy.pseudos) ? legacy.pseudos : (legacy.pseudos && typeof legacy.pseudos === 'object' ? Object.values(legacy.pseudos) : []);
    for (const p of oldPseudos) {
      if (p && p.email && p.pseudo && accessCache[accessKey(p.email)]) await upsertRemotePseudo(p.email, p.pseudo);
    }
    // Code Amirauté : même empreinte, donc les accès déjà donnés restent valables
    const oldCode = legacy.admiraltyCode;
    if (oldCode && typeof oldCode === 'object' && /^[0-9a-f]{64}$/.test(String(oldCode.hash || ''))) {
      const current = await dbGet('admiraltySecret');
      if (!current) {
        await saveAdmiraltyCode({
          code: oldCode.code ? String(oldCode.code) : '',
          hash: String(oldCode.hash),
          updatedAt: oldCode.updatedAt || Date.now(),
          updatedBy: oldCode.updatedBy || ''
        });
      }
    }
    // Tout est recopié : les anciens chemins sont effacés
    for (const n of names) {
      if (legacy[n] !== null && legacy[n] !== undefined) await dbPut(n, null);
    }
    return true;
  }

  // Rôle réel du visiteur : celui de son compte, ou « Amirauté » s'il a
  // entré le code (un Gérant / Officier garde son propre rôle).
  function effectiveRole() {
    const session = getSession();
    const role = session ? (session.role || getRole(session.email)) : null;
    if (role === 'Gérant' || role === 'Officier') return role;
    if (hasAdmiraltyCodeAccess()) return 'Amirauté';
    return role;
  }

  function getRole(email) {
    const e = lc(email);
    if (e && getAllAdminEmails().indexOf(e) !== -1) return 'Gérant';
    if (e && getAllOfficerEmails().indexOf(e) !== -1) return 'Officier';
    if (e && getAllAdministrativeEmails().indexOf(e) !== -1) return ROLE_ADMINISTRATIVE;
    return 'Membre';
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // ── Stockage local ──────────────────────────────────────────
  function getAccounts() {
    try { return JSON.parse(localStorage.getItem(KEY_ACCOUNTS)) || []; }
    catch (e) { return []; }
  }
  function saveAccounts(list) {
    localStorage.setItem(KEY_ACCOUNTS, JSON.stringify(list));
  }
  function getSession() {
    try { return JSON.parse(localStorage.getItem(KEY_SESSION)); }
    catch (e) { return null; }
  }
  // Les pages peuvent écouter '327th-session-change' pour réagir à une
  // connexion / déconnexion / changement de rôle sans recharger.
  function setSession(data) {
    localStorage.setItem(KEY_SESSION, JSON.stringify(data));
    document.dispatchEvent(new CustomEvent('327th-session-change'));
  }
  function clearSession() {
    localStorage.removeItem(KEY_SESSION);
    document.dispatchEvent(new CustomEvent('327th-session-change'));
  }

  // ── Bouton « Ma fiche » ───────────────────────────────────────
  // Affiché à côté du nom quand le Discord du compte connecté figure
  // dans la colonne « Discord » de l'effectif. Ouvre effectif.html?mafiche.
  // Le résultat est gardé 5 min pour ne pas relire l'effectif à chaque page.
  const KEY_MY_FICHE = '327th_my_fiche';
  const MY_FICHE_TTL = 5 * 60 * 1000;
  let myFicheLoading = '';

  // « @Pseudo », espaces ou retours à la ligne venus du Sheet : ignorés
  function discordKey(name) {
    return String(name || '').replace(/\s+/g, '').replace(/^@/, '').toLowerCase();
  }

  // Ligne de l'effectif de ce compte Discord ? Une ligne qui porte un ID
  // n'est reconnue que par lui ; sinon on compare le nom Discord.
  function isDiscordRow(row, d) {
    if (!row || !d) return false;
    if (row.discordId) return String(row.discordId) === String(d.id);
    const me = discordKey(d.username);
    return !!me && discordKey(row.discord) === me;
  }

  function saveDiscordId(rowPath, d) {
    dbPut('effectif/' + rowPath + '/discordId', String(d.id)).catch(function () {});
  }

  // Bouton de compte : matricule de l'effectif (ou de la réserve) à la
  // place du pseudo, quand la personne y figure
  function showMatricule(session, matricule) {
    const label = matricule || session.pseudo;
    const el = document.getElementById('authBtnText');
    el.textContent = label;
    el.title = label;
  }

  async function updateMyFicheBtn() {
    const btn = document.getElementById('myFicheBtn');
    if (!btn) return;
    const s = getSession();
    const d = s && s.discord;
    const me = d && d.id ? d.id + ':' + discordKey(d.username) : '';
    let known = null;
    try { known = JSON.parse(sessionStorage.getItem(KEY_MY_FICHE)); } catch (e) { known = null; }
    if (!known || known.me !== me || typeof known.name !== 'string') known = null;
    btn.hidden = !(me && known && known.found);
    if (me) showMatricule(s, known && known.name);
    if (!me || myFicheLoading === me || (known && Date.now() - known.at < MY_FICHE_TTL)) return;

    myFicheLoading = me;
    const sections = await dbGet('effectif/sections');
    if (myFicheLoading === me) myFicheLoading = '';
    if (!sections) return;   // réseau indisponible : réessayé plus tard
    let found = false;
    let name = '';
    const keepName = function (row) {
      const m = String(row.matricule || '').replace(/\s+/g, ' ').trim();
      if (!name && /[^\s\/]/.test(m) && m !== 'N/A') name = m;   // « /// » : case vide du Sheet
    };
    Object.keys(sections).forEach(function (si) {
      const rows = (sections[si] && sections[si].rows) || {};
      Object.keys(rows).forEach(function (ri) {
        if (!isDiscordRow(rows[ri], d)) return;
        found = true;
        keepName(rows[ri]);
        // Reconnu par son nom : son ID est enregistré sur sa ligne, pour le
        // retrouver même s'il change de nom Discord. La règle Firebase
        // n'accepte que son propre ID (vérifié par le relais) ; en cas de
        // refus, la fiche marche toujours avec le nom.
        if (!rows[ri].discordId) saveDiscordId('sections/' + si + '/rows/' + ri, d);
      });
    });
    // Réservistes : pas de bouton « Ma fiche », mais leur ID est enregistré aussi
    if (!found) {
      const reserve = await dbGet('effectif/reserve') || {};
      Object.keys(reserve).forEach(function (ri) {
        if (!isDiscordRow(reserve[ri], d)) return;
        keepName(reserve[ri]);
        if (!reserve[ri].discordId) saveDiscordId('reserve/' + ri, d);
      });
    }
    try { sessionStorage.setItem(KEY_MY_FICHE, JSON.stringify({ me: me, found: found, name: name, at: Date.now() })); } catch (e) { /* stockage bloqué */ }
    // Le compte a pu changer pendant la lecture
    const now = getSession();
    if (now && now.discord && now.discord.id === d.id) {
      btn.hidden = !found;
      showMatricule(now, name);
    }
  }
  document.addEventListener('327th-session-change', updateMyFicheBtn);

  const KEY_EDIT_MODE = '327th_edit_mode';
  // Seules ces pages ont du contenu modifiable depuis le Menu : le bouton
  // « Mode modification » n'apparaît que sur elles.
  const EDITABLE_PAGES = ['327mois.html', 'anciens.html'];
  function isEditablePage() {
    return EDITABLE_PAGES.indexOf(currentPageFile()) !== -1;
  }
  function isEditMode() {
    return localStorage.getItem(KEY_EDIT_MODE) === 'true';
  }
  function setEditMode(on) {
    localStorage.setItem(KEY_EDIT_MODE, on ? 'true' : 'false');
    document.body.classList.toggle('edit-mode-active', on);
    document.dispatchEvent(new CustomEvent('327th-editmode-change', { detail: { editMode: on } }));
  }

  function findAccount(identifier) {
    const id = identifier.trim().toLowerCase();
    return getAccounts().find(function (a) {
      return a.email.toLowerCase() === id || a.pseudo.toLowerCase() === id;
    });
  }

  async function hashPassword(pwd) {
    if (window.crypto && window.crypto.subtle) {
      try {
        const enc = new TextEncoder().encode(pwd);
        const buf = await window.crypto.subtle.digest('SHA-256', enc);
        return Array.from(new Uint8Array(buf)).map(function (b) {
          return b.toString(16).padStart(2, '0');
        }).join('');
      } catch (e) { /* repli ci-dessous */ }
    }
    // Repli si SubtleCrypto indisponible (contexte non sécurisé)
    let h = 0;
    for (let i = 0; i < pwd.length; i++) { h = (h * 31 + pwd.charCodeAt(i)) >>> 0; }
    return 'f' + h.toString(16);
  }

  // ── Styles ───────────────────────────────────────────────────
  const style = document.createElement('style');
  style.textContent = `
    .auth-widget {
      position: fixed; right: 24px; bottom: 24px; z-index: 500;
      display: flex; flex-direction: column; align-items: flex-end; gap: 10px;
    }

    .menu-btn {
      display: none;
      font-family: 'Orbitron', sans-serif;
      font-size: 0.66rem; font-weight: 700; letter-spacing: 0.14em;
      text-transform: uppercase; color: var(--gold);
      background: rgba(13,13,26,0.92);
      border: 1px solid rgba(240,180,41,0.4);
      border-radius: 999px; padding: 9px 18px; cursor: pointer;
      white-space: nowrap;
      box-shadow: 0 6px 20px rgba(0,0,0,0.5), 0 0 16px rgba(240,180,41,0.12);
      backdrop-filter: blur(6px);
      transition: background 0.25s, color 0.25s, border-color 0.25s, transform 0.2s;
    }
    .menu-btn.show { display: block; }
    .menu-btn:hover { background: var(--gold); color: var(--bg); border-color: var(--gold); transform: translateY(-2px); }

    body.edit-mode-active nav a,
    body.edit-mode-active .dropdown-content a {
      opacity: 0.55;
      cursor: not-allowed;
    }

    .edit-mode-toast {
      position: fixed; left: 50%; bottom: 96px; z-index: 10500;
      max-width: min(420px, calc(100vw - 40px));
      background: rgba(13,13,26,0.97); border: 1px solid rgba(240,180,41,0.4);
      border-radius: 6px; padding: 12px 18px; color: var(--text);
      font-family: 'Exo 2', sans-serif; font-size: 0.8rem; text-align: center; line-height: 1.4;
      box-shadow: 0 10px 30px rgba(0,0,0,0.6);
      opacity: 0; pointer-events: none;
      transform: translateX(-50%) translateY(20px);
      transition: opacity 0.25s ease, transform 0.25s ease;
    }
    .edit-mode-toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }

    .auth-btn {
      display: flex; align-items: center; gap: 7px;
      font-family: 'Orbitron', sans-serif;
      font-size: 0.7rem; font-weight: 700; letter-spacing: 0.14em;
      text-transform: uppercase; color: var(--gold);
      background: rgba(13,13,26,0.92);
      border: 1px solid rgba(240,180,41,0.4);
      border-radius: 999px; padding: 12px 20px; cursor: pointer;
      white-space: nowrap;
      box-shadow: 0 6px 20px rgba(0,0,0,0.5), 0 0 16px rgba(240,180,41,0.12);
      backdrop-filter: blur(6px);
      transition: background 0.25s, color 0.25s, border-color 0.25s, transform 0.2s;
    }
    .auth-btn:hover { background: var(--gold); color: var(--bg); border-color: var(--gold); transform: translateY(-2px); }

    /* Bouton « Accès Amirauté », à gauche de Connexion */
    .auth-row { display: flex; align-items: center; gap: 10px; }
    #authBtnText { max-width: min(300px, 45vw); overflow: hidden; text-overflow: ellipsis; }
    .my-fiche-btn { text-decoration: none; }
    .my-fiche-icon { width: 20px; height: 20px; flex-shrink: 0; margin: -4px 0; }
    .auth-btn.my-fiche-btn .auth-text { display: inline; }
    .my-fiche-btn[hidden] { display: none !important; }
    .admiralty-btn { color: #7fd0ff; border-color: rgba(0,200,255,0.4); }
    .admiralty-btn:hover { background: #7fd0ff; color: var(--bg); border-color: #7fd0ff; }
    .admiralty-btn.active { background: rgba(0,200,255,0.12); }
    .admiralty-btn[hidden] { display: none !important; }
    .admiralty-current {
      font-family: 'Orbitron', sans-serif; font-size: 1.1rem; font-weight: 700; letter-spacing: 0.12em;
      color: #7fd0ff; background: rgba(0,200,255,0.06); border: 1px solid rgba(0,200,255,0.3);
      border-radius: 6px; padding: 10px 14px; margin: 4px 0 6px; word-break: break-all; user-select: all;
    }
    .admiralty-current.none { font-family: 'Exo 2', sans-serif; font-size: 0.82rem; font-weight: 400; letter-spacing: 0; color: var(--text-dim, #8A7A62); user-select: auto; }
    #admiraltyCodeClearBtn[hidden] { display: none !important; }
    .admiralty-code-status { font-size: 0.78rem; color: var(--text-dim, #8A7A62); margin: 4px 0 12px; line-height: 1.5; }
    .admiralty-section-title {
      font-family: 'Orbitron', sans-serif; font-size: 0.7rem; font-weight: 700; letter-spacing: 0.1em;
      text-transform: uppercase; color: var(--gold, #F0B429); margin: 18px 0 6px;
      padding-top: 14px; border-top: 1px solid rgba(200,146,42,0.2);
    }

    .auth-user-menu {
      display: none; position: absolute; bottom: calc(100% + 10px); top: auto; right: 0;
      min-width: 220px; background: rgba(13,13,26,0.97);
      border: 1px solid rgba(200,146,42,0.3); border-radius: 6px;
      box-shadow: 0 8px 24px rgba(0,0,0,0.6); padding: 14px; z-index: 260;
    }
    .auth-user-menu.open { display: block; }
    .auth-user-name-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 2px; }
    .auth-user-name { font-family: 'Orbitron', sans-serif; font-size: 0.8rem; letter-spacing: 0.05em; color: var(--gold); }
    .auth-settings-btn {
      flex-shrink: 0; background: none; border: none; cursor: pointer;
      font-size: 0.85rem; line-height: 1; padding: 2px; color: var(--text-dim);
      transition: color 0.2s, transform 0.3s;
    }
    .auth-settings-btn:hover { color: var(--gold); transform: rotate(45deg); }
    .auth-user-email { font-size: 0.72rem; color: var(--text-dim); margin-bottom: 8px; word-break: break-all; }
    .auth-user-role {
      display: none; font-family: 'Orbitron', sans-serif; font-size: 0.6rem; font-weight: 700;
      letter-spacing: 0.1em; text-transform: uppercase; color: var(--bg);
      background: linear-gradient(135deg, var(--gold) 0%, var(--gold-dim) 100%);
      padding: 3px 9px; border-radius: 999px; margin-bottom: 12px;
    }
    .auth-user-role.show { display: inline-block; }
    .auth-user-verify {
      display: flex; flex-direction: column; align-items: flex-start; gap: 4px; margin-bottom: 12px;
      padding: 8px 10px; border-radius: 6px; font-size: 0.72rem; line-height: 1.45; color: #ffd27f;
      background: rgba(240,180,41,0.08); border: 1px solid rgba(240,180,41,0.3);
    }
    .auth-user-verify[hidden] { display: none; }
    .auth-manage-btn {
      display: none; width: 100%; font-family: 'Exo 2', sans-serif; font-size: 0.72rem;
      letter-spacing: 0.06em; text-transform: uppercase; color: var(--gold);
      background: rgba(240,180,41,0.1); border: 1px solid rgba(240,180,41,0.35);
      border-radius: 4px; padding: 8px; cursor: pointer; margin-bottom: 8px;
      transition: background 0.2s;
    }
    .auth-manage-btn.show { display: block; }
    .auth-manage-btn:hover { background: rgba(240,180,41,0.22); }
    /* ── Menu Officier / Gérant ─────────────────────────────── */
    .menu-btn.show { display: flex; align-items: center; gap: 8px; }
    .menu-btn-dot {
      width: 6px; height: 6px; border-radius: 50%; background: currentColor;
      box-shadow: 0 0 8px currentColor; animation: menuDot 2.4s ease-in-out infinite;
    }
    @keyframes menuDot { 0%,100% { opacity: 1; } 50% { opacity: 0.35; } }

    /* Ancré en haut : la fenêtre ne saute pas quand la recherche filtre */
    #menuOverlay {
      align-items: flex-start; padding-top: max(20px, 7vh);
      background: radial-gradient(ellipse at center, rgba(20,14,4,0.6), rgba(4,4,9,0.85)); backdrop-filter: blur(6px);
    }
    #menuOverlay .menu-modal {
      width: min(660px, 100%); max-height: calc(100vh - max(40px, 7vh + 20px)); max-height: calc(100dvh - max(40px, 7vh + 20px));
      display: flex; flex-direction: column; padding: 0; overflow: hidden;
      background:
        linear-gradient(rgba(240,180,41,0.035) 1px, transparent 1px) 0 0 / 100% 24px,
        linear-gradient(180deg, rgba(14,13,24,0.98), rgba(6,6,13,0.99));
      transform: translateY(18px) scale(0.96); opacity: 0; filter: blur(4px);
      transition: transform 0.4s cubic-bezier(.2,.9,.25,1.05), opacity 0.3s ease, filter 0.3s ease;
    }
    #menuOverlay.show .menu-modal { transform: none; opacity: 1; filter: none; }
    /* Coins façon HUD */
    .menu-modal::before, .menu-modal::after {
      content: ''; position: absolute; width: 18px; height: 18px; pointer-events: none;
      border: 2px solid var(--gold); opacity: 0.7; z-index: 2;
    }
    .menu-modal::before { top: -1px; left: -1px; border-right: 0; border-bottom: 0; border-top-left-radius: 8px; }
    .menu-modal::after { bottom: -1px; right: -1px; border-left: 0; border-top: 0; border-bottom-right-radius: 8px; }

    .menu-head {
      position: relative; flex-shrink: 0; padding: 24px 26px 18px; overflow: hidden;
      border-bottom: 1px solid rgba(240,180,41,0.18);
      background: linear-gradient(120deg, rgba(240,180,41,0.1), transparent 60%);
    }
    .menu-head::after {
      content: ''; position: absolute; left: 0; bottom: -1px; height: 1px; width: 40%;
      background: linear-gradient(90deg, transparent, var(--gold), transparent);
      animation: menuScan 3.2s ease-in-out infinite;
    }
    @keyframes menuScan { 0% { transform: translateX(-100%); } 100% { transform: translateX(260%); } }
    .menu-head .auth-close { top: 20px; right: 20px; }
    .menu-head-row { display: flex; align-items: center; gap: 14px; padding-right: 36px; }
    .menu-crest {
      flex-shrink: 0; width: 46px; height: 46px; border-radius: 10px;
      display: grid; place-items: center; font-size: 1.3rem;
      background: radial-gradient(circle at 30% 25%, rgba(240,180,41,0.35), rgba(240,180,41,0.06));
      border: 1px solid rgba(240,180,41,0.45);
      box-shadow: 0 0 22px rgba(240,180,41,0.18), inset 0 0 12px rgba(240,180,41,0.12);
    }
    .menu-head .auth-title { margin: 0 0 3px; padding: 0; font-size: 1rem; }
    .menu-head .auth-subtitle { margin: 0; }
    .menu-role {
      display: inline-flex; align-items: center; gap: 6px; margin-top: 8px;
      font-family: 'Orbitron', sans-serif; font-size: 0.56rem; font-weight: 700;
      letter-spacing: 0.14em; text-transform: uppercase; color: var(--gold);
      border: 1px solid rgba(240,180,41,0.35); border-radius: 999px; padding: 3px 10px;
      background: rgba(240,180,41,0.06);
    }
    .menu-role::before { content: ''; width: 5px; height: 5px; border-radius: 50%; background: #7fe0a0; box-shadow: 0 0 6px #7fe0a0; }
    .menu-role.readonly { color: #7fd0ff; border-color: rgba(0,200,255,0.35); background: rgba(0,200,255,0.06); }
    .menu-role.readonly::before { background: #7fd0ff; box-shadow: 0 0 6px #7fd0ff; }

    .menu-search { position: relative; margin-top: 16px; }
    .menu-search[hidden] { display: none; }
    .menu-search input {
      width: 100%; box-sizing: border-box; padding: 10px 40px 10px 36px;
      background: rgba(255,255,255,0.03); border: 1px solid rgba(200,146,42,0.28);
      border-radius: 8px; color: var(--text); font-family: 'Exo 2', sans-serif; font-size: 0.85rem;
      outline: none; transition: border-color 0.2s, background 0.2s, box-shadow 0.2s;
    }
    .menu-search input::placeholder { color: var(--text-dim); }
    .menu-search input:focus { border-color: var(--gold); background: rgba(240,180,41,0.05); box-shadow: 0 0 0 3px rgba(240,180,41,0.1); }
    .menu-search-icon { position: absolute; left: 12px; top: 50%; transform: translateY(-50%); color: var(--text-dim); font-size: 0.85rem; pointer-events: none; }
    .menu-kbd {
      position: absolute; right: 10px; top: 50%; transform: translateY(-50%);
      font-family: 'Orbitron', sans-serif; font-size: 0.6rem; color: var(--text-dim);
      border: 1px solid rgba(200,146,42,0.3); border-radius: 4px; padding: 2px 6px; pointer-events: none;
    }

    .menu-body { flex: 1; min-height: 0; overflow-y: auto; padding: 18px 26px 22px; scrollbar-width: thin; scrollbar-color: rgba(240,180,41,0.3) transparent; }

    .menu-mode {
      display: flex; align-items: center; gap: 14px; width: 100%; box-sizing: border-box;
      padding: 14px 16px; margin-bottom: 6px; cursor: pointer; text-align: left;
      font-family: 'Exo 2', sans-serif; color: var(--text);
      background: rgba(255,255,255,0.025); border: 1px solid rgba(200,146,42,0.25); border-radius: 10px;
      transition: border-color 0.25s, background 0.25s, box-shadow 0.25s;
    }
    .menu-mode[hidden] { display: none; }
    .menu-mode:hover { border-color: rgba(240,180,41,0.55); }
    .menu-mode[aria-checked="true"] {
      border-color: rgba(127,224,160,0.5); background: rgba(127,224,160,0.06);
      box-shadow: 0 0 24px rgba(127,224,160,0.08);
    }
    .menu-mode-icon { font-size: 1.15rem; width: 26px; text-align: center; flex-shrink: 0; }
    .menu-mode-text { flex: 1; display: flex; flex-direction: column; gap: 2px; min-width: 0; }
    .menu-mode-text strong { font-family: 'Orbitron', sans-serif; font-size: 0.7rem; letter-spacing: 0.1em; text-transform: uppercase; color: var(--gold); font-weight: 700; }
    .menu-mode[aria-checked="true"] .menu-mode-text strong { color: #7fe0a0; }
    .menu-mode-text small { font-size: 0.72rem; color: var(--text-dim); }
    .menu-switch {
      position: relative; flex-shrink: 0; width: 42px; height: 22px; border-radius: 999px;
      background: rgba(255,255,255,0.08); border: 1px solid rgba(200,146,42,0.35);
      transition: background 0.25s, border-color 0.25s;
    }
    .menu-switch::after {
      content: ''; position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%;
      background: var(--text-dim); transition: transform 0.3s cubic-bezier(.3,1.4,.5,1), background 0.25s;
    }
    .menu-mode[aria-checked="true"] .menu-switch { background: rgba(127,224,160,0.25); border-color: #7fe0a0; }
    .menu-mode[aria-checked="true"] .menu-switch::after { transform: translateX(20px); background: #7fe0a0; box-shadow: 0 0 10px #7fe0a0; }

    .menu-group { margin-top: 16px; }
    .menu-group[hidden] { display: none; }
    .menu-group-title {
      display: flex; align-items: center; gap: 10px; margin-bottom: 10px;
      font-family: 'Orbitron', sans-serif; font-size: 0.6rem; font-weight: 700;
      letter-spacing: 0.18em; text-transform: uppercase; color: var(--text-dim);
    }
    .menu-group-title::after { content: ''; flex: 1; height: 1px; background: linear-gradient(90deg, rgba(200,146,42,0.3), transparent); }
    .menu-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
    .menu-group-empty {
      margin: 0; padding: 12px 14px; border: 1px dashed rgba(200,146,42,0.25); border-radius: 10px;
      font-size: 0.8rem; font-style: italic; color: var(--text-dim); text-align: center;
    }

    .menu-card {
      --i: 0;
      position: relative; display: flex; align-items: center; gap: 12px; overflow: hidden;
      padding: 12px 14px; border-radius: 10px; text-decoration: none; color: var(--text);
      background: rgba(255,255,255,0.025); border: 1px solid rgba(200,146,42,0.2);
      transition: transform 0.25s cubic-bezier(.2,.8,.2,1), border-color 0.25s, background 0.25s, box-shadow 0.25s;
      outline: none;
    }
    .menu-card[hidden] { display: none; }
    #menuOverlay.show .menu-card { animation: menuCardIn 0.5s cubic-bezier(.2,.8,.2,1) both; animation-delay: calc(var(--i) * 40ms + 120ms); }
    @keyframes menuCardIn { from { opacity: 0; transform: translateY(12px) scale(0.97); } to { opacity: 1; transform: none; } }
    .menu-card::before {
      content: ''; position: absolute; inset: 0; pointer-events: none;
      background: linear-gradient(110deg, transparent 30%, rgba(240,180,41,0.12) 50%, transparent 70%);
      transform: translateX(-100%); transition: transform 0.6s ease;
    }
    .menu-card:hover, .menu-card:focus-visible {
      transform: translateY(-2px); border-color: rgba(240,180,41,0.6);
      background: rgba(240,180,41,0.07);
      box-shadow: 0 8px 22px rgba(0,0,0,0.45), 0 0 18px rgba(240,180,41,0.1);
    }
    .menu-card:hover::before, .menu-card:focus-visible::before { transform: translateX(100%); }
    .menu-card:focus-visible { box-shadow: 0 0 0 2px var(--gold), 0 8px 22px rgba(0,0,0,0.45); }
    .menu-card-icon {
      flex-shrink: 0; width: 38px; height: 38px; border-radius: 8px; display: grid; place-items: center;
      font-size: 1.1rem; background: rgba(240,180,41,0.08); border: 1px solid rgba(240,180,41,0.2);
      transition: transform 0.3s cubic-bezier(.3,1.5,.5,1), background 0.25s;
    }
    .menu-card:hover .menu-card-icon, .menu-card:focus-visible .menu-card-icon { transform: scale(1.1) rotate(-6deg); background: rgba(240,180,41,0.16); }
    .menu-card-icon { color: var(--gold, #F0B429); }
    .menu-card-icon .menu-svg { width: 28px; height: 28px; display: block; filter: drop-shadow(0 1px 2px rgba(0,0,0,0.5)); }
    .menu-card-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
    .menu-card-name { font-family: 'Exo 2', sans-serif; font-weight: 600; font-size: 0.86rem; color: var(--gold); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .menu-card-desc { font-size: 0.7rem; color: var(--text-dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .menu-card-arrow { flex-shrink: 0; color: var(--text-dim); font-size: 0.9rem; transition: transform 0.25s, color 0.25s; }
    .menu-card:hover .menu-card-arrow, .menu-card:focus-visible .menu-card-arrow { transform: translateX(4px); color: var(--gold); }
    .menu-card.current { border-color: rgba(127,224,160,0.45); background: rgba(127,224,160,0.05); }
    .menu-card.current .menu-card-arrow { color: #7fe0a0; }
    .menu-card.current .menu-card-desc::before { content: 'Page actuelle · '; color: #7fe0a0; }

    .menu-empty { display: none; text-align: center; padding: 26px 10px 8px; color: var(--text-dim); font-size: 0.8rem; }
    .menu-empty.show { display: block; animation: menuCardIn 0.3s ease both; }
    .menu-empty span { display: block; font-size: 1.5rem; margin-bottom: 6px; opacity: 0.6; }

    .menu-foot {
      flex-shrink: 0; display: flex; justify-content: space-between; gap: 12px; padding: 10px 26px;
      border-top: 1px solid rgba(200,146,42,0.15); background: rgba(0,0,0,0.25);
      font-size: 0.66rem; color: var(--text-dim); letter-spacing: 0.04em;
    }
    .menu-foot kbd { font-family: 'Orbitron', sans-serif; font-size: 0.58rem; border: 1px solid rgba(200,146,42,0.3); border-radius: 3px; padding: 1px 5px; margin-right: 3px; }

    @media (max-width: 600px) {
      #menuOverlay { align-items: flex-end; padding: 0; padding-top: 0; }
      #menuOverlay .menu-modal {
        width: 100%; max-height: 90vh; max-height: 90dvh;
        border-radius: 16px 16px 0 0; border-bottom: 0; transform: translateY(100%); filter: none;
      }
      .menu-modal::before, .menu-modal::after { display: none; }
      .menu-head { padding: 20px 18px 14px; }
      .menu-head::before {
        content: ''; position: absolute; top: 8px; left: 50%; transform: translateX(-50%);
        width: 40px; height: 4px; border-radius: 2px; background: rgba(200,146,42,0.35);
      }
      .menu-body { padding: 14px 18px 22px; padding-bottom: calc(22px + env(safe-area-inset-bottom)); }
      .menu-grid { grid-template-columns: 1fr; }
      .menu-foot, .menu-kbd { display: none; }
    }
    @media (prefers-reduced-motion: reduce) {
      #menuOverlay .menu-modal, #menuOverlay.show .menu-card, .menu-card, .menu-card::before,
      .menu-card-icon, .menu-switch::after, .menu-head::after, .menu-btn-dot { animation: none !important; transition: none !important; }
    }
    .auth-logout-btn {
      width: 100%; font-family: 'Exo 2', sans-serif; font-size: 0.75rem;
      letter-spacing: 0.08em; text-transform: uppercase; color: var(--text);
      background: rgba(200,30,30,0.12); border: 1px solid rgba(220,80,80,0.4);
      border-radius: 4px; padding: 8px; cursor: pointer; transition: background 0.2s;
    }
    .auth-logout-btn:hover { background: rgba(220,60,60,0.28); }

    .auth-overlay {
      position: fixed; inset: 0; z-index: 10000;
      display: none; align-items: center; justify-content: center;
      background: rgba(4,4,9,0.72); backdrop-filter: blur(4px);
      padding: 20px; opacity: 0; transition: opacity 0.25s ease;
    }
    .auth-overlay.open { display: flex; }
    .auth-overlay.show { opacity: 1; }

    .auth-modal {
      position: relative; width: min(380px, 100%);
      background: linear-gradient(180deg, rgba(13,13,26,0.98), rgba(6,6,13,0.98));
      border: 1px solid rgba(240,180,41,0.35); border-radius: 8px;
      box-shadow: 0 0 0 1px rgba(240,180,41,0.08), 0 20px 60px rgba(0,0,0,0.7), 0 0 40px rgba(240,180,41,0.08);
      padding: 30px 26px 26px;
      transform: translateY(-14px) scale(0.97);
      transition: transform 0.25s ease;
    }
    .auth-overlay.show .auth-modal { transform: translateY(0) scale(1); }

    .auth-close {
      position: absolute; top: 14px; right: 14px; width: 28px; height: 28px;
      display: flex; align-items: center; justify-content: center;
      background: none; border: 1px solid rgba(200,146,42,0.3); border-radius: 4px;
      color: var(--text-dim); font-size: 0.9rem; cursor: pointer;
      transition: color 0.2s, border-color 0.2s;
    }
    .auth-close:hover { color: var(--gold); border-color: var(--gold); }

    .auth-title {
      font-family: 'Orbitron', sans-serif; font-weight: 700; font-size: 0.95rem;
      letter-spacing: 0.16em; text-transform: uppercase; color: var(--gold);
      margin-bottom: 4px; padding-right: 30px;
    }
    .auth-subtitle { font-size: 0.75rem; color: var(--text-dim); letter-spacing: 0.03em; margin-bottom: 20px; }

    .auth-tabs {
      display: flex; gap: 6px; margin-bottom: 20px;
      border: 1px solid rgba(200,146,42,0.25); border-radius: 5px; padding: 3px;
    }
    .auth-tab {
      flex: 1; background: none; border: none; padding: 8px 6px;
      font-family: 'Exo 2', sans-serif; font-size: 0.66rem; font-weight: 600;
      letter-spacing: 0.08em; text-transform: uppercase; color: var(--text-dim);
      border-radius: 3px; cursor: pointer; transition: background 0.2s, color 0.2s;
    }
    .auth-tab.active { background: rgba(240,180,41,0.15); color: var(--gold); }

    .auth-form { display: none; flex-direction: column; gap: 14px; }
    .auth-form.active { display: flex; }

    .auth-field { display: flex; flex-direction: column; gap: 6px; }
    .auth-field label { font-size: 0.68rem; letter-spacing: 0.1em; text-transform: uppercase; color: var(--text-dim); }
    .auth-field input {
      background: rgba(255,255,255,0.03); border: 1px solid rgba(200,146,42,0.3);
      border-radius: 4px; padding: 10px 12px; font-family: 'Exo 2', sans-serif;
      font-size: 0.85rem; color: var(--text); outline: none;
      transition: border-color 0.2s, background 0.2s;
    }
    .auth-field input:focus { border-color: var(--gold); background: rgba(240,180,41,0.05); }

    .auth-hint { font-size: 0.68rem; color: var(--text-dim); opacity: 0.8; line-height: 1.4; }

    .auth-error {
      display: none; font-size: 0.72rem; color: #ff8080;
      background: rgba(220,50,50,0.1); border: 1px solid rgba(220,80,80,0.3);
      border-radius: 4px; padding: 8px 10px;
    }
    .auth-error.show { display: block; }

    .auth-success {
      display: none; font-size: 0.72rem; color: #7fe0a0;
      background: rgba(40,180,100,0.1); border: 1px solid rgba(80,200,120,0.3);
      border-radius: 4px; padding: 8px 10px;
    }
    .auth-success.show { display: block; }

    .auth-link {
      background: none; border: none; align-self: center;
      font-family: 'Exo 2', sans-serif; font-size: 0.7rem; letter-spacing: 0.03em;
      color: var(--text-dim); text-decoration: underline; cursor: pointer;
    }
    .auth-link:hover { color: var(--gold); }

    .auth-link-back {
      background: none; border: none; align-self: flex-start;
      font-family: 'Exo 2', sans-serif; font-size: 0.68rem; letter-spacing: 0.03em;
      color: var(--text-dim); text-decoration: underline; cursor: pointer;
    }
    .auth-link-back:hover { color: var(--gold); }

    .auth-submit {
      margin-top: 4px; padding: 12px; font-family: 'Orbitron', sans-serif;
      font-size: 0.7rem; font-weight: 700; letter-spacing: 0.16em; text-transform: uppercase;
      color: var(--bg); background: linear-gradient(135deg, var(--gold) 0%, var(--gold-dim) 100%);
      border: none; border-radius: 4px; cursor: pointer;
      transition: filter 0.2s, transform 0.2s;
    }
    .auth-submit:hover { filter: brightness(1.12); transform: translateY(-1px); }

    .auth-discord-block { display: flex; flex-direction: column; gap: 10px; margin-top: 16px; }
    .auth-discord-block[hidden] { display: none; }
    .auth-or {
      display: flex; align-items: center; gap: 10px; color: var(--text-dim);
      font-size: 0.65rem; letter-spacing: 0.12em; text-transform: uppercase;
    }
    .auth-or::before, .auth-or::after { content: ''; flex: 1; height: 1px; background: rgba(240,180,41,0.2); }
    .auth-discord-btn {
      display: flex; align-items: center; justify-content: center; gap: 10px;
      padding: 11px 12px; font-family: 'Exo 2', sans-serif; font-size: 0.8rem; font-weight: 600;
      letter-spacing: 0.04em; color: #fff; background: #5865F2;
      border: none; border-radius: 4px; cursor: pointer; transition: filter 0.2s, transform 0.2s;
    }
    .auth-discord-btn:hover { filter: brightness(1.1); transform: translateY(-1px); }
    .auth-discord-btn:disabled { opacity: 0.6; cursor: default; transform: none; }
    .auth-discord-btn svg { width: 20px; height: 20px; flex: none; }
    .auth-discord-mail { display: block; margin-top: 4px; font-size: 0.78rem; overflow-wrap: anywhere; }
    .auth-discord-unlink {
      background: rgba(200,30,30,0.12); border: 1px solid rgba(220,80,80,0.4); color: var(--text);
      font-family: 'Exo 2', sans-serif; font-size: 0.7rem; letter-spacing: 0.06em; text-transform: uppercase;
      border-radius: 4px; padding: 8px; cursor: pointer;
    }
    .auth-discord-unlink:hover { background: rgba(220,60,60,0.28); }
    .auth-discord-linked {
      display: flex; align-items: center; gap: 10px; padding: 10px 12px;
      background: rgba(88,101,242,0.12); border: 1px solid rgba(88,101,242,0.45); border-radius: 4px;
      font-size: 0.78rem; color: var(--text); word-break: break-all;
    }
    .auth-discord-linked img { width: 28px; height: 28px; border-radius: 50%; flex: none; }
    .auth-section-title {
      margin-top: 18px; padding-top: 14px; border-top: 1px solid rgba(240,180,41,0.15);
      font-family: 'Orbitron', sans-serif; font-size: 0.66rem; letter-spacing: 0.14em;
      text-transform: uppercase; color: var(--gold);
    }
    .auth-user-discord { font-size: 0.7rem; color: #9aa3ff; margin: -4px 0 8px; word-break: break-all; }
    .auth-user-discord:empty { display: none; }

    .admin-list {
      margin-top: 20px; display: flex; flex-direction: column; gap: 8px;
      max-height: 260px; overflow-y: auto;
    }
    .admin-list-item {
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
      padding: 10px 12px; background: rgba(255,255,255,0.03);
      border: 1px solid rgba(200,146,42,0.2); border-radius: 4px;
    }
    .admin-list-info { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
    .admin-list-pseudo { font-family: 'Orbitron', sans-serif; font-size: 0.72rem; color: var(--gold); }
    .admin-list-email { font-size: 0.68rem; color: var(--text-dim); word-break: break-all; }
    .admin-list-tag { font-size: 0.6rem; color: var(--text-dim); opacity: 0.7; text-transform: uppercase; letter-spacing: 0.05em; }
    .admin-remove-btn {
      flex-shrink: 0; font-family: 'Exo 2', sans-serif; font-size: 0.64rem;
      text-transform: uppercase; letter-spacing: 0.05em; color: var(--text);
      background: rgba(200,30,30,0.12); border: 1px solid rgba(220,80,80,0.4);
      border-radius: 4px; padding: 6px 10px; cursor: pointer; transition: background 0.2s;
    }
    .admin-remove-btn:hover { background: rgba(220,60,60,0.28); }
    .admin-remove-btn:disabled { opacity: 0.3; cursor: not-allowed; }

    /* Panneau « Gestion des accès » : les 4 gestions en onglets */
    #manageOverlay .manage-modal {
      width: min(600px, 100%);
      max-height: calc(100vh - 40px); max-height: calc(100dvh - 40px);
      display: flex; flex-direction: column; padding: 0; overflow: hidden;
    }
    .manage-head {
      position: relative; flex-shrink: 0; padding: 26px 26px 0; overflow: hidden;
      border-bottom: 1px solid rgba(200,146,42,0.2);
      background: linear-gradient(120deg, rgba(240,180,41,0.09), transparent 60%);
    }
    /* Reflet qui traverse l'en-tête à l'ouverture */
    .manage-head::before {
      content: ''; position: absolute; inset: 0; pointer-events: none;
      background: linear-gradient(110deg, transparent 35%, rgba(240,180,41,0.14) 50%, transparent 65%);
      transform: translateX(-100%);
    }
    #manageOverlay.show .manage-head::before { animation: manageSweep 1.1s ease 0.15s; }
    @keyframes manageSweep { to { transform: translateX(100%); } }
    .manage-head .auth-subtitle { margin-bottom: 16px; }
    .manage-tabs { position: relative; display: flex; gap: 4px; overflow-x: auto; scrollbar-width: none; }
    .manage-tabs::-webkit-scrollbar { display: none; }
    .manage-tab {
      flex: 1 0 auto; display: inline-flex; align-items: center; justify-content: center; gap: 7px;
      padding: 10px 12px 12px; background: none; border: none; border-radius: 8px 8px 0 0; cursor: pointer;
      font-family: 'Exo 2', sans-serif; font-size: 0.72rem; font-weight: 600; letter-spacing: 0.06em;
      text-transform: uppercase; color: var(--text-dim); white-space: nowrap;
      transition: color 0.2s, background 0.2s;
    }
    .manage-tab:hover { color: var(--text); background: rgba(240,180,41,0.05); }
    .manage-tab.active { color: var(--gold); }
    .manage-tab:focus-visible { outline: 2px solid var(--gold); outline-offset: -2px; }
    .manage-tab-ico { font-size: 0.95rem; transition: transform 0.35s cubic-bezier(.3,1.5,.5,1); }
    .manage-tab.active .manage-tab-ico { transform: scale(1.2) rotate(-8deg); }
    .manage-tabs-ink {
      position: absolute; left: 0; bottom: 0; height: 2px; width: 0; border-radius: 2px;
      background: linear-gradient(90deg, var(--gold-dim), var(--gold));
      box-shadow: 0 0 10px rgba(240,180,41,0.7);
      transition: transform 0.4s cubic-bezier(.3,.9,.3,1), width 0.4s cubic-bezier(.3,.9,.3,1);
    }
    .manage-tabs-ink.no-anim { transition: none; }
    .manage-panes { flex: 1; min-height: 0; overflow-y: auto; overflow-x: hidden; padding: 20px 26px 26px; }
    /* Contenu repris des anciennes fenêtres : sans cadre ni bouton ✕ */
    .manage-pane > .manage-inner { width: auto; background: none; border: none; box-shadow: none; padding: 0; transform: none; transition: none; }
    .manage-inner > .auth-close, .manage-inner > .auth-title { display: none; }
    .manage-pane.enter-right { animation: manageInRight 0.38s cubic-bezier(.2,.8,.2,1); }
    .manage-pane.enter-left  { animation: manageInLeft 0.38s cubic-bezier(.2,.8,.2,1); }
    .manage-pane.enter-fade  { animation: manageFade 0.4s ease; }
    @keyframes manageInRight { from { opacity: 0; transform: translateX(28px); } }
    @keyframes manageInLeft  { from { opacity: 0; transform: translateX(-28px); } }
    @keyframes manageFade    { from { opacity: 0; transform: translateY(8px); } }
    .manage-pane .admin-list-item { animation: manageFade 0.35s ease both; }
    #manageOverlay .admin-list, #manageOverlay #administrativeList { max-height: none; }   /* le panneau défile déjà */

    /* Compteur sur chaque onglet */
    .manage-tab-badge {
      min-width: 18px; padding: 1px 6px; border-radius: 999px; text-align: center;
      font-family: 'Orbitron', sans-serif; font-size: 0.56rem; font-weight: 700; letter-spacing: 0;
      color: var(--text-dim); background: rgba(255,255,255,0.06); border: 1px solid rgba(200,146,42,0.2);
      transition: color 0.2s, background 0.2s, border-color 0.2s;
    }
    .manage-tab-badge:empty { display: none; }
    .manage-tab.active .manage-tab-badge { color: var(--bg); background: var(--gold); border-color: var(--gold); }
    .manage-tab-badge.on { color: #7fe0a0; border-color: rgba(80,200,120,0.4); }

    #manageOverlay .manage-inner > .auth-subtitle { margin-bottom: 14px; }

    /* Formulaire d'ajout compact */
    #manageOverlay .manage-inner > .auth-form {
      gap: 10px; padding: 14px; margin-bottom: 18px;
      border: 1px solid rgba(240,180,41,0.18); border-radius: 12px; background: rgba(240,180,41,0.03);
    }
    #manageOverlay .manage-inner > .auth-form .auth-field input { border-radius: 9px; }
    #manageOverlay .manage-inner > .auth-form .auth-submit { border-radius: 9px; }

    /* Barre au-dessus de la liste */
    .manage-listbar { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 10px; }
    .manage-count {
      font-family: 'Orbitron', sans-serif; font-size: 0.6rem; font-weight: 700;
      letter-spacing: 0.14em; text-transform: uppercase; color: var(--gold-dim);
    }
    .manage-search {
      flex: 1; max-width: 220px; padding: 7px 10px; border-radius: 9px; outline: none;
      font-family: 'Exo 2', sans-serif; font-size: 0.78rem; color: var(--text);
      background: rgba(255,255,255,0.04); border: 1px solid rgba(200,146,42,0.25);
      transition: border-color 0.2s, box-shadow 0.2s;
    }
    .manage-search:focus { border-color: var(--gold); box-shadow: 0 0 0 3px rgba(240,180,41,0.12); }

    /* Cartes des personnes */
    #manageOverlay .admin-list { margin-top: 0; gap: 8px; }
    #manageOverlay .admin-list-item {
      display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 12px;
      padding: 11px 12px; border-radius: 12px;
      background: rgba(255,255,255,0.025); border: 1px solid rgba(200,146,42,0.16);
      transition: border-color 0.2s, background 0.2s;
    }
    #manageOverlay .admin-list-item:hover { border-color: rgba(240,180,41,0.38); background: rgba(240,180,41,0.04); }
    #manageOverlay .admin-list-item.with-access { align-items: center; }
    .member-avatar {
      width: 38px; height: 38px; border-radius: 50%; display: grid; place-items: center;
      font-family: 'Orbitron', sans-serif; font-size: 0.9rem; font-weight: 700; color: #fff;
      background: radial-gradient(circle at 30% 25%, hsl(var(--hue) 55% 45%), hsl(var(--hue) 50% 24%));
      border: 1px solid hsl(var(--hue) 60% 60% / 0.55);
      box-shadow: 0 0 12px hsl(var(--hue) 60% 45% / 0.25);
    }
    #manageOverlay .admin-list-pseudo { font-family: 'Exo 2', sans-serif; font-size: 0.9rem; font-weight: 600; color: var(--text); display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    #manageOverlay .admin-list-email { font-size: 0.72rem; }
    .member-chips { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 3px; }
    .member-chip {
      font-family: 'Exo 2', sans-serif; font-size: 0.6rem; font-weight: 600; letter-spacing: 0.03em;
      padding: 1px 7px; border-radius: 999px; color: var(--text-dim);
      background: rgba(255,255,255,0.05); border: 1px solid rgba(200,146,42,0.2);
    }
    .member-chip.me { color: #7fe0a0; border-color: rgba(80,200,120,0.45); background: rgba(40,180,100,0.1); }
    .member-chip.lock { color: #9fb4c8; }
    #manageOverlay .admin-remove-btn { border-radius: 8px; padding: 7px 11px; white-space: nowrap; transition: background 0.2s, color 0.2s, border-color 0.2s, transform 0.2s; }
    #manageOverlay .admin-remove-btn:disabled { opacity: 0.45; }
    #manageOverlay .admin-remove-btn.armed {
      color: #fff; background: rgba(220,50,50,0.75); border-color: #ff7a7a;
      animation: manageArm 0.9s ease-in-out infinite;
    }
    @keyframes manageArm { 50% { box-shadow: 0 0 0 4px rgba(220,60,60,0.25); } }
    .manage-empty {
      display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 26px 16px; text-align: center;
      font-size: 0.8rem; color: var(--text-dim); border: 1px dashed rgba(200,146,42,0.25); border-radius: 12px;
    }
    .manage-empty span { font-size: 1.6rem; opacity: 0.7; }

    /* Administratif : pages ouvertes, en pastilles */
    #manageOverlay .admin-access { grid-column: 1 / -1; padding-top: 0; border-top: none; }
    #manageOverlay .admin-access summary {
      cursor: pointer; list-style: none; display: flex; align-items: center; gap: 8px;
      padding: 8px 10px; border-radius: 9px; font-size: 0.72rem; font-weight: 600; color: var(--text-dim);
      background: rgba(255,255,255,0.03); border: 1px solid rgba(200,146,42,0.14); transition: color 0.2s, border-color 0.2s;
    }
    #manageOverlay .admin-access summary::-webkit-details-marker { display: none; }
    #manageOverlay .admin-access summary::after { content: '▾'; transition: transform 0.25s; }
    #manageOverlay .admin-access[open] summary::after { transform: rotate(180deg); }
    #manageOverlay .admin-access summary:hover { color: var(--gold); border-color: rgba(240,180,41,0.35); }
    .access-count { margin-left: auto; font-family: 'Orbitron', sans-serif; font-size: 0.62rem; color: var(--gold); }
    .access-bulk { display: flex; gap: 6px; margin: 10px 0 8px; }
    .access-bulk-btn {
      font-family: 'Exo 2', sans-serif; font-size: 0.66rem; font-weight: 600; letter-spacing: 0.04em; cursor: pointer;
      padding: 4px 10px; border-radius: 999px; color: var(--gold);
      background: rgba(240,180,41,0.06); border: 1px solid rgba(240,180,41,0.3); transition: background 0.2s;
    }
    .access-bulk-btn:hover { background: rgba(240,180,41,0.16); }
    .access-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 6px; }
    #manageOverlay .admin-access-row {
      gap: 8px; padding: 7px 10px; border-radius: 9px; font-size: 0.74rem;
      background: rgba(255,255,255,0.02); border: 1px solid rgba(200,146,42,0.14);
      transition: background 0.2s, border-color 0.2s, color 0.2s;
    }
    #manageOverlay .admin-access-row:hover { border-color: rgba(240,180,41,0.35); }
    #manageOverlay .admin-access-row:has(input:checked) { color: var(--gold); border-color: rgba(240,180,41,0.5); background: rgba(240,180,41,0.08); }
    #manageOverlay .admin-access-status { margin-top: 6px; }

    /* Amirauté : code + boutons Copier / Générer */
    .admiralty-code-row { display: flex; align-items: stretch; gap: 8px; }
    .admiralty-code-row > .admiralty-current, .admiralty-code-row > input { flex: 1; min-width: 0; margin: 0; }
    .admiralty-code-row + .admiralty-code-status { margin-top: 6px; }
    .manage-mini-btn {
      flex-shrink: 0; font-family: 'Exo 2', sans-serif; font-size: 0.7rem; font-weight: 600; cursor: pointer;
      padding: 0 12px; border-radius: 9px; color: var(--gold); white-space: nowrap;
      background: rgba(240,180,41,0.08); border: 1px solid rgba(240,180,41,0.35);
      transition: background 0.2s, transform 0.2s;
    }
    .manage-mini-btn:hover { background: rgba(240,180,41,0.18); }
    .manage-mini-btn:active { transform: scale(0.96); }
    .manage-mini-btn[hidden] { display: none !important; }
    #manageOverlay .admiralty-current { margin: 0; border-radius: 9px; }
    #manageOverlay #admiraltyCodeClearBtn { margin-top: 8px; border-radius: 8px; }
    @media (max-width: 480px) {
      .manage-head { padding: 22px 18px 0; }
      .manage-panes { padding: 16px 18px 22px; }
      .manage-tab { padding: 10px 10px 12px; }
      .manage-tab:not(.active) .manage-tab-label { display: none; }   /* icônes seules, sauf l'onglet actif */
      #manageOverlay .admin-list-item { grid-template-columns: auto 1fr; }
      #manageOverlay .admin-list-item > .admin-remove-btn { grid-column: 1 / -1; justify-self: end; }
      .manage-search { max-width: none; }
    }
    @media (prefers-reduced-motion: reduce) {
      .manage-pane, .manage-pane .admin-list-item, #manageOverlay.show .manage-head::before,
      #manageOverlay .admin-remove-btn.armed { animation: none !important; }
      .manage-tabs-ink, .manage-tab-ico { transition: none; }
    }

    /* Panneau « Gérer l'Administratif » : pages du menu par adresse */
    #administrativeList { max-height: 50vh; }
    .admin-list-item.with-access { flex-wrap: wrap; align-items: flex-start; }
    .admin-access {
      flex-basis: 100%; display: flex; flex-direction: column; gap: 4px;
      padding-top: 8px; border-top: 1px solid rgba(200,146,42,0.15);
    }
    .admin-access-title {
      font-size: 0.6rem; letter-spacing: 0.08em; text-transform: uppercase;
      color: var(--text-dim); margin-bottom: 2px;
    }
    .admin-access-row {
      display: flex; align-items: center; gap: 8px; cursor: pointer;
      font-size: 0.74rem; color: var(--text); padding: 2px 0;
    }
    .admin-access-row input { accent-color: var(--gold); width: 15px; height: 15px; cursor: pointer; flex-shrink: 0; }
    .admin-access-row input:disabled { cursor: wait; }
    .admin-access-status { font-size: 0.66rem; min-height: 0.9em; color: var(--text-dim); }
    .admin-access-status.error { color: #ff8080; }
    .admin-access-status.ok { color: #7fe0a0; }

    @media (max-width: 480px) {
      .auth-row { flex-wrap: wrap; justify-content: flex-end; max-width: calc(100vw - 48px); }
      .auth-modal { padding: 26px 20px 22px; }
      .auth-btn { padding: 7px 10px; font-size: 0.6rem; gap: 5px; }
    }
    @media (max-width: 380px) {
      .auth-btn .auth-text { display: none; }
    }
  `;
  document.head.appendChild(style);

  // ── Structure DOM ───────────────────────────────────────────
  const widget = document.createElement('div');
  widget.className = 'auth-widget';
  widget.innerHTML = `
    <button class="menu-btn" id="menuBtn" type="button" aria-haspopup="dialog"><span class="menu-btn-dot"></span>Menu</button>
    <div class="auth-row">
      <button class="auth-btn admiralty-btn" id="admiraltyBtn" type="button">
        <span>⚓</span>
        <span class="auth-text" id="admiraltyBtnText">Accès Amirauté</span>
      </button>
      <a class="auth-btn my-fiche-btn" id="myFicheBtn" href="effectif.html?mafiche" title="Voir ma fiche de l'effectif" aria-label="Ma fiche" hidden>
        <svg class="my-fiche-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="1.5" y="3.5" width="21" height="17" rx="2.8"/><path d="M4.8 15.2V11a3.7 3.7 0 0 1 7.4 0v4.2l-1.7 1.8h-4z" fill="currentColor" fill-opacity=".2"/><path d="M5.6 11.6h5.8M8.5 11.6v3.2" stroke-width="1.9"/><path d="M15.5 8.5h3.8M15.5 12h3.8M15.5 15.5h2.2"/></svg>
        <span class="auth-text">Ma fiche</span>
      </a>
      <button class="auth-btn" id="authBtn" type="button">
        <span id="authBtnIcon">🔐</span>
        <span class="auth-text" id="authBtnText">Connexion</span>
        <span id="authBtnCaret" style="display:none;">⌄</span>
      </button>
    </div>
    <div class="auth-user-menu" id="authUserMenu">
      <div class="auth-user-name-row">
        <div class="auth-user-name" id="authUserName"></div>
        <button class="auth-settings-btn" id="authSettingsBtn" type="button" title="Modifier mon pseudo" aria-label="Modifier mon pseudo">⚙️</button>
      </div>
      <div class="auth-user-email" id="authUserEmail"></div>
      <div class="auth-user-discord" id="authUserDiscord"></div>
      <div class="auth-user-role" id="authUserRole"></div>
      <div class="auth-user-verify" id="authUserVerify" hidden>
        <span>✉️ Rôle Gérant en attente : cliquez sur le lien reçu par mail pour confirmer votre adresse.</span>
        <button type="button" class="auth-link" id="authResendVerifyBtn">Renvoyer le mail</button>
      </div>
      <button class="auth-manage-btn" id="authManageBtn" type="button">🛡️ Gestion des accès</button>
      <button class="auth-logout-btn" id="authLogoutBtn" type="button">Se déconnecter</button>
    </div>
  `;

  const overlay = document.createElement('div');
  overlay.className = 'auth-overlay';
  overlay.id = 'authOverlay';
  overlay.innerHTML = `
    <div class="auth-modal" role="dialog" aria-modal="true" aria-labelledby="authTitle">
      <button class="auth-close" id="authCloseBtn" type="button" aria-label="Fermer">✕</button>
      <div class="auth-title" id="authTitle">Accès 327th</div>
      <div class="auth-subtitle" id="authSubtitle">Connectez-vous pour accéder à votre espace.</div>

      <div class="auth-tabs">
        <button class="auth-tab active" id="authTabLogin" type="button">Connexion</button>
        <button class="auth-tab" id="authTabRegister" type="button">Première connexion</button>
      </div>

      <form class="auth-form active" id="authFormLogin" novalidate>
        <div class="auth-field">
          <label for="authLoginId">Pseudo ou email</label>
          <input type="text" id="authLoginId" autocomplete="username" required>
        </div>
        <div class="auth-field">
          <label for="authLoginPwd">Mot de passe</label>
          <input type="password" id="authLoginPwd" autocomplete="current-password" required>
        </div>
        <div class="auth-error" id="authLoginError"></div>
        <button type="submit" class="auth-submit">Se connecter</button>
        <button type="button" class="auth-link" id="authForgotBtn">Mot de passe oublié ?</button>
      </form>

      <form class="auth-form" id="authFormReset" novalidate>
        <div class="auth-field">
          <label for="authResetId">Pseudo ou email</label>
          <input type="text" id="authResetId" autocomplete="username" required>
        </div>
        <div class="auth-hint">Un lien pour choisir un nouveau mot de passe va être envoyé à l'adresse mail du compte.</div>
        <div class="auth-error" id="authResetError"></div>
        <div class="auth-success" id="authResetSuccess"></div>
        <button type="submit" class="auth-submit">Envoyer le lien</button>
        <button type="button" class="auth-link-back" id="authResetBackBtn">← Retour à la connexion</button>
      </form>

      <form class="auth-form" id="authFormResetConfirm" novalidate>
        <div class="auth-field">
          <label for="authResetCode">Code reçu par mail</label>
          <input type="text" id="authResetCode" inputmode="numeric" maxlength="6" autocomplete="one-time-code" required>
        </div>
        <div class="auth-field">
          <label for="authResetNewPwd">Nouveau mot de passe</label>
          <input type="password" id="authResetNewPwd" autocomplete="new-password" required>
        </div>
        <div class="auth-error" id="authResetConfirmError"></div>
        <button type="submit" class="auth-submit">Réinitialiser le mot de passe</button>
        <button type="button" class="auth-link-back" id="authResetConfirmBackBtn">← Retour à la connexion</button>
      </form>

      <form class="auth-form" id="authFormRegister" novalidate>
        <div class="auth-field">
          <label for="authRegPseudo">Pseudo</label>
          <input type="text" id="authRegPseudo" autocomplete="nickname" required>
        </div>
        <div class="auth-field">
          <label for="authRegEmail">Adresse mail</label>
          <input type="email" id="authRegEmail" autocomplete="email" required>
        </div>
        <div class="auth-field">
          <label for="authRegPwd">Définir un mot de passe</label>
          <input type="password" id="authRegPwd" autocomplete="new-password" required>
        </div>
        <div class="auth-hint">Votre compte fonctionne sur tous vos appareils.</div>
        <div class="auth-error" id="authRegError"></div>
        <button type="submit" class="auth-submit">Créer mon compte</button>
      </form>

      <div class="auth-discord-block" id="authDiscordBlock">
        <div class="auth-or">ou</div>
        <button type="button" class="auth-discord-btn" id="authDiscordLoginBtn">${DISCORD_ICON_SVG}<span>Se connecter avec Discord</span></button>
        <div class="auth-error" id="authDiscordError"></div>
      </div>
    </div>
  `;

  const adminOverlay = document.createElement('div');
  adminOverlay.className = 'auth-overlay';
  adminOverlay.id = 'adminOverlay';
  adminOverlay.innerHTML = `
    <div class="auth-modal" role="dialog" aria-modal="true" aria-labelledby="adminTitle">
      <button class="auth-close" id="adminCloseBtn" type="button" aria-label="Fermer">✕</button>
      <div class="auth-title" id="adminTitle">Gestion des Gérants</div>
      <div class="auth-subtitle">Ajoutez ou retirez des adresses mail du rôle Gérant.</div>
      <div class="auth-hint" style="margin-bottom:18px;">Ces changements sont synchronisés et s'appliquent à tout le monde, sur n'importe quel appareil.</div>

      <form class="auth-form active" id="adminAddForm" novalidate>
        <div class="auth-field">
          <label for="adminAddEmail">Adresse mail à ajouter</label>
          <input type="email" id="adminAddEmail" autocomplete="off" required>
        </div>
        <div class="auth-error" id="adminAddError"></div>
        <button type="submit" class="auth-submit">Ajouter comme Gérant</button>
      </form>

      <div class="admin-list" id="adminList"></div>
    </div>
  `;

  const officerOverlay = document.createElement('div');
  officerOverlay.className = 'auth-overlay';
  officerOverlay.id = 'officerOverlay';
  officerOverlay.innerHTML = `
    <div class="auth-modal" role="dialog" aria-modal="true" aria-labelledby="officerTitle">
      <button class="auth-close" id="officerCloseBtn" type="button" aria-label="Fermer">✕</button>
      <div class="auth-title" id="officerTitle">Gestion des Officiers</div>
      <div class="auth-subtitle">Ajoutez ou retirez des adresses mail du rôle Officier.</div>
      <div class="auth-hint" style="margin-bottom:18px;">Rôle purement déclaratif : il n'accorde aucun accès supplémentaire (identique à un Membre). Ces changements sont synchronisés et s'appliquent à tout le monde, sur n'importe quel appareil.</div>

      <form class="auth-form active" id="officerAddForm" novalidate>
        <div class="auth-field">
          <label for="officerAddEmail">Adresse mail à ajouter</label>
          <input type="email" id="officerAddEmail" autocomplete="off" required>
        </div>
        <div class="auth-error" id="officerAddError"></div>
        <button type="submit" class="auth-submit">Ajouter comme Officier</button>
      </form>

      <div class="admin-list" id="officerList"></div>
    </div>
  `;

  const administrativeOverlay = document.createElement('div');
  administrativeOverlay.className = 'auth-overlay';
  administrativeOverlay.id = 'administrativeOverlay';
  administrativeOverlay.innerHTML = `
    <div class="auth-modal" role="dialog" aria-modal="true" aria-labelledby="administrativeTitle">
      <button class="auth-close" id="administrativeCloseBtn" type="button" aria-label="Fermer">✕</button>
      <div class="auth-title" id="administrativeTitle">Gestion Administrative</div>
      <div class="auth-subtitle">Ajoutez ou retirez des adresses mail du rôle Gérance administrative.</div>
      <div class="auth-hint" style="margin-bottom:18px;">Par défaut, ce rôle a les mêmes droits qu'une personne non connectée. Cochez les pages du menu à ouvrir pour chaque adresse : elle y aura les mêmes droits qu'un Officier, et un bouton Menu avec ces pages seulement. Elle reçoit les nouveaux accès à son prochain chargement de page. Ces changements sont synchronisés et s'appliquent à tout le monde, sur n'importe quel appareil.</div>

      <form class="auth-form active" id="administrativeAddForm" novalidate>
        <div class="auth-field">
          <label for="administrativeAddEmail">Adresse mail à ajouter</label>
          <input type="email" id="administrativeAddEmail" autocomplete="off" required>
        </div>
        <div class="auth-error" id="administrativeAddError"></div>
        <button type="submit" class="auth-submit">Ajouter à la Gérance administrative</button>
      </form>

      <div class="admin-list" id="administrativeList"></div>
    </div>
  `;

  const admiraltyOverlay = document.createElement('div');
  admiraltyOverlay.className = 'auth-overlay';
  admiraltyOverlay.id = 'admiraltyOverlay';
  admiraltyOverlay.innerHTML = `
    <div class="auth-modal" role="dialog" aria-modal="true" aria-labelledby="admiraltyTitle">
      <button class="auth-close" id="admiraltyCloseBtn" type="button" aria-label="Fermer">✕</button>
      <div class="auth-title" id="admiraltyTitle">Gestion de l'Amirauté</div>
      <div class="auth-subtitle">L'accès Amirauté se donne uniquement par code.</div>
      <div class="auth-hint" style="margin-bottom:6px;">Toute personne qui entre ce code avec le bouton « ⚓ Accès Amirauté » voit tout ce que voit un Officier, en lecture seule : elle ne peut utiliser que le menu de navigation et le menu Officier.</div>

      <div class="admiralty-section-title">🔑 Code actuel</div>
      <div class="admiralty-current" id="admiraltyCodeCurrent">Chargement…</div>
      <div class="admiralty-code-status" id="admiraltyCodeStatus"></div>
      <button type="button" class="admin-remove-btn" id="admiraltyCodeClearBtn" hidden>Retirer le code</button>

      <div class="admiralty-section-title">✏️ Définir un nouveau code</div>
      <form class="auth-form active" id="admiraltyCodeForm" novalidate>
        <div class="auth-field">
          <label for="admiraltyCodeNew">Nouveau code</label>
          <input type="text" id="admiraltyCodeNew" autocomplete="off" spellcheck="false" required>
        </div>
        <div class="auth-hint">Changer ou retirer le code retire l'accès à ceux qui avaient l'ancien : ils devront entrer le nouveau.</div>
        <div class="auth-error" id="admiraltyCodeError"></div>
        <div class="auth-success" id="admiraltyCodeSuccess"></div>
        <button type="submit" class="auth-submit">Définir le code</button>
      </form>
    </div>
  `;

  // Saisie du code « Accès Amirauté » (bouton à côté de Connexion)
  const admiraltyCodeOverlay = document.createElement('div');
  admiraltyCodeOverlay.className = 'auth-overlay';
  admiraltyCodeOverlay.id = 'admiraltyCodeOverlay';
  admiraltyCodeOverlay.innerHTML = `
    <div class="auth-modal" role="dialog" aria-modal="true" aria-labelledby="admiraltyCodeTitle">
      <button class="auth-close" id="admiraltyCodeCloseBtn" type="button" aria-label="Fermer">✕</button>
      <div class="auth-title" id="admiraltyCodeTitle">⚓ Accès Amirauté</div>
      <div class="auth-subtitle" id="admiraltyCodeSubtitle">Entrez le code d'accès donné par le Gérant.</div>

      <form class="auth-form active" id="admiraltyCodeEnterForm" novalidate>
        <div class="auth-field">
          <label for="admiraltyCodeInput">Code d'accès</label>
          <input type="password" id="admiraltyCodeInput" autocomplete="off" required>
        </div>
        <div class="auth-error" id="admiraltyCodeEnterError"></div>
        <button type="submit" class="auth-submit">Valider</button>
      </form>

      <div id="admiraltyCodeActive" hidden>
        <div class="auth-hint" style="margin-bottom:14px;">Vous avez actuellement les accès du rôle Amirauté (consultation uniquement).</div>
        <button type="button" class="auth-submit" id="admiraltyCodeLeaveBtn">Quitter l'accès Amirauté</button>
      </div>
    </div>
  `;

  const settingsOverlay = document.createElement('div');
  settingsOverlay.className = 'auth-overlay';
  settingsOverlay.id = 'settingsOverlay';
  settingsOverlay.innerHTML = `
    <div class="auth-modal" role="dialog" aria-modal="true" aria-labelledby="settingsTitle">
      <button class="auth-close" id="settingsCloseBtn" type="button" aria-label="Fermer">✕</button>
      <div class="auth-title" id="settingsTitle">Mon profil</div>
      <div class="auth-subtitle">Modifiez votre pseudo.</div>

      <form class="auth-form active" id="settingsForm" novalidate>
        <div class="auth-field">
          <label for="settingsPseudo">Pseudo</label>
          <input type="text" id="settingsPseudo" autocomplete="nickname" required>
        </div>
        <div class="auth-error" id="settingsError"></div>
        <div class="auth-success" id="settingsSuccess"></div>
        <button type="submit" class="auth-submit">Enregistrer</button>
      </form>

      <div class="auth-section-title">Discord</div>
      <div class="auth-discord-block" style="margin-top:10px;">
        <div class="auth-discord-linked" id="settingsDiscordLinked" hidden></div>
        <button type="button" class="auth-discord-btn" id="settingsDiscordLinkBtn">${DISCORD_ICON_SVG}<span>Lier mon compte Discord</span></button>
        <button type="button" class="auth-discord-unlink" id="settingsDiscordUnlinkBtn" hidden>Délier Discord</button>
        <button type="button" class="auth-discord-unlink" id="settingsMailUnlinkBtn" hidden>Délier l'adresse mail</button>
        <div class="auth-hint" id="settingsDiscordHint"></div>
        <div class="auth-error" id="settingsDiscordError"></div>
      </div>

      <div id="settingsPwdSection" hidden>
        <div class="auth-section-title">Connexion par adresse mail</div>
        <form class="auth-form active" id="settingsPwdForm" novalidate style="margin-top:10px;">
          <div class="auth-field" id="settingsPwdEmailField">
            <label for="settingsPwdEmail">Adresse mail</label>
            <input type="email" id="settingsPwdEmail" autocomplete="email">
          </div>
          <div class="auth-field">
            <label for="settingsPwdNew">Définir un mot de passe</label>
            <input type="password" id="settingsPwdNew" autocomplete="new-password">
          </div>
          <div class="auth-hint" id="settingsPwdHint"></div>
          <div class="auth-error" id="settingsPwdError"></div>
          <div class="auth-success" id="settingsPwdSuccess"></div>
          <button type="submit" class="auth-submit">Ajouter la connexion par mail</button>
        </form>
      </div>
    </div>
  `;

  const menuOverlay = document.createElement('div');
  menuOverlay.className = 'auth-overlay';
  menuOverlay.id = 'menuOverlay';
  menuOverlay.innerHTML = `
    <div class="auth-modal menu-modal" role="dialog" aria-modal="true" aria-labelledby="menuTitle">
      <div class="menu-head">
        <button class="auth-close" id="menuCloseBtn" type="button" aria-label="Fermer">✕</button>
        <div class="menu-head-row">
          <div class="menu-crest" id="menuCrest" aria-hidden="true">⭐</div>
          <div>
            <div class="auth-title" id="menuTitle">Menu Gérant</div>
            <div class="auth-subtitle" id="menuSubtitle">Basculez le mode d'affichage du site.</div>
            <span class="menu-role" id="menuRole"></span>
          </div>
        </div>
        <div class="menu-search" id="menuSearch">
          <span class="menu-search-icon" aria-hidden="true">⌕</span>
          <input type="search" id="menuSearchInput" placeholder="Rechercher une page…" autocomplete="off" aria-label="Rechercher une page du menu">
          <span class="menu-kbd" aria-hidden="true">/</span>
        </div>
      </div>
      <div class="menu-body">
        <button type="button" class="menu-mode" id="modeToggleBtn" role="switch" aria-checked="false">
          <span class="menu-mode-icon" aria-hidden="true">✎</span>
          <span class="menu-mode-text"><strong>Mode modification</strong><small id="modeToggleHint">Désactivé : le site s'affiche en mode visionnage.</small></span>
          <span class="menu-switch" aria-hidden="true"></span>
        </button>
        ${MENU_GROUPS.map(function (g) {
          const groupPages = MENU_PAGES.filter(function (p) { return p.inMenu !== false && p.group === g; });
          // Rubrique encore sans page : affichée avec un message d'attente
          if (!groupPages.length) {
            return '<section class="menu-group" data-menu-group data-menu-group-empty>'
              + '<div class="menu-group-title">' + g + '</div>'
              + '<p class="menu-group-empty">Aucune page pour le moment.</p></section>';
          }
          return '<section class="menu-group" data-menu-group>'
            + '<div class="menu-group-title">' + g + '</div><div class="menu-grid">'
            + groupPages.map(function (p) {
              return '<a href="' + p.href + '" class="menu-card" data-menu-page="' + p.href + '"'
                + ' data-search="' + (p.name + ' ' + p.desc + ' ' + g).toLowerCase() + '">'
                + '<span class="menu-card-icon" aria-hidden="true">' + menuIconSvg(p) + '</span>'
                + '<span class="menu-card-text"><span class="menu-card-name">' + p.name + '</span>'
                + '<span class="menu-card-desc">' + p.desc + '</span></span>'
                + '<span class="menu-card-arrow" aria-hidden="true">→</span></a>';
            }).join('')
            + '</div></section>';
        }).join('')}
        <div class="menu-empty" id="menuEmpty"><span>🔭</span>Aucune page ne correspond.</div>
        <div id="menuPageExtra"></div>
      </div>
      <div class="menu-foot" aria-hidden="true">
        <span><kbd>/</kbd>rechercher · <kbd>↑↓</kbd>naviguer · <kbd>Entrée</kbd>ouvrir</span>
        <span><kbd>Échap</kbd>fermer</span>
      </div>
    </div>
  `;

  // ── Gestion des accès : un seul panneau à onglets ─────────────
  // Les 4 gestions (Gérants, Officiers, Administratif, Amirauté) sont
  // regroupées ici : le contenu de chaque fenêtre ci-dessus est déplacé
  // tel quel dans un onglet (mêmes champs, mêmes identifiants).
  const MANAGE_TABS = [
    { id: 'admin',          icon: '🛠️', label: 'Gérants',       overlay: adminOverlay },
    { id: 'officer',        icon: '🎖️', label: 'Officiers',     overlay: officerOverlay },
    { id: 'administrative', icon: '📁', label: 'Administratif', overlay: administrativeOverlay },
    { id: 'admiralty',      icon: '⚓', label: 'Amirauté',      overlay: admiraltyOverlay }
  ];
  const manageOverlay = document.createElement('div');
  manageOverlay.className = 'auth-overlay';
  manageOverlay.id = 'manageOverlay';
  manageOverlay.innerHTML = `
    <div class="auth-modal manage-modal" role="dialog" aria-modal="true" aria-labelledby="manageTitle">
      <div class="manage-head">
        <button class="auth-close" id="manageCloseBtn" type="button" aria-label="Fermer">✕</button>
        <div class="auth-title" id="manageTitle">🛡️ Gestion des accès</div>
        <div class="auth-subtitle">Rôles et accès du site, synchronisés pour tout le monde.</div>
        <div class="manage-tabs" role="tablist" aria-label="Gestions">
          ${MANAGE_TABS.map(function (t) {
            return '<button type="button" class="manage-tab" role="tab" id="manageTab-' + t.id + '" data-manage-tab="' + t.id + '"'
              + ' aria-selected="false" aria-controls="managePane-' + t.id + '" tabindex="-1">'
              + '<span class="manage-tab-ico" aria-hidden="true">' + t.icon + '</span>'
              + '<span class="manage-tab-label">' + t.label + '</span>'
              + '<span class="manage-tab-badge" data-manage-badge="' + t.id + '"></span></button>';
          }).join('')}
          <span class="manage-tabs-ink" aria-hidden="true"></span>
        </div>
      </div>
      <div class="manage-panes">
        ${MANAGE_TABS.map(function (t) {
          return '<section class="manage-pane" role="tabpanel" id="managePane-' + t.id + '" aria-labelledby="manageTab-' + t.id + '" hidden></section>';
        }).join('')}
      </div>
    </div>
  `;
  MANAGE_TABS.forEach(function (t) {
    const inner = t.overlay.querySelector('.auth-modal');
    inner.classList.add('manage-inner');
    inner.removeAttribute('role');
    inner.removeAttribute('aria-modal');
    // Longue explication des anciennes fenêtres : retirée du panneau
    const info = inner.querySelector('.auth-subtitle + .auth-hint');
    if (info) info.remove();
    // Au-dessus de la liste : nombre de personnes + recherche
    const list = inner.querySelector('.admin-list');
    if (list) {
      const bar = document.createElement('div');
      bar.className = 'manage-listbar';
      bar.innerHTML = '<span class="manage-count" data-manage-count="' + list.id + '"></span>'
        + '<input type="search" class="manage-search" data-manage-search="' + list.id + '" placeholder="🔍 Rechercher…" aria-label="Rechercher dans la liste" hidden>';
      list.parentNode.insertBefore(bar, list);
    }
    manageOverlay.querySelector('#managePane-' + t.id).appendChild(inner);
  });
  // Amirauté : copier le code actuel, générer un nouveau code
  (function () {
    const cur = manageOverlay.querySelector('#admiraltyCodeCurrent');
    const row = document.createElement('div');
    row.className = 'admiralty-code-row';
    cur.parentNode.insertBefore(row, cur);
    row.appendChild(cur);
    row.insertAdjacentHTML('beforeend', '<button type="button" class="manage-mini-btn" id="admiraltyCopyBtn" hidden>📋 Copier</button>');
    const input = manageOverlay.querySelector('#admiraltyCodeNew');
    const wrap = document.createElement('div');
    wrap.className = 'admiralty-code-row';
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);
    wrap.insertAdjacentHTML('beforeend', '<button type="button" class="manage-mini-btn" id="admiraltyGenBtn" title="Proposer un code au hasard">🎲 Générer</button>');
  })();

  document.body.appendChild(widget);
  document.body.appendChild(overlay);
  document.body.appendChild(manageOverlay);
  document.body.appendChild(admiraltyCodeOverlay);
  document.body.appendChild(settingsOverlay);
  document.body.appendChild(menuOverlay);

  const editModeToast = document.createElement('div');
  editModeToast.className = 'edit-mode-toast';
  editModeToast.id = 'editModeToast';
  editModeToast.textContent = "Mode modification actif : fermez-le depuis le bouton Menu pour changer de page.";
  document.body.appendChild(editModeToast);

  function q(id) { return document.getElementById(id); }

  const authBtn        = q('authBtn');
  const authUserMenu    = q('authUserMenu');
  const authManageBtn   = q('authManageBtn');
  const authLogoutBtn   = q('authLogoutBtn');
  const adminCloseBtn   = q('adminCloseBtn');
  const adminAddForm    = q('adminAddForm');
  const adminList       = q('adminList');
  const officerCloseBtn = q('officerCloseBtn');
  const officerAddForm  = q('officerAddForm');
  const officerList     = q('officerList');
  const administrativeCloseBtn = q('administrativeCloseBtn');
  const administrativeAddForm  = q('administrativeAddForm');
  const administrativeList     = q('administrativeList');
  const admiraltyCloseBtn = q('admiraltyCloseBtn');
  const admiraltyBtn      = q('admiraltyBtn');
  const admiraltyCodeForm = q('admiraltyCodeForm');
  const admiraltyCodeEnterForm = q('admiraltyCodeEnterForm');
  const authSettingsBtn   = q('authSettingsBtn');
  const settingsCloseBtn  = q('settingsCloseBtn');
  const settingsForm      = q('settingsForm');
  const menuBtn        = q('menuBtn');
  const menuCloseBtn   = q('menuCloseBtn');
  const modeToggleBtn  = q('modeToggleBtn');
  const menuSearchInput = q('menuSearchInput');
  const authCloseBtn    = q('authCloseBtn');
  const authTabLogin    = q('authTabLogin');
  const authTabRegister = q('authTabRegister');
  const authFormLogin    = q('authFormLogin');
  const authFormRegister = q('authFormRegister');
  const authFormReset        = q('authFormReset');
  const authFormResetConfirm = q('authFormResetConfirm');
  const authForgotBtn         = q('authForgotBtn');
  const authResetBackBtn      = q('authResetBackBtn');
  const authResetConfirmBackBtn = q('authResetConfirmBackBtn');
  const authTabsEl = overlay.querySelector('.auth-tabs');

  function showError(el, msg) { el.textContent = msg; el.classList.add('show'); }
  function clearErrors() {
    ['authLoginError', 'authRegError', 'authResetError', 'authResetConfirmError', 'authDiscordError'].forEach(function (id) {
      q(id).classList.remove('show');
    });
    q('authResetSuccess').classList.remove('show');
  }

  const VIEW_SUBTITLES = {
    login: 'Connectez-vous pour accéder à votre espace.',
    register: 'Première connexion : créez votre compte (valable sur tous vos appareils).',
    reset: 'Recevez un lien par mail pour changer votre mot de passe.',
    resetConfirm: 'Recevez un lien par mail pour changer votre mot de passe.'
  };

  function showView(view) {
    authTabsEl.style.display = (view === 'login' || view === 'register') ? 'flex' : 'none';
    authTabLogin.classList.toggle('active', view === 'login');
    authTabRegister.classList.toggle('active', view === 'register');
    authFormLogin.classList.toggle('active', view === 'login');
    authFormRegister.classList.toggle('active', view === 'register');
    authFormReset.classList.toggle('active', view === 'reset');
    authFormResetConfirm.classList.toggle('active', view === 'resetConfirm');
    q('authDiscordBlock').hidden = !(view === 'login' || view === 'register');
    q('authSubtitle').textContent = VIEW_SUBTITLES[view];
  }

  function openModal() {
    clearErrors();
    showView(getAccounts().length === 0 ? 'register' : 'login');
    overlay.classList.add('open');
    requestAnimationFrame(function () { overlay.classList.add('show'); });
    document.body.style.overflow = 'hidden';
    setTimeout(function () {
      const input = overlay.querySelector('.auth-form.active input');
      if (input) input.focus();
    }, 60);
  }

  function closeModal() {
    overlay.classList.remove('show');
    document.body.style.overflow = '';
    setTimeout(function () { overlay.classList.remove('open'); }, 250);
  }

  function updateWidget() {
    const session = getSession();
    if (session) {
      const role = session.role || getRole(session.email);
      const isAdmin = role === 'Gérant';
      const isOfficer = role === 'Officier';
      const isAdmiralty = role === 'Amirauté';
      q('authBtnIcon').textContent = isAdmin ? '👑' : '👤';
      q('authBtnText').textContent = session.pseudo;
      q('authBtnCaret').style.display = 'inline';
      q('authUserName').textContent = session.pseudo;
      q('authUserEmail').textContent = isPlaceholderEmail(session.email) ? '' : session.email;
      q('authUserDiscord').textContent = session.discord ? 'Discord : @' + session.discord.username : '';
      const roleEl = q('authUserRole');
      roleEl.textContent = role;
      roleEl.classList.toggle('show', role !== 'Membre');
      q('authUserVerify').hidden = session.verified !== false;
      authManageBtn.classList.toggle('show', isAdmin);
      // Gérance administrative : bouton Menu seulement si au moins une page du Menu lui est ouverte
      const hasPages = role === ROLE_ADMINISTRATIVE && getSessionPages().some(function (p) {
        return MENU_PAGES.some(function (m) { return m.href === p && m.inMenu !== false; });
      });
      menuBtn.classList.toggle('show', isAdmin || isOfficer || isAdmiralty || hasPages);
    } else {
      q('authBtnIcon').textContent = '🔐';
      q('authBtnText').textContent = 'Connexion';
      q('authBtnText').title = '';
      q('authBtnCaret').style.display = 'none';
      authUserMenu.classList.remove('open');
      authManageBtn.classList.remove('show');
      menuBtn.classList.remove('show');
    }

    // Accès Amirauté par code : bouton Menu, et bouton « Accès Amirauté »
    // (caché pour un Gérant / Officier / Amirauté par compte)
    const ownRole = session ? (session.role || getRole(session.email)) : null;
    const codeAccess = hasAdmiraltyCodeAccess();
    if (effectiveRole() === 'Amirauté') menuBtn.classList.add('show');
    admiraltyBtn.hidden = ownRole === 'Gérant' || ownRole === 'Officier';
    admiraltyBtn.classList.toggle('active', codeAccess);
    q('admiraltyBtnText').textContent = codeAccess ? 'Amirauté ✓' : 'Accès Amirauté';

    applyReadOnly();
    applyDiscordPageLock();
    updateMyFicheBtn();
  }

  // ── Lecture seule (rôle Amirauté) ─────────────────────────────
  // L'Amirauté voit tout, mais ne peut utiliser que le menu de
  // navigation, le bouton Menu / menu Officier et son menu de compte.
  // Ailleurs, les champs de saisie, les boutons et les envois de
  // formulaire sont bloqués. Restent utilisables : les liens, les
  // éléments de consultation (chapitres dépliables, fiches…) et ce qui
  // est marqué data-view-only (onglets et recherche de l'effectif…).
  const READONLY_ALLOWED = 'nav, .nav-links, .nav-toggle, .auth-widget, #menuOverlay, #settingsOverlay, #authOverlay, #admiraltyCodeOverlay, [data-view-only], .modal-close';
  const READONLY_BLOCKED = 'button, input, select, textarea, [contenteditable=""], [contenteditable="true"], [data-action], [role="button"], [role="option"]';

  function readOnlyBlocks(target) {
    if (!document.body.classList.contains('role-readonly')) return false;
    if (!target || !target.closest) return false;
    if (target.closest(READONLY_ALLOWED)) return false;
    return !!target.closest(READONLY_BLOCKED);
  }

  function blockReadOnly(e) {
    if (e.type === 'submit') {
      if (e.target.closest && e.target.closest(READONLY_ALLOWED)) return;
      if (!document.body.classList.contains('role-readonly')) return;
    } else if (!readOnlyBlocks(e.target)) {
      return;
    }
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.type === 'focusin' && e.target.blur) {
      const el = e.target;
      setTimeout(function () { el.blur(); }, 0);
    }
  }

  ['click', 'dblclick', 'mousedown', 'pointerdown', 'touchstart', 'keydown', 'input', 'change', 'submit', 'focusin', 'paste', 'drop']
    .forEach(function (type) { window.addEventListener(type, blockReadOnly, { capture: true, passive: false }); });

  const readOnlyStyle = document.createElement('style');
  readOnlyStyle.textContent =
    'body.role-readonly :is(button, input, select, textarea, [data-action]):not(:is(nav, .nav-links, .auth-widget, #menuOverlay, #settingsOverlay, #authOverlay, #admiraltyCodeOverlay, [data-view-only]) *):not(nav *):not([data-view-only]):not(.modal-close):not(.nav-toggle) {' +
    ' cursor: not-allowed !important; opacity: 0.55; }' +
    // Boutons d'action des pages de réponses : masqués pour l'Amirauté
    'body.role-readonly .report-delete-btn, body.role-readonly .report-read-btn, body.role-readonly .report-verify-btn, body.role-readonly .b-del-btn { display: none !important; }';
  document.head.appendChild(readOnlyStyle);

  function applyReadOnly() {
    document.body.classList.toggle('role-readonly', effectiveRole() === 'Amirauté');
  }

  // ── Session = compte Firebase connecté + rôle lu dans la base ──
  // La copie gardée dans le navigateur (getSession) ne sert qu'à
  // afficher la page sans attendre : elle ne donne aucun droit, les
  // règles de la base revérifient tout. Elle est réécrite ici dès que
  // Firebase a confirmé l'identité.
  let legacyMigrationDone = false;
  let refreshRunning = null;
  let refreshAgain = false;

  function refreshSessionRole() {
    if (refreshRunning) { refreshAgain = true; return refreshRunning; }
    refreshRunning = doRefreshSessionRole().catch(function () { /* réseau : on garde l'affichage */ })
      .then(function () {
        refreshRunning = null;
        if (refreshAgain) { refreshAgain = false; return refreshSessionRole(); }
      });
    return refreshRunning;
  }

  async function doRefreshSessionRole() {
    await authReady;
    const u = currentUser();
    if (!u || u.isAnonymous) {
      if (getSession()) clearSession();
      updateWidget();
      return;
    }
    let claims = {};
    try { claims = (await u.getIdTokenResult()).claims || {}; } catch (e) { claims = {}; }
    const discordOnly = !u.email && !!claims.discordId;
    const email = u.email || (claims.vemail ? String(claims.vemail) : '') || (discordOnly ? DISCORD_EMAIL_PREFIX + claims.discordId : '');
    // Seul le rôle Gérant exige une adresse confirmée (les règles exigent la
    // même chose) : les membres n'ont aucun mail à valider
    const verified = !!u.emailVerified || !!claims.vemail;
    await reloadAccess();
    const wanted = getRole(email);
    const needsVerify = wanted === 'Gérant' && !verified;
    const role = needsVerify ? 'Membre' : wanted;
    const local = findAccount(email);
    const pseudo = u.displayName || (local && local.pseudo) || String(email).split('@')[0].replace(DISCORD_EMAIL_PREFIX, 'Membre ');

    const s = {
      uid: u.uid,
      email: email,
      pseudo: pseudo,
      role: role,
      pages: sessionPagesFor(email, role),
      verified: !needsVerify,
      hasPassword: (u.providerData || []).some(function (p) { return p && p.providerId === 'password'; })
    };
    const d = await dbGet('discordRoles/' + encodeURIComponent(u.uid));
    if (d && d.id) {
      s.discord = {
        id: String(d.id), username: d.username || '', globalName: d.globalName || '', avatar: d.avatar || '',
        hasRole: d.hasRole === true, roleCheckedAt: d.checkedAt || 0
      };
    }
    if (JSON.stringify(getSession()) !== JSON.stringify(s)) setSession(s);
    if (!discordOnly) rememberLocalAccount(email, pseudo);
    updateWidget();
    if (isListedRole(role)) upsertRemotePseudo(email, pseudo);
    // Ancien format des rôles : recopié une fois par un Gérant
    if (role === 'Gérant' && !legacyMigrationDone) {
      legacyMigrationDone = true;
      migrateLegacyData().then(function (did) { if (did) return reloadAccess(); }).catch(function () { legacyMigrationDone = false; });
    }
  }

  // Compte connu sur cet appareil : sert à se connecter avec son pseudo.
  // L'ancienne empreinte de mot de passe est retirée (inutile une fois
  // le compte dans Firebase).
  function rememberLocalAccount(email, pseudo) {
    if (!email) return;
    const accounts = getAccounts();
    const idx = accounts.findIndex(function (a) { return lc(a.email) === lc(email); });
    const entry = { email: email, pseudo: pseudo };
    if (idx === -1) accounts.push(entry);
    else if (accounts[idx].pseudo === pseudo && !accounts[idx].passHash && !accounts[idx].discord) return;
    else accounts[idx] = entry;
    saveAccounts(accounts);
  }

  async function finishNewFirebaseAccount(user, email, pseudo) {
    try { await user.updateProfile({ displayName: pseudo }); } catch (e) { /* pseudo repris plus tard */ }
    rememberLocalAccount(email, pseudo);
    await refreshSessionRole();
    // Mail de confirmation : uniquement pour le Gérant (seul rôle qui l'exige)
    const s = getSession();
    if (s && s.verified === false) {
      try { await user.sendEmailVerification(); } catch (e) { /* bouton « Renvoyer le mail » */ }
    }
  }

  // « Mot de passe oublié » pour un compte qui n'existe pas encore en
  // ligne : création avec un mot de passe aléatoire, sur une instance
  // Firebase à part pour ne pas toucher à la connexion de cet onglet.
  // Le pseudo connu sur cet appareil est repris s'il existe.
  let resetAuth = null;
  async function ensureOnlineAccountForReset(email) {
    if (!resetAuth) {
      const fb = window.firebase;
      const app = fb.apps.find(function (a) { return a.name === 'reset'; }) || fb.initializeApp(fb.app().options, 'reset');
      resetAuth = fb.auth(app);
      try { await resetAuth.setPersistence(fb.auth.Auth.Persistence.NONE); } catch (e) { /* ignore */ }
    }
    try {
      const cred = await resetAuth.createUserWithEmailAndPassword(email, randomPassword());
      const local = findAccount(email);
      if (local && local.pseudo) {
        try { await cred.user.updateProfile({ displayName: local.pseudo }); } catch (e) { /* repris plus tard */ }
      }
      try { await resetAuth.signOut(); } catch (e) { /* ignore */ }
    } catch (err) {
      // Déjà en ligne : le lien sera envoyé normalement
      if (err && err.code === 'auth/email-already-in-use') return;
      throw err;
    }
  }

  function authUnavailableMessage() {
    return isAuthConfigured()
      ? 'Connexion sécurisée indisponible pour le moment (réseau ?). Rechargez la page.'
      : "La connexion n'est pas encore configurée sur ce site (clé Firebase manquante). Contactez un administrateur.";
  }

  function authErrorMessage(err) {
    const code = (err && err.code) || '';
    const map = {
      'auth/invalid-email': 'Adresse mail invalide.',
      'auth/user-not-found': 'Adresse ou mot de passe incorrect.',
      'auth/wrong-password': 'Adresse ou mot de passe incorrect.',
      'auth/invalid-credential': 'Adresse ou mot de passe incorrect.',
      'auth/invalid-login-credentials': 'Adresse ou mot de passe incorrect.',
      'auth/user-disabled': 'Ce compte a été désactivé.',
      'auth/weak-password': 'Mot de passe trop faible (6 caractères minimum).',
      'auth/email-already-in-use': 'Un compte existe déjà avec cette adresse.',
      'auth/too-many-requests': 'Trop de tentatives. Réessayez dans quelques minutes.',
      'auth/network-request-failed': 'Réseau indisponible. Réessayez.',
      'auth/operation-not-allowed': 'Ce mode de connexion n\'est pas activé dans Firebase. Contactez un administrateur.',
      'auth/requires-recent-login': 'Par sécurité, reconnectez-vous puis réessayez.',
      'auth/credential-already-in-use': 'Cette adresse est déjà utilisée par un autre compte.',
      'auth/provider-already-linked': 'Une connexion par mail existe déjà sur ce compte.'
    };
    return map[code] || ((err && err.message) ? err.message : 'Erreur de connexion.') + (code && !map[code] ? ' (' + code + ')' : '');
  }

  // Démarre Firebase Authentication et suit le compte connecté
  async function initFirebaseAuth() {
    if (!isAuthConfigured() || !isFirebaseConfigured()) { markAuthReady(); return; }
    // Si le SDK ne répond pas, la page continue sans compte
    setTimeout(markAuthReady, 10000);
    try {
      if (!window.firebase || !window.firebase.auth) {
        const base = 'https://www.gstatic.com/firebasejs/' + FIREBASE_SDK_VERSION + '/';
        await loadScript(base + 'firebase-app-compat.js');
        await loadScript(base + 'firebase-auth-compat.js');
      }
      const fb = window.firebase;
      const app = fb.apps && fb.apps.length ? fb.app() : fb.initializeApp({
        apiKey: FIREBASE_API_KEY,
        authDomain: FIREBASE_PROJECT_ID + '.firebaseapp.com',
        projectId: FIREBASE_PROJECT_ID,
        databaseURL: FIREBASE_DB_URL
      });
      fbAuth = fb.auth(app);
      fbAuth.languageCode = 'fr';
      let first = true;
      let lastUid = null;
      fbAuth.onAuthStateChanged(function (u) {
        const uid = u ? u.uid : null;
        markAuthReady();
        refreshSessionRole();
        if (first) { first = false; lastUid = uid; return; }
        if (uid !== lastUid) {
          lastUid = uid;
          document.dispatchEvent(new CustomEvent('327th-auth-change'));
        }
      });
    } catch (e) {
      markAuthReady();
    }
  }

  // Adresse confirmée dans un autre onglet (lien du mail) : pris en
  // compte au retour sur la page, sans se reconnecter
  async function checkEmailVerified() {
    const u = currentUser();
    if (!u || u.isAnonymous || u.emailVerified || !u.email) return;
    try {
      await u.reload();
      if (fbAuth.currentUser && fbAuth.currentUser.emailVerified) {
        await fbAuth.currentUser.getIdToken(true);   // jeton avec email_verified = true
        await refreshSessionRole();
        document.dispatchEvent(new CustomEvent('327th-auth-change'));
      }
    } catch (e) { /* réessayé au prochain retour */ }
  }
  window.addEventListener('focus', checkEmailVerified);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') checkEmailVerified();
  });

  // Carte d'une personne dans « Gestion des accès » (Gérants, Officiers,
  // Administratif) : initiale colorée, pseudo, adresse, badges.
  function memberItem(entry, extraHtml) {
    const session = getSession();
    const me = !!session && String(session.email || '').toLowerCase() === entry.email.toLowerCase();
    const remotePseudo = getRemotePseudo(entry.email);
    const name = remotePseudo || entry.email.split('@')[0];
    const initial = (name.replace(/[^0-9A-Za-zÀ-ÿ]/g, '').charAt(0) || '?').toUpperCase();
    let h = 0;
    for (let i = 0; i < entry.email.length; i++) h = (h * 31 + entry.email.charCodeAt(i)) >>> 0;
    const removeBtn = entry.removable
      ? '<button type="button" class="admin-remove-btn" data-email="' + escapeHtml(entry.email) + '"' + (me ? ' data-self' : '') + '>Retirer</button>'
      : '<button type="button" class="admin-remove-btn" disabled title="Intégré au site : modifiable uniquement dans le code">🔒</button>';
    return '<div class="admin-list-item' + (extraHtml ? ' with-access' : '') + '" data-search="' + escapeHtml((name + ' ' + entry.email).toLowerCase()) + '">'
      + '<span class="member-avatar" style="--hue:' + (h % 360) + '" aria-hidden="true">' + escapeHtml(initial) + '</span>'
      + '<div class="admin-list-info">'
      +   '<div class="admin-list-pseudo">' + escapeHtml(name) + (me ? ' <span class="member-chip me">Vous</span>' : '') + '</div>'
      +   '<div class="admin-list-email">' + escapeHtml(entry.email) + '</div>'
      +   (remotePseudo && entry.removable ? '' : '<div class="member-chips">'
            + (remotePseudo ? '' : '<span class="member-chip">⏳ Jamais connecté</span>')
            + (entry.removable ? '' : '<span class="member-chip lock">🔒 Intégré au site</span>')
            + '</div>')
      + '</div>'
      + removeBtn
      + (extraHtml || '')
      + '</div>';
  }
  function emptyList(icon, text) {
    return '<div class="manage-empty"><span aria-hidden="true">' + icon + '</span>' + text + '</div>';
  }

  function renderAdminList() {
    const entries = ADMIN_EMAILS.map(function (e) { return { email: e, removable: false }; })
      .concat(remoteAdminEmailsCache.map(function (e) { return { email: e, removable: true }; }));
    adminList.innerHTML = entries.length
      ? entries.map(function (entry) { return memberItem(entry); }).join('')
      : emptyList('🛠️', 'Aucun Gérant pour le moment.');
  }

  // Chaque onglet de « Gestion des accès » recharge ses données quand on
  // l'affiche : toujours les plus fraîches (ne pas se contenter du cache
  // figé au chargement de la page, sinon un onglet resté ouvert affiche
  // des infos périmées).
  function loadAdminTab(focus) {
    q('adminAddError').classList.remove('show');
    adminAddForm.reset();
    adminList.innerHTML = '<div class="auth-hint">Chargement de la liste…</div>';
    if (focus) setTimeout(function () { q('adminAddEmail').focus({ preventScroll: true }); }, 80);
    Promise.all([fetchRemoteAdminEmails(), fetchRemotePseudos()]).then(renderAdminList);
  }

  function closeAdminModal() { closeManage(); }

  function renderOfficerList() {
    const entries = OFFICER_EMAILS.map(function (e) { return { email: e, removable: false }; })
      .concat(remoteOfficerEmailsCache.map(function (e) { return { email: e, removable: true }; }));

    // Pages réservées (restricted) : une case par page à ouvrir à l'Officier
    const restricted = MENU_PAGES.filter(function (p) { return p.restricted; });
    officerList.innerHTML = entries.length
      ? entries.map(function (entry) {
          const allowed = getOfficerPages(entry.email);
          const em = escapeHtml(entry.email);
          const access = '<details class="admin-access">'
            + '<summary><span>🔒 Pages réservées ouvertes</span><b class="access-count" data-access-count="' + em + '">' + allowed.length + ' / ' + restricted.length + '</b></summary>'
            + '<div class="access-grid">' + restricted.map(function (p) {
                return '<label class="admin-access-row">'
                  + '<input type="checkbox" data-access-email="' + em + '" data-access-page="' + p.href + '"'
                  + (allowed.indexOf(p.href) !== -1 ? ' checked' : '') + '>'
                  + '<span>' + p.label + '</span>'
                  + '</label>';
              }).join('') + '</div>'
            + '<div class="admin-access-status" data-access-status="' + em + '"></div>'
            + '</details>';
          return memberItem(entry, access);
        }).join('')
      : emptyList('🎖️', 'Aucun Officier pour le moment.');
  }

  function loadOfficerTab(focus) {
    q('officerAddError').classList.remove('show');
    officerAddForm.reset();
    officerList.innerHTML = '<div class="auth-hint">Chargement de la liste…</div>';
    if (focus) setTimeout(function () { q('officerAddEmail').focus({ preventScroll: true }); }, 80);
    Promise.all([fetchRemoteOfficerEmails(), fetchRemotePseudos(), fetchRemoteAdministrativeAccess()]).then(renderOfficerList);
  }

  function closeOfficerModal() { closeManage(); }

  function renderAdministrativeList() {
    const entries = ADMINISTRATIVE_EMAILS.map(function (e) { return { email: e, removable: false }; })
      .concat(remoteAdministrativeEmailsCache.map(function (e) { return { email: e, removable: true }; }));

    if (entries.length === 0) {
      administrativeList.innerHTML = emptyList('📁', 'Personne dans la Gérance administrative pour le moment.');
      return;
    }

    administrativeList.innerHTML = entries.map(function (entry) {
      // Pages du menu ouvertes à cette adresse : bloc dépliable, une
      // pastille par page (ouvert d'office tant qu'aucune n'est cochée)
      const allowed = getAdministrativePages(entry.email);
      const n = MENU_PAGES.filter(function (p) { return allowed.indexOf(p.href) !== -1; }).length;
      const em = escapeHtml(entry.email);
      const access = '<details class="admin-access"' + (n ? '' : ' open') + '>'
        + '<summary><span>🔑 Pages ouvertes</span><b class="access-count" data-access-count="' + em + '">' + n + ' / ' + MENU_PAGES.length + '</b></summary>'
        + '<div class="access-bulk">'
        +   '<button type="button" class="access-bulk-btn" data-access-bulk="all" data-email="' + em + '">Tout cocher</button>'
        +   '<button type="button" class="access-bulk-btn" data-access-bulk="none" data-email="' + em + '">Tout décocher</button>'
        + '</div>'
        + '<div class="access-grid">' + MENU_PAGES.map(function (p) {
            return '<label class="admin-access-row">'
              + '<input type="checkbox" data-access-email="' + em + '" data-access-page="' + p.href + '"'
              + (allowed.indexOf(p.href) !== -1 ? ' checked' : '') + '>'
              + '<span>' + p.label + '</span>'
              + '</label>';
          }).join('') + '</div>'
        + '<div class="admin-access-status" data-access-status="' + em + '"></div>'
        + '</details>';
      return memberItem(entry, access);
    }).join('');
  }

  function loadAdministrativeTab(focus) {
    q('administrativeAddError').classList.remove('show');
    administrativeAddForm.reset();
    administrativeList.innerHTML = '<div class="auth-hint">Chargement de la liste…</div>';
    if (focus) setTimeout(function () { q('administrativeAddEmail').focus({ preventScroll: true }); }, 80);
    Promise.all([fetchRemoteAdministrativeEmails(), fetchRemotePseudos(), fetchRemoteAdministrativeAccess()]).then(renderAdministrativeList);
  }

  function closeAdministrativeModal() { closeManage(); }

  function loadAdmiraltyTab() {
    q('admiraltyCodeError').classList.remove('show');
    q('admiraltyCodeSuccess').classList.remove('show');
    admiraltyCodeForm.reset();
    admiraltyCodeInfo = undefined;
    renderAdmiraltyCodeStatus();
    fetchAdmiraltyCode().then(renderAdmiraltyCodeStatus).catch(function (err) {
      q('admiraltyCodeCurrent').textContent = (err && err.message) || 'Lecture du code impossible.';
    });
  }

  function closeAdmiraltyModal() { closeManage(); }

  // ── Panneau « Gestion des accès » : ouverture et onglets ──────
  const MANAGE_LOADERS = { admin: loadAdminTab, officer: loadOfficerTab, administrative: loadAdministrativeTab, admiralty: loadAdmiraltyTab };
  const MANAGE_TAB_KEY = '327th_manage_tab';
  const manageInk = manageOverlay.querySelector('.manage-tabs-ink');
  let manageTab = null;

  function manageIndex(id) {
    return MANAGE_TABS.findIndex(function (t) { return t.id === id; });
  }
  // Trait doré sous l'onglet actif
  function moveManageInk(instant) {
    const b = manageOverlay.querySelector('.manage-tab.active');
    if (!b) return;
    manageInk.classList.toggle('no-anim', !!instant);
    manageInk.style.width = b.offsetWidth + 'px';
    manageInk.style.transform = 'translateX(' + b.offsetLeft + 'px)';
  }
  function showManageTab(id, focus) {
    const i = manageIndex(id);
    if (i === -1) return;
    const prev = manageIndex(manageTab);
    manageTab = id;
    try { localStorage.setItem(MANAGE_TAB_KEY, id); } catch (e) { /* stockage indisponible */ }
    manageOverlay.querySelectorAll('[data-manage-tab]').forEach(function (b) {
      const on = b.getAttribute('data-manage-tab') === id;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
    });
    MANAGE_TABS.forEach(function (t, j) {
      const pane = q('managePane-' + t.id);
      pane.classList.remove('enter-left', 'enter-right', 'enter-fade');
      pane.hidden = t.id !== id;
      if (pane.hidden) return;
      void pane.offsetWidth;   // relance l'animation d'entrée
      // Le contenu arrive du côté de l'onglet choisi
      pane.classList.add(prev === -1 ? 'enter-fade' : (j > prev ? 'enter-right' : 'enter-left'));
    });
    manageOverlay.querySelector('.manage-panes').scrollTop = 0;
    moveManageInk(prev === -1);
    MANAGE_LOADERS[id](focus);
  }
  function openManage(id) {
    let tab = id;
    if (!tab) { try { tab = localStorage.getItem(MANAGE_TAB_KEY); } catch (e) { tab = null; } }
    if (manageIndex(tab) === -1) tab = 'admin';
    manageOverlay.classList.add('open');
    requestAnimationFrame(function () { manageOverlay.classList.add('show'); moveManageInk(true); });
    document.body.style.overflow = 'hidden';
    manageTab = null;
    manageOverlay.querySelectorAll('.manage-search').forEach(function (s) { s.value = ''; });
    showManageTab(tab, true);
    updateManageCounts();
    if (tab !== 'admiralty') fetchAdmiraltyCode().then(updateManageCounts).catch(function () {});
  }
  function closeManage() {
    manageOverlay.classList.remove('show');
    document.body.style.overflow = '';
    setTimeout(function () { manageOverlay.classList.remove('open'); }, 250);
  }

  manageOverlay.querySelector('.manage-tabs').addEventListener('click', function (e) {
    const b = e.target.closest('[data-manage-tab]');
    if (b && b.getAttribute('data-manage-tab') !== manageTab) showManageTab(b.getAttribute('data-manage-tab'), true);
  });
  // Flèches gauche / droite pour passer d'un onglet à l'autre
  manageOverlay.querySelector('.manage-tabs').addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const n = MANAGE_TABS.length;
    const next = MANAGE_TABS[(manageIndex(manageTab) + (e.key === 'ArrowRight' ? 1 : n - 1)) % n].id;
    showManageTab(next, false);
    q('manageTab-' + next).focus();
  });
  q('manageCloseBtn').addEventListener('click', closeManage);
  manageOverlay.addEventListener('click', function (e) { if (e.target === manageOverlay) closeManage(); });
  window.addEventListener('resize', function () { if (manageOverlay.classList.contains('open')) moveManageInk(true); });

  // Compteurs sur les onglets (nombre de personnes, code Amirauté défini ou non)
  function updateManageCounts() {
    const counts = {
      admin: getAllAdminEmails().length,
      officer: getAllOfficerEmails().length,
      administrative: getAllAdministrativeEmails().length,
      admiralty: admiraltyCodeInfo === undefined ? '' : (admiraltyCodeInfo ? '✔' : '—')
    };
    Object.keys(counts).forEach(function (id) {
      const b = manageOverlay.querySelector('[data-manage-badge="' + id + '"]');
      if (b) { b.textContent = counts[id]; b.classList.toggle('on', counts[id] === '✔'); }
    });
  }

  // Liste : nombre de personnes, recherche (affichée à partir de 5 personnes)
  function refreshManageList(list) {
    const items = list.querySelectorAll('.admin-list-item');
    const search = manageOverlay.querySelector('[data-manage-search="' + list.id + '"]');
    const count = manageOverlay.querySelector('[data-manage-count="' + list.id + '"]');
    const term = search.value.trim().toLowerCase();
    let shown = 0;
    items.forEach(function (it) {
      const ok = !term || (it.getAttribute('data-search') || '').indexOf(term) !== -1;
      it.hidden = !ok;
      if (ok) shown++;
    });
    search.hidden = items.length < 5 && !term;
    count.textContent = !items.length ? ''
      : (term ? shown + ' / ' : '') + items.length + ' personne' + (items.length > 1 ? 's' : '');
    updateManageCounts();
  }
  manageOverlay.querySelectorAll('.admin-list').forEach(function (list) {
    new MutationObserver(function () { refreshManageList(list); }).observe(list, { childList: true });
  });
  manageOverlay.addEventListener('input', function (e) {
    const id = e.target.getAttribute && e.target.getAttribute('data-manage-search');
    if (id) refreshManageList(q(id));
  });

  // « Retirer » en deux clics : le premier arme le bouton (« Confirmer ? »),
  // le second retire vraiment. Écouté avant les listes (phase de capture).
  manageOverlay.addEventListener('click', function (e) {
    const btn = e.target.closest('.admin-remove-btn[data-email]');
    if (!btn || btn.disabled) return;
    if (btn.classList.contains('armed')) {
      clearTimeout(btn._disarm);
      btn.classList.remove('armed');
      return;   // second clic : la liste retire la personne
    }
    e.stopImmediatePropagation();
    e.preventDefault();
    manageOverlay.querySelectorAll('.admin-remove-btn.armed').forEach(function (b) {
      clearTimeout(b._disarm); b.classList.remove('armed'); b.textContent = 'Retirer';
    });
    btn.classList.add('armed');
    btn.textContent = btn.hasAttribute('data-self') ? '⚠ Me retirer ?' : 'Confirmer ?';
    btn.title = btn.hasAttribute('data-self') ? 'Vous perdrez ce rôle : cliquez à nouveau pour confirmer' : 'Cliquez à nouveau pour retirer';
    btn._disarm = setTimeout(function () {
      btn.classList.remove('armed');
      btn.textContent = 'Retirer';
      btn.title = '';
    }, 4000);
  }, true);

  // Administratif : « Tout cocher / Tout décocher », puis un seul
  // enregistrement (même chemin qu'une case cochée à la main)
  administrativeList.addEventListener('click', function (e) {
    const b = e.target.closest('[data-access-bulk]');
    if (!b) return;
    const email = b.getAttribute('data-email');
    const boxes = Array.prototype.filter.call(administrativeList.querySelectorAll('input[data-access-email]'),
      function (x) { return x.getAttribute('data-access-email') === email; });
    const on = b.getAttribute('data-access-bulk') === 'all';
    if (!boxes.length || boxes.every(function (x) { return x.checked === on; })) return;
    boxes.forEach(function (x) { x.checked = on; });
    boxes[0].dispatchEvent(new Event('change', { bubbles: true }));
  });
  // Compteur « n / 9 » mis à jour à chaque case (Administratif et Officiers)
  [administrativeList, officerList].forEach(function (list) {
    list.addEventListener('change', function (e) {
      const box = e.target.closest('input[data-access-email]');
      if (!box) return;
      const email = box.getAttribute('data-access-email');
      const boxes = Array.prototype.filter.call(list.querySelectorAll('input[data-access-email]'),
        function (x) { return x.getAttribute('data-access-email') === email; });
      const c = Array.prototype.find.call(list.querySelectorAll('[data-access-count]'),
        function (x) { return x.getAttribute('data-access-count') === email; });
      if (c) c.textContent = boxes.filter(function (x) { return x.checked; }).length + ' / ' + boxes.length;
    });
  });

  // Amirauté : copier le code actuel / proposer un code au hasard
  q('admiraltyCopyBtn').addEventListener('click', function () {
    const btn = this;
    const code = admiraltyCodeInfo && admiraltyCodeInfo.code;
    if (!code || !navigator.clipboard) return;
    navigator.clipboard.writeText(code).then(function () {
      btn.textContent = '✔ Copié';
      setTimeout(function () { btn.textContent = '📋 Copier'; }, 1500);
    });
  });
  q('admiraltyGenBtn').addEventListener('click', function () {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // sans 0/O, 1/I : plus facile à recopier
    const rnd = new Uint32Array(8);
    window.crypto.getRandomValues(rnd);
    const input = q('admiraltyCodeNew');
    input.value = Array.prototype.map.call(rnd, function (n) { return chars[n % chars.length]; }).join('');
    input.focus();
    input.select();
  });

  // Code actuel dans le panneau du Gérant (avec bouton pour le retirer)
  function renderAdmiraltyCodeStatus() {
    const cur = q('admiraltyCodeCurrent');
    const status = q('admiraltyCodeStatus');
    const clearBtn = q('admiraltyCodeClearBtn');
    if (admiraltyCodeInfo === undefined) {
      cur.className = 'admiralty-current none';
      cur.textContent = 'Chargement…';
      status.textContent = '';
      clearBtn.hidden = true;
      q('admiraltyCopyBtn').hidden = true;
      return;
    }
    if (!admiraltyCodeInfo) {
      cur.className = 'admiralty-current none';
      cur.textContent = 'Aucun code défini : personne n\'a l\'accès Amirauté.';
      status.textContent = '';
      clearBtn.hidden = true;
      q('admiraltyCopyBtn').hidden = true;
      updateManageCounts();
      return;
    }
    cur.className = 'admiralty-current';
    cur.textContent = admiraltyCodeInfo.code || '(code défini avant cette version : redéfinissez-le pour l\'afficher)';
    status.textContent = (admiraltyCodeInfo.updatedAt ? 'Défini le ' + new Date(admiraltyCodeInfo.updatedAt).toLocaleString('fr-FR') : 'Défini')
      + (admiraltyCodeInfo.updatedBy ? ' par ' + admiraltyCodeInfo.updatedBy : '') + '.';
    clearBtn.hidden = false;
    q('admiraltyCopyBtn').hidden = !admiraltyCodeInfo.code;
    updateManageCounts();
  }
  // ── Fenêtre « Accès Amirauté » (saisie du code) ──────────────
  function openAdmiraltyCodeModal() {
    const active = hasAdmiraltyCodeAccess();
    q('admiraltyCodeEnterError').classList.remove('show');
    admiraltyCodeEnterForm.reset();
    admiraltyCodeEnterForm.hidden = active;
    q('admiraltyCodeActive').hidden = !active;
    q('admiraltyCodeSubtitle').textContent = active
      ? 'Accès Amirauté actif sur ce navigateur.'
      : 'Entrez le code d\'accès donné par le Gérant.';
    admiraltyCodeOverlay.classList.add('open');
    requestAnimationFrame(function () { admiraltyCodeOverlay.classList.add('show'); });
    document.body.style.overflow = 'hidden';
    if (!active) setTimeout(function () { q('admiraltyCodeInput').focus(); }, 60);
  }

  function closeAdmiraltyCodeModal() {
    admiraltyCodeOverlay.classList.remove('show');
    document.body.style.overflow = '';
    setTimeout(function () { admiraltyCodeOverlay.classList.remove('open'); }, 250);
  }

  function openSettingsModal() {
    const session = getSession();
    q('settingsError').classList.remove('show');
    q('settingsSuccess').classList.remove('show');
    q('settingsPseudo').value = session ? session.pseudo : '';
    renderSettingsDiscord();
    settingsOverlay.classList.add('open');
    requestAnimationFrame(function () { settingsOverlay.classList.add('show'); });
    document.body.style.overflow = 'hidden';
    setTimeout(function () { q('settingsPseudo').focus(); }, 60);
  }

  function closeSettingsModal() {
    settingsOverlay.classList.remove('show');
    document.body.style.overflow = '';
    setTimeout(function () { settingsOverlay.classList.remove('open'); }, 250);
  }

  function updateModeToggleBtn() {
    const on = isEditMode();
    modeToggleBtn.setAttribute('aria-checked', on ? 'true' : 'false');
    q('modeToggleHint').textContent = on
      ? 'Activé : les éléments du site sont modifiables.'
      : "Désactivé : le site s'affiche en mode visionnage.";
  }

  // Filtre les cartes du Menu : pages autorisées pour le rôle + recherche.
  // Renumérote les cartes visibles pour l'animation en cascade.
  let menuAllowedPages = null;
  function filterMenu() {
    const term = menuSearchInput.value.trim().toLowerCase();
    let i = 0;
    menuOverlay.querySelectorAll('[data-menu-group]').forEach(function (group) {
      // Rubrique sans page : visible seulement hors recherche
      if (group.hasAttribute('data-menu-group-empty')) { group.hidden = !!term; return; }
      let any = false;
      group.querySelectorAll('.menu-card').forEach(function (a) {
        const allowed = !menuAllowedPages || menuAllowedPages.indexOf(a.getAttribute('data-menu-page')) !== -1;
        const show = allowed && (!term || a.getAttribute('data-search').indexOf(term) !== -1);
        a.hidden = !show;
        if (show) { a.style.setProperty('--i', i++); any = true; }
      });
      group.hidden = !any;
    });
    q('menuEmpty').classList.toggle('show', i === 0);
    return i;
  }
  function visibleMenuCards() {
    return Array.prototype.slice.call(menuOverlay.querySelectorAll('.menu-card:not([hidden])'));
  }

  function openMenuModal() {
    const role = effectiveRole() || 'Membre';
    const isAdmin = role === 'Gérant';
    const isAdministrative = role === ROLE_ADMINISTRATIVE;
    const isReadOnly = role === 'Amirauté';

    q('menuTitle').textContent = isAdmin ? 'Menu Gérant' : (isAdministrative ? 'Menu Administratif' : 'Menu Officier');
    q('menuSubtitle').textContent = isAdmin
      ? 'Outils de gestion et mode d\'affichage du site.'
      : (isReadOnly ? 'Consultation uniquement.'
        : (isAdministrative ? 'Pages ouvertes par le Gérant.' : 'Outils disponibles pour votre rôle.'));
    q('menuCrest').textContent = isAdmin ? '⭐' : (isReadOnly ? '⚓' : (isAdministrative ? '🗂️' : '🎖️'));
    const roleEl = q('menuRole');
    const session = getSession();
    roleEl.textContent = (session && session.pseudo ? session.pseudo + ' · ' : '') + role;
    roleEl.classList.toggle('readonly', isReadOnly);
    const canEdit = isAdmin && isEditablePage();
    modeToggleBtn.hidden = !canEdit;
    if (canEdit) updateModeToggleBtn();

    // Gérance administrative : seulement les pages cochées par le Gérant
    // Amirauté : toutes les pages sauf celles marquées noAdmiralty
    // Officier : toutes les pages sauf les réservées qui ne lui sont pas cochées
    menuAllowedPages = isAdmin ? null
      : MENU_PAGES.filter(function (p) { return canOpenMenuPage(p, role); }).map(function (p) { return p.href; });
    menuSearchInput.value = '';
    const here = currentPageFile();
    menuOverlay.querySelectorAll('.menu-card').forEach(function (a) {
      const current = a.getAttribute('data-menu-page') === here;
      a.classList.toggle('current', current);
      if (current) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    // La recherche n'est utile qu'avec assez de pages
    q('menuSearch').hidden = filterMenu() < 5;

    menuOverlay.classList.add('open');
    requestAnimationFrame(function () { menuOverlay.classList.add('show'); });
    document.body.style.overflow = 'hidden';
    // Focus direct sur la recherche (sauf écran tactile : évite le clavier)
    if (!q('menuSearch').hidden && window.matchMedia('(hover: hover)').matches) {
      setTimeout(function () { menuSearchInput.focus({ preventScroll: true }); }, 80);
    }
    document.dispatchEvent(new CustomEvent('327th-menu-open'));
  }

  function closeMenuModal() {
    menuOverlay.classList.remove('show');
    document.body.style.overflow = '';
    setTimeout(function () { menuOverlay.classList.remove('open'); }, 250);
    document.dispatchEvent(new CustomEvent('327th-menu-close'));
  }

  authBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    if (getSession()) {
      authUserMenu.classList.toggle('open');
    } else {
      openModal();
    }
  });

  document.addEventListener('click', function (e) {
    if (!widget.contains(e.target)) authUserMenu.classList.remove('open');
  });

  authLogoutBtn.addEventListener('click', async function () {
    localStorage.removeItem(KEY_DISCORD_TOKEN);
    clearSession();
    updateWidget();
    if (fbAuth) { try { await fbAuth.signOut(); } catch (e) { /* ignore */ } }
  });

  q('authResendVerifyBtn').addEventListener('click', async function () {
    const btn = this;
    const u = currentUser();
    if (!u || u.emailVerified) return;
    btn.disabled = true;
    try {
      await u.sendEmailVerification();
      btn.textContent = 'Mail envoyé ✔';
    } catch (e) {
      btn.textContent = e && e.code === 'auth/too-many-requests' ? 'Trop de demandes, réessayez plus tard' : 'Échec, réessayez';
      btn.disabled = false;
    }
  });

  // Ouvre « Gestion des accès » sur le dernier onglet utilisé
  authManageBtn.addEventListener('click', function () {
    authUserMenu.classList.remove('open');
    openManage();
  });

  authSettingsBtn.addEventListener('click', function () {
    authUserMenu.classList.remove('open');
    openSettingsModal();
  });

  authCloseBtn.addEventListener('click', closeModal);
  overlay.addEventListener('click', function (e) {
    if (e.target === overlay) closeModal();
  });
  adminCloseBtn.addEventListener('click', closeAdminModal);
  adminOverlay.addEventListener('click', function (e) {
    if (e.target === adminOverlay) closeAdminModal();
  });
  officerCloseBtn.addEventListener('click', closeOfficerModal);
  officerOverlay.addEventListener('click', function (e) {
    if (e.target === officerOverlay) closeOfficerModal();
  });
  administrativeCloseBtn.addEventListener('click', closeAdministrativeModal);
  administrativeOverlay.addEventListener('click', function (e) {
    if (e.target === administrativeOverlay) closeAdministrativeModal();
  });
  admiraltyBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    authUserMenu.classList.remove('open');
    openAdmiraltyCodeModal();
  });
  q('admiraltyCodeCloseBtn').addEventListener('click', closeAdmiraltyCodeModal);
  admiraltyCodeOverlay.addEventListener('click', function (e) {
    if (e.target === admiraltyCodeOverlay) closeAdmiraltyCodeModal();
  });

  // Saisie du code par le visiteur
  admiraltyCodeEnterForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    const errorEl = q('admiraltyCodeEnterError');
    errorEl.classList.remove('show');
    const code = q('admiraltyCodeInput').value.trim();
    if (!code) return showError(errorEl, 'Entrez le code.');

    const submitBtn = admiraltyCodeEnterForm.querySelector('.auth-submit');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Vérification…';
    try {
      // C'est la base qui compare le code : il n'est jamais lisible ici
      const ok = await claimAdmiraltyCode(code);
      if (!ok) return showError(errorEl, 'Code incorrect (ou aucun code défini pour le moment).');
      // Rechargement : chaque page se remet en place avec les accès Amirauté
      location.reload();
    } catch (err) {
      showError(errorEl, (err && err.message) || 'Vérification impossible. Réessayez.');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Valider';
    }
  });

  q('admiraltyCodeLeaveBtn').addEventListener('click', async function () {
    await leaveAdmiralty();
    location.reload();
  });

  // Le Gérant définit (ou supprime) le code
  admiraltyCodeForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    const errorEl = q('admiraltyCodeError');
    const successEl = q('admiraltyCodeSuccess');
    errorEl.classList.remove('show');
    successEl.classList.remove('show');
    if (effectiveRole() !== 'Gérant') return showError(errorEl, 'Seul le Gérant peut définir le code.');
    const code = q('admiraltyCodeNew').value.trim();
    // 8 caractères minimum : le code ne peut pas être deviné en quelques essais
    if (code.length < 8) return showError(errorEl, 'Le code doit contenir au moins 8 caractères (bouton « Générer » conseillé).');

    const submitBtn = admiraltyCodeForm.querySelector('.auth-submit');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Enregistrement…';
    try {
      const session = getSession();
      await saveAdmiraltyCode({
        code: code,                              // lisible par le Gérant seul (règles Firebase)
        hash: await hashAdmiraltyCode(code),     // comparée par la base aux accès des visiteurs
        updatedAt: Date.now(),
        updatedBy: (session && session.pseudo) || ''
      });
      admiraltyCodeForm.reset();
      renderAdmiraltyCodeStatus();
      successEl.textContent = 'Code enregistré. Les personnes qui avaient l\'ancien code n\'ont plus l\'accès.';
      successEl.classList.add('show');
    } catch (err) {
      showError(errorEl, (err && err.message) || 'Échec de l\'enregistrement. Réessayez.');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Définir le code';
    }
  });

  q('admiraltyCodeClearBtn').addEventListener('click', async function () {
    const errorEl = q('admiraltyCodeError');
    const successEl = q('admiraltyCodeSuccess');
    errorEl.classList.remove('show');
    successEl.classList.remove('show');
    if (effectiveRole() !== 'Gérant') return showError(errorEl, 'Seul le Gérant peut supprimer le code.');
    if (!confirm('Supprimer le code ? Plus personne n\'aura l\'accès Amirauté par code.')) return;
    try {
      await saveAdmiraltyCode(null);
      admiraltyCodeInfo = null;
      renderAdmiraltyCodeStatus();
      successEl.textContent = 'Code supprimé.';
      successEl.classList.add('show');
    } catch (err) {
      showError(errorEl, (err && err.message) || 'Échec de la suppression. Réessayez.');
    }
  });

  admiraltyCloseBtn.addEventListener('click', closeAdmiraltyModal);
  admiraltyOverlay.addEventListener('click', function (e) {
    if (e.target === admiraltyOverlay) closeAdmiraltyModal();
  });
  settingsCloseBtn.addEventListener('click', closeSettingsModal);
  settingsOverlay.addEventListener('click', function (e) {
    if (e.target === settingsOverlay) closeSettingsModal();
  });

  menuBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    authUserMenu.classList.remove('open');
    openMenuModal();
  });
  menuCloseBtn.addEventListener('click', closeMenuModal);
  menuOverlay.addEventListener('click', function (e) {
    if (e.target === menuOverlay) closeMenuModal();
  });
  modeToggleBtn.addEventListener('click', function () {
    setEditMode(!isEditMode());
    updateModeToggleBtn();
  });

  menuSearchInput.addEventListener('input', filterMenu);
  menuOverlay.addEventListener('keydown', function (e) {
    if (!menuOverlay.classList.contains('open')) return;
    const inSearch = e.target === menuSearchInput;
    const typing = !inSearch && e.target.matches && e.target.matches('input, textarea, select');
    if (typing) return;
    // Échap dans la recherche : vide d'abord le champ
    if (e.key === 'Escape' && inSearch && menuSearchInput.value) {
      e.stopPropagation();
      menuSearchInput.value = '';
      filterMenu();
      return;
    }
    if (e.key === '/' && !inSearch && !q('menuSearch').hidden) {
      e.preventDefault();
      menuSearchInput.focus();
      return;
    }
    if (e.key === 'Enter' && inSearch) {
      const first = visibleMenuCards()[0];
      if (first) { e.preventDefault(); first.click(); }
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const cards = visibleMenuCards();
      if (!cards.length) return;
      e.preventDefault();
      const idx = cards.indexOf(document.activeElement);
      const next = e.key === 'ArrowDown'
        ? (idx < 0 ? 0 : Math.min(idx + 1, cards.length - 1))
        : (idx <= 0 ? -1 : idx - 1);
      if (next < 0) { if (!q('menuSearch').hidden) menuSearchInput.focus(); }
      else cards[next].focus();
    }
  });

  window.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (manageOverlay.classList.contains('open')) return closeManage();
    if (admiraltyCodeOverlay.classList.contains('open')) return closeAdmiraltyCodeModal();
    if (settingsOverlay.classList.contains('open')) return closeSettingsModal();
    if (menuOverlay.classList.contains('open')) return closeMenuModal();
    if (overlay.classList.contains('open')) return closeModal();
  });

  settingsForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    const errorEl = q('settingsError');
    const successEl = q('settingsSuccess');
    errorEl.classList.remove('show');
    successEl.classList.remove('show');

    const session = getSession();
    if (!session) return;

    const newPseudo = q('settingsPseudo').value.trim();
    if (newPseudo.length < 3) return showError(errorEl, 'Le pseudo doit contenir au moins 3 caractères.');
    if (newPseudo.length > 40) return showError(errorEl, 'Le pseudo ne doit pas dépasser 40 caractères.');

    const u = currentUser();
    if (!u) return showError(errorEl, 'Session expirée : reconnectez-vous.');
    try {
      await u.updateProfile({ displayName: newPseudo });
    } catch (err) {
      return showError(errorEl, 'Échec de l\'enregistrement du pseudo. Réessayez.');
    }

    // Copie locale (connexion par pseudo sur cet appareil)
    const accounts = getAccounts();
    const idx = accounts.findIndex(function (a) { return lc(a.email) === lc(session.email); });
    if (idx !== -1) { accounts[idx].pseudo = newPseudo; saveAccounts(accounts); }
    session.pseudo = newPseudo;
    setSession(session);
    updateWidget();

    successEl.textContent = 'Pseudo mis à jour.';
    successEl.classList.add('show');
    setTimeout(closeSettingsModal, 700);

    const settingsRole = getRole(session.email);
    if (isListedRole(settingsRole)) upsertRemotePseudo(session.email, newPseudo);
  });

  adminAddForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    const errorEl = q('adminAddError');
    errorEl.classList.remove('show');

    const email = q('adminAddEmail').value.trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showError(errorEl, 'Adresse mail invalide.');

    await ensureRolesLoaded();
    if (getAllAdminEmails().indexOf(email) !== -1) return showError(errorEl, 'Cette adresse a déjà le rôle Gérant.');

    const submitBtn = adminAddForm.querySelector('.auth-submit');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Ajout en cours...';

    const updated = remoteAdminEmailsCache.concat([email]);
    try {
      await saveRemoteAdminEmails(updated);
      adminAddForm.reset();
      renderAdminList();
      refreshSessionRole();
      const knownAccount = findAccount(email);
      if (knownAccount) upsertRemotePseudo(knownAccount.email, knownAccount.pseudo).then(renderAdminList);
    } catch (err) {
      showError(errorEl, (err && err.message) || 'Échec de la sauvegarde. Réessayez.');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Ajouter comme Gérant';
    }
  });

  adminList.addEventListener('click', async function (e) {
    const btn = e.target.closest('.admin-remove-btn');
    if (!btn || btn.disabled) return;
    const email = btn.getAttribute('data-email');
    btn.disabled = true;
    btn.textContent = '...';

    const updated = remoteAdminEmailsCache.filter(function (e2) { return e2.toLowerCase() !== email.toLowerCase(); });
    try {
      await saveRemoteAdminEmails(updated);
      renderAdminList();
      refreshSessionRole();
    } catch (err) {
      btn.disabled = false;
      btn.textContent = 'Retirer';
    }
  });

  officerAddForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    const errorEl = q('officerAddError');
    errorEl.classList.remove('show');

    const email = q('officerAddEmail').value.trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showError(errorEl, 'Adresse mail invalide.');

    await ensureRolesLoaded();
    if (getAllOfficerEmails().indexOf(email) !== -1) return showError(errorEl, 'Cette adresse a déjà le rôle Officier.');

    const submitBtn = officerAddForm.querySelector('.auth-submit');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Ajout en cours...';

    const updated = remoteOfficerEmailsCache.concat([email]);
    try {
      await saveRemoteOfficerEmails(updated);
      officerAddForm.reset();
      renderOfficerList();
      refreshSessionRole();
      const knownAccount = findAccount(email);
      if (knownAccount) upsertRemotePseudo(knownAccount.email, knownAccount.pseudo).then(renderOfficerList);
    } catch (err) {
      showError(errorEl, (err && err.message) || 'Échec de la sauvegarde. Réessayez.');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Ajouter comme Officier';
    }
  });

  officerList.addEventListener('click', async function (e) {
    const btn = e.target.closest('.admin-remove-btn');
    if (!btn || btn.disabled) return;
    const email = btn.getAttribute('data-email');
    btn.disabled = true;
    btn.textContent = '...';

    const updated = remoteOfficerEmailsCache.filter(function (e2) { return e2.toLowerCase() !== email.toLowerCase(); });
    try {
      await saveRemoteOfficerEmails(updated);
      // Ses accès aux pages réservées partent avec lui (pas bloquant)
      if (getAdministrativePages(email).length) saveAdministrativeAccess(email, []).catch(function () {});
      renderOfficerList();
      refreshSessionRole();
    } catch (err) {
      btn.disabled = false;
      btn.textContent = 'Retirer';
    }
  });

  administrativeAddForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    const errorEl = q('administrativeAddError');
    errorEl.classList.remove('show');

    const email = q('administrativeAddEmail').value.trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showError(errorEl, 'Adresse mail invalide.');

    await ensureRolesLoaded();
    if (getAllAdministrativeEmails().indexOf(email) !== -1) return showError(errorEl, 'Cette adresse a déjà le rôle Gérance administrative.');

    const submitBtn = administrativeAddForm.querySelector('.auth-submit');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Ajout en cours...';

    const updated = remoteAdministrativeEmailsCache.concat([email]);
    try {
      await saveRemoteAdministrativeEmails(updated);
      administrativeAddForm.reset();
      renderAdministrativeList();
      refreshSessionRole();
      const knownAccount = findAccount(email);
      if (knownAccount) upsertRemotePseudo(knownAccount.email, knownAccount.pseudo).then(renderAdministrativeList);
    } catch (err) {
      showError(errorEl, (err && err.message) || 'Échec de la sauvegarde. Réessayez.');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Ajouter à la Gérance administrative';
    }
  });

  administrativeList.addEventListener('click', async function (e) {
    const btn = e.target.closest('.admin-remove-btn');
    if (!btn || btn.disabled) return;
    const email = btn.getAttribute('data-email');
    btn.disabled = true;
    btn.textContent = '...';

    const updated = remoteAdministrativeEmailsCache.filter(function (e2) { return e2.toLowerCase() !== email.toLowerCase(); });
    try {
      await saveRemoteAdministrativeEmails(updated);
      // Ses accès aux pages partent avec lui (pas bloquant)
      if (getAdministrativePages(email).length) saveAdministrativeAccess(email, []).catch(function () {});
      renderAdministrativeList();
      refreshSessionRole();
    } catch (err) {
      btn.disabled = false;
      btn.textContent = 'Retirer';
    }
  });

  // Case cochée / décochée : enregistre la liste des pages de l'adresse
  // (Administratif : pages du Menu ; Officiers : pages réservées)
  [administrativeList, officerList].forEach(function (list) {
  list.addEventListener('change', async function (e) {
    const box = e.target.closest('input[data-access-email]');
    if (!box) return;
    const email = box.getAttribute('data-access-email');
    const boxes = Array.prototype.filter.call(
      list.querySelectorAll('input[data-access-email]'),
      function (b) { return b.getAttribute('data-access-email') === email; }
    );
    const status = Array.prototype.find.call(
      list.querySelectorAll('[data-access-status]'),
      function (s) { return s.getAttribute('data-access-status') === email; }
    );
    const pages = boxes.filter(function (b) { return b.checked; })
      .map(function (b) { return b.getAttribute('data-access-page'); });

    boxes.forEach(function (b) { b.disabled = true; });
    status.className = 'admin-access-status';
    status.textContent = 'Enregistrement…';
    try {
      await saveAdministrativeAccess(email, pages);
      status.className = 'admin-access-status ok';
      status.textContent = 'Accès enregistrés.';
      refreshSessionRole();
    } catch (err) {
      // Échec : toutes les cases reviennent aux accès réellement enregistrés
      // (y compris après « Tout cocher / Tout décocher »)
      const saved = getAdministrativePages(email);
      boxes.forEach(function (b) { b.checked = saved.indexOf(b.getAttribute('data-access-page')) !== -1; });
      const count = Array.prototype.find.call(list.querySelectorAll('[data-access-count]'),
        function (c) { return c.getAttribute('data-access-count') === email; });
      if (count) count.textContent = boxes.filter(function (b) { return b.checked; }).length + ' / ' + boxes.length;
      status.className = 'admin-access-status error';
      status.textContent = (err && err.message) || 'Échec de la sauvegarde. Réessayez.';
    } finally {
      boxes.forEach(function (b) { b.disabled = false; });
    }
  });
  });

  authTabLogin.addEventListener('click', function () { clearErrors(); showView('login'); });
  authTabRegister.addEventListener('click', function () { clearErrors(); showView('register'); });

  authForgotBtn.addEventListener('click', function () {
    clearErrors();
    const idVal = q('authLoginId').value.trim();
    q('authResetId').value = idVal;
    showView('reset');
  });
  authResetBackBtn.addEventListener('click', function () { clearErrors(); showView('login'); });
  authResetConfirmBackBtn.addEventListener('click', function () { clearErrors(); showView('login'); });

  authFormRegister.addEventListener('submit', async function (e) {
    e.preventDefault();
    const errorEl = q('authRegError');
    errorEl.classList.remove('show');

    const email  = q('authRegEmail').value.trim();
    const pseudo = q('authRegPseudo').value.trim();
    const pwd    = q('authRegPwd').value;

    if (!email || !pseudo || !pwd) return showError(errorEl, 'Merci de remplir tous les champs.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showError(errorEl, 'Adresse mail invalide.');
    if (pseudo.length < 3) return showError(errorEl, 'Le pseudo doit contenir au moins 3 caractères.');
    if (pseudo.length > 40) return showError(errorEl, 'Le pseudo ne doit pas dépasser 40 caractères.');
    if (pwd.length < 6) return showError(errorEl, 'Le mot de passe doit contenir au moins 6 caractères.');
    if (!fbAuth) return showError(errorEl, authUnavailableMessage());

    const submitBtn = authFormRegister.querySelector('.auth-submit');
    submitBtn.disabled = true;
    try {
      const cred = await fbAuth.createUserWithEmailAndPassword(email, pwd);
      await finishNewFirebaseAccount(cred.user, email, pseudo);
      closeModal();
      authFormRegister.reset();
    } catch (err) {
      showError(errorEl, err && err.code === 'auth/email-already-in-use'
        ? 'Un compte existe déjà avec cette adresse : utilisez l\'onglet « Connexion » (ou « Mot de passe oublié »).'
        : authErrorMessage(err));
    } finally {
      submitBtn.disabled = false;
    }
  });

  authFormLogin.addEventListener('submit', async function (e) {
    e.preventDefault();
    const errorEl = q('authLoginError');
    errorEl.classList.remove('show');

    const idVal = q('authLoginId').value.trim();
    const pwd   = q('authLoginPwd').value;
    if (!idVal || !pwd) return showError(errorEl, 'Merci de remplir tous les champs.');
    if (!fbAuth) return showError(errorEl, authUnavailableMessage());

    // Pseudo : retrouvé parmi les comptes connus sur cet appareil
    const local = findAccount(idVal);
    let email = idVal;
    if (idVal.indexOf('@') === -1) {
      if (!local) return showError(errorEl, 'Pseudo inconnu sur cet appareil : connectez-vous avec votre adresse mail.');
      email = local.email;
    }
    if (isPlaceholderEmail(email)) {
      return showError(errorEl, "Ce compte a été créé avec Discord : utilisez « Se connecter avec Discord ».");
    }

    const submitBtn = authFormLogin.querySelector('.auth-submit');
    submitBtn.disabled = true;
    let migrated = false;
    try {
      try {
        await fbAuth.signInWithEmailAndPassword(email, pwd);
      } catch (err) {
        const code = err && err.code;
        const badLogin = code === 'auth/user-not-found' || code === 'auth/invalid-credential'
          || code === 'auth/invalid-login-credentials' || code === 'auth/wrong-password';
        // Migration : ancien compte de cet appareil + bon mot de passe →
        // le compte est créé dans Firebase (s'il n'y existe pas encore).
        const legacy = local || findAccount(email);
        if (!badLogin || !legacy || !legacy.passHash || (await hashPassword(pwd)) !== legacy.passHash) throw err;
        let cred;
        try {
          cred = await fbAuth.createUserWithEmailAndPassword(legacy.email, pwd);
        } catch (err2) {
          if (err2 && err2.code === 'auth/email-already-in-use') {
            throw new Error('Mot de passe incorrect. Ce compte existe déjà en ligne : utilisez le mot de passe choisi lors de la mise à jour, ou « Mot de passe oublié ».');
          }
          throw err2;
        }
        await finishNewFirebaseAccount(cred.user, legacy.email, legacy.pseudo);
        migrated = true;
      }
      await refreshSessionRole();
      closeModal();
      authFormLogin.reset();
      // Gérant à l'adresse pas encore confirmée : le menu l'indique
      const after = getSession();
      if (after && after.verified === false) authUserMenu.classList.add('open');
    } catch (err) {
      showError(errorEl, err && err.code ? authErrorMessage(err) : ((err && err.message) || 'Connexion impossible.'));
    } finally {
      submitBtn.disabled = false;
    }
  });

  authFormReset.addEventListener('submit', async function (e) {
    e.preventDefault();
    const errorEl = q('authResetError');
    const successEl = q('authResetSuccess');
    errorEl.classList.remove('show');
    successEl.classList.remove('show');

    const idVal = q('authResetId').value.trim();
    if (!idVal) return showError(errorEl, 'Merci de renseigner votre pseudo ou votre email.');
    if (!fbAuth) return showError(errorEl, authUnavailableMessage());

    let email = idVal;
    if (idVal.indexOf('@') === -1) {
      const account = findAccount(idVal);
      if (!account || isPlaceholderEmail(account.email)) return showError(errorEl, 'Pseudo inconnu sur cet appareil : entrez votre adresse mail.');
      email = account.email;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showError(errorEl, 'Adresse mail invalide.');

    const submitBtn = authFormReset.querySelector('.auth-submit');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Envoi en cours...';
    try {
      // Compte pas encore passé en ligne (ancien compte resté dans le
      // navigateur) : Firebase n'enverrait rien. On le crée d'abord, avec
      // un mot de passe aléatoire que personne ne connaît : le lien reçu
      // par mail permet au propriétaire de l'adresse d'en choisir un.
      await ensureOnlineAccountForReset(email);
      await fbAuth.sendPasswordResetEmail(email);
      successEl.textContent = 'Un lien pour choisir un nouveau mot de passe vient d\'être envoyé à ' + email
        + ' (pensez à regarder dans les spams).';
      successEl.classList.add('show');
    } catch (err) {
      showError(errorEl, authErrorMessage(err));
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Envoyer le lien';
    }
  });

  authFormResetConfirm.addEventListener('submit', async function (e) {
    e.preventDefault();
    const errorEl = q('authResetConfirmError');
    errorEl.classList.remove('show');

    // Ancien formulaire « code à 6 chiffres » : remplacé par le lien
    // envoyé par Firebase (formulaire précédent)
    localStorage.removeItem(KEY_RESET);
    clearErrors();
    showView('reset');
  });

  // ── Connexion / liaison Discord ─────────────────────────────
  // Flux OAuth2 « implicite » : Discord renvoie sur index.html avec un
  // jeton dans l'adresse (#access_token=…). Ce jeton est envoyé au
  // relais Cloudflare (« /auth/discord »), qui interroge LUI-MÊME
  // Discord (profil + grade sur le serveur du 327th) et écrit le
  // résultat dans Firebase « discordRoles/<uid> ». Le navigateur ne
  // peut donc pas s'inventer le grade : seules les données écrites par
  // le relais comptent pour les règles de la base.
  //  - Lier : ajoute le Discord au compte connecté.
  //  - Se connecter : le relais renvoie un jeton de connexion Firebase
  //    pour le compte lié (ou celui de l'adresse mail Discord vérifiée,
  //    ou un nouveau compte « Discord seul »).
  const KEY_DISCORD_NOTICE = '327th_discord_notice';

  function isDiscordConfigured() {
    return !!DISCORD_CLIENT_ID && DISCORD_CLIENT_ID.indexOf('REMPLACER') !== 0;
  }

  function discordAvatarUrl(d) {
    if (d && d.avatar) return 'https://cdn.discordapp.com/avatars/' + d.id + '/' + d.avatar + '.png?size=64';
    return 'https://cdn.discordapp.com/embed/avatars/0.png';
  }

  function randomState() {
    const bytes = new Uint8Array(16);
    (window.crypto || window.msCrypto).getRandomValues(bytes);
    return Array.from(bytes).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  }

  function startDiscordAuth(mode, errorEl) {
    if (errorEl) errorEl.classList.remove('show');
    if (!isDiscordConfigured()) {
      return showError(errorEl, "La connexion Discord n'est pas encore configurée sur ce site. Contactez un administrateur.");
    }
    if (location.protocol === 'file:') {
      return showError(errorEl, 'La connexion Discord ne fonctionne que sur le site en ligne.');
    }
    const u = currentUser();
    const state = randomState();
    localStorage.setItem(KEY_DISCORD_OAUTH, JSON.stringify({
      state: state,
      mode: mode,
      uid: mode === 'link' && u ? u.uid : null,
      returnTo: location.href.split('#')[0],
      at: Date.now()
    }));
    const params = new URLSearchParams({
      client_id: DISCORD_CLIENT_ID,
      response_type: 'token',
      redirect_uri: DISCORD_REDIRECT_URI,
      scope: 'identify email guilds.members.read',
      state: state,
      prompt: 'none'
    });
    location.assign('https://discord.com/oauth2/authorize?' + params.toString());
  }

  // Appel au relais : { mode: 'login' | 'link' | 'refresh' | 'unlink' | 'password' | 'unlink-mail', accessToken? }
  async function discordRelay(body) {
    let r;
    try {
      r = await fetch(DISCORD_RELAY_URL.replace(/\/+$/, '') + '/auth/discord', {
        method: 'POST',
        headers: await window.site327.relayHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(body)
      });
    } catch (e) {
      throw new Error('Relais Discord injoignable. Réessayez plus tard.');
    }
    let data = {};
    try { data = await r.json(); } catch (e) { data = {}; }
    if (!r.ok) throw new Error(data.error || ('Échec de la vérification Discord (' + r.status + ').'));
    return data;
  }

  async function handleDiscordCallback() {
    if (!location.hash || location.hash.indexOf('state=') === -1) return;
    const params = new URLSearchParams(location.hash.slice(1));
    const token = params.get('access_token');
    const oauthError = params.get('error');
    if (!token && !oauthError) return;

    let pending = null;
    try { pending = JSON.parse(localStorage.getItem(KEY_DISCORD_OAUTH)); } catch (e) { pending = null; }
    localStorage.removeItem(KEY_DISCORD_OAUTH);
    history.replaceState(null, '', location.pathname + location.search);

    const mode = pending && pending.mode === 'link' ? 'link' : 'login';
    const finish = function (notice) {
      localStorage.setItem(KEY_DISCORD_NOTICE, JSON.stringify(Object.assign({ mode: mode }, notice)));
      const here = location.href.split('#')[0];
      if (pending && pending.returnTo && pending.returnTo !== here) {
        location.replace(pending.returnTo);
      } else {
        showDiscordNotice();
      }
    };

    if (!pending || pending.state !== params.get('state') || Date.now() - pending.at > 15 * 60 * 1000) {
      return finish({ error: 'La demande de connexion Discord a expiré ou est invalide. Réessayez.' });
    }
    if (oauthError) {
      return finish({ error: oauthError === 'access_denied' ? 'Connexion Discord annulée.' : 'Discord a refusé la connexion (' + oauthError + ').' });
    }

    await authReady;
    if (!fbAuth) return finish({ error: authUnavailableMessage() });
    try {
      if (mode === 'link') {
        const u = currentUser();
        if (!u || u.isAnonymous || (pending.uid && pending.uid !== u.uid)) {
          throw new Error('Vous devez être connecté au compte à lier. Reconnectez-vous puis réessayez.');
        }
        await discordRelay({ mode: 'link', accessToken: token });
      } else {
        const data = await discordRelay({ mode: 'login', accessToken: token });
        if (!data.customToken) throw new Error('Réponse du relais invalide.');
        await fbAuth.signInWithCustomToken(data.customToken);
      }
    } catch (err) {
      return finish({ error: (err && err.message) || 'Échec de la connexion Discord.' });
    }
    // Gardé pour revérifier le grade plus tard (sans repasser par Discord)
    const expiresIn = parseInt(params.get('expires_in'), 10) || 3600;
    localStorage.setItem(KEY_DISCORD_TOKEN, JSON.stringify({ token: token, expiresAt: Date.now() + expiresIn * 1000 }));
    await refreshSessionRole();
    document.dispatchEvent(new CustomEvent('327th-auth-change'));
    finish({ success: mode === 'link' ? 'Compte Discord lié : vous pourrez désormais vous connecter avec Discord.' : '' });
  }

  function showDiscordNotice() {
    let notice = null;
    try { notice = JSON.parse(localStorage.getItem(KEY_DISCORD_NOTICE)); } catch (e) { notice = null; }
    localStorage.removeItem(KEY_DISCORD_NOTICE);
    updateWidget();
    if (!notice || (!notice.error && !notice.success)) return;
    if (notice.mode === 'link' && getSession()) {
      openSettingsModal();
      if (notice.error) showError(q('settingsDiscordError'), notice.error);
      else { const ok = q('settingsSuccess'); ok.textContent = notice.success; ok.classList.add('show'); }
    } else if (notice.error) {
      openModal();
      showView('login');
      showError(q('authDiscordError'), notice.error);
    }
  }

  // Adresse déjà connue du compte connecté : celle du compte, sinon celle
  // vérifiée par Discord (vide si Discord n'en a fourni aucune)
  function knownEmail() {
    const u = currentUser();
    if (u && u.email) return u.email;
    const s = getSession();
    return s && s.email && !isPlaceholderEmail(s.email) ? s.email : '';
  }

  function randomPassword() {
    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);
    return Array.from(bytes).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('') + 'Aa1!';
  }

  // Compte créé avec Discord : ajoute l'adresse vérifiée par Discord et ce
  // mot de passe (ou réunit ce compte avec le compte mail déjà existant à
  // la même adresse). Passe par le relais, car Firebase refuse au navigateur
  // d'ajouter une adresse à un compte (auth/operation-not-allowed).
  async function addMailLogin(password, keep) {
    const data = await discordRelay({ mode: 'password', password: password, keep: keep === true });
    if (!data.customToken) throw new Error('Réponse du relais invalide.');
    await fbAuth.signInWithCustomToken(data.customToken);
  }

  function renderSettingsDiscord() {
    const session = getSession();
    const d = (session && session.discord) || null;
    const known = knownEmail();
    const linkedEl = q('settingsDiscordLinked');
    linkedEl.hidden = !d;
    linkedEl.innerHTML = d
      ? '<img src="' + escapeHtml(discordAvatarUrl(d)) + '" alt=""><span>Lié à <strong>' + escapeHtml(d.globalName || d.username) + '</strong> (@' + escapeHtml(d.username) + ')'
        + (known ? '<span class="auth-discord-mail">' + (session.hasPassword === false ? 'Adresse fournie par Discord' : 'Adresse mail') + ' : <strong>' + escapeHtml(known) + '</strong></span>' : '') + '</span>'
      : '';
    q('settingsDiscordLinkBtn').hidden = !!d;
    q('settingsDiscordUnlinkBtn').hidden = !d;
    q('settingsMailUnlinkBtn').hidden = !d || !known;
    const noPwd = !!session && session.hasPassword === false;
    q('settingsDiscordHint').textContent = !d
      ? 'Liez votre Discord pour pouvoir vous connecter en un clic avec « Se connecter avec Discord ».'
      : (noPwd && !known ? 'Discord n\'a fourni aucune adresse vérifiée : ajoutez une connexion par mail ci-dessous si vous voulez pouvoir le délier.' : '');
    q('settingsPwdSection').hidden = !noPwd;
    // Adresse déjà connue : inutile de la redemander
    q('settingsPwdEmailField').hidden = !!known;
    q('settingsPwdHint').textContent = 'Permet aussi de vous connecter avec '
      + (known || 'votre pseudo / email') + ' et ce mot de passe.';
    ['settingsDiscordError', 'settingsPwdError', 'settingsPwdSuccess'].forEach(function (id) { q(id).classList.remove('show'); });
  }

  q('authDiscordLoginBtn').addEventListener('click', function () {
    startDiscordAuth('login', q('authDiscordError'));
  });

  q('settingsDiscordLinkBtn').addEventListener('click', function () {
    startDiscordAuth('link', q('settingsDiscordError'));
  });

  q('settingsDiscordUnlinkBtn').addEventListener('click', async function () {
    const errorEl = q('settingsDiscordError');
    errorEl.classList.remove('show');
    const session = getSession();
    if (!session || !session.discord) return renderSettingsDiscord();
    const noPwd = session.hasPassword === false;
    const email = knownEmail();
    if (noPwd && !email) {
      return showError(errorEl, "Ajoutez d'abord une connexion par mail (ci-dessous), sinon vous ne pourriez plus vous connecter.");
    }
    if (!confirm('Délier le compte Discord @' + session.discord.username + (email ? ' de l\'adresse ' + email : '') + ' ?'
      + (noPwd ? '\n\nUn mail sera envoyé à cette adresse pour choisir votre mot de passe.' : ''))) return;
    const btn = q('settingsDiscordUnlinkBtn');
    btn.disabled = true;
    let mailSent = false;
    try {
      if (noPwd) {
        // Compte créé avec Discord : l'adresse déjà connue devient sa
        // connexion par mail (mot de passe aléatoire, remplacé par le
        // membre grâce au lien reçu). Discord n'est délié qu'ensuite.
        const u = currentUser();
        if (!u || u.isAnonymous) throw new Error('Session expirée : reconnectez-vous.');
        await addMailLogin(randomPassword(), true);
        await fbAuth.sendPasswordResetEmail(email);
        mailSent = true;
        await currentUser().getIdToken(true);   // jeton contenant l'adresse, exigé par le relais
      }
      await discordRelay({ mode: 'unlink' });
    } catch (err) {
      await refreshSessionRole();
      renderSettingsDiscord();
      return showError(errorEl, authErrorMessage(err));
    } finally {
      btn.disabled = false;
    }
    localStorage.removeItem(KEY_DISCORD_TOKEN);
    await refreshSessionRole();
    renderSettingsDiscord();
    const okEl = q('settingsSuccess');
    okEl.textContent = 'Compte Discord délié.' + (mailSent
      ? ' Un lien pour choisir votre mot de passe vient d\'être envoyé à ' + email + ' (pensez à regarder dans les spams).' : '');
    okEl.classList.add('show');
  });

  // Retire la connexion par mail sans avoir à se connecter avec : il suffit
  // d'être connecté avec Discord. Le compte reste, en « Discord seul ».
  q('settingsMailUnlinkBtn').addEventListener('click', async function () {
    const errorEl = q('settingsDiscordError');
    errorEl.classList.remove('show');
    q('settingsSuccess').classList.remove('show');
    const session = getSession();
    if (!session || !session.discord) return renderSettingsDiscord();
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(KEY_DISCORD_TOKEN)); } catch (e) { saved = null; }
    if (!saved || !saved.token || Date.now() > saved.expiresAt) {
      return showError(errorEl, 'Par sécurité, déconnectez-vous, reconnectez-vous avec Discord, puis réessayez.');
    }
    if (!confirm('Délier l\'adresse ' + knownEmail() + ' ?\n\nVous ne pourrez plus vous connecter avec cette adresse et son mot de passe, seulement avec Discord (@' + session.discord.username + ').'
      + (isListedRole(session.role) ? '\n\nAttention : votre rôle « ' + session.role + ' » est attribué à une adresse mail. Si celle de votre compte Discord est différente, vous le perdrez.' : ''))) return;
    const btn = q('settingsMailUnlinkBtn');
    btn.disabled = true;
    try {
      const data = await discordRelay({ mode: 'unlink-mail', accessToken: saved.token });
      if (!data.customToken) throw new Error('Réponse du relais invalide.');
      await fbAuth.signInWithCustomToken(data.customToken);
    } catch (err) {
      return showError(errorEl, authErrorMessage(err));
    } finally {
      btn.disabled = false;
    }
    await refreshSessionRole();
    renderSettingsDiscord();
    const okEl = q('settingsSuccess');
    okEl.textContent = 'Adresse mail déliée : vous vous connectez maintenant uniquement avec Discord.';
    okEl.classList.add('show');
  });

  // Compte « Discord seul » : ajoute une connexion par mail + mot de passe
  q('settingsPwdForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    const errorEl = q('settingsPwdError');
    const successEl = q('settingsPwdSuccess');
    errorEl.classList.remove('show');
    successEl.classList.remove('show');

    const u = currentUser();
    if (!u || u.isAnonymous) return showError(errorEl, 'Session expirée : reconnectez-vous.');
    const pwd = q('settingsPwdNew').value;
    let email = knownEmail();
    if (!email) {
      email = q('settingsPwdEmail').value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showError(errorEl, 'Adresse mail invalide.');
    }
    if (!pwd || pwd.length < 6) return showError(errorEl, 'Le mot de passe doit contenir au moins 6 caractères.');

    try {
      await addMailLogin(pwd);
      email = knownEmail() || email;
    } catch (err) {
      return showError(errorEl, authErrorMessage(err));
    }
    await refreshSessionRole();
    q('settingsPwdForm').reset();
    renderSettingsDiscord();
    const s = getSession();
    const okEl = q('settingsSuccess');
    okEl.textContent = 'Connexion par mail ajoutée : vous pouvez aussi vous connecter avec ' + email
      + '.';
    okEl.classList.add('show');
    if (s) updateWidget();
  });

  // ── Grade Discord requis (recrutement / rapports) ─────────────
  // Revérifie le grade par le relais avec le jeton Discord encore
  // valide (au plus toutes les 10 min) : un grade retiré sur Discord
  // est pris en compte.
  async function refreshDiscordRole(force) {
    const session = getSession();
    if (!session || !session.discord) return;
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(KEY_DISCORD_TOKEN)); } catch (e) { saved = null; }
    if (!saved || !saved.token || Date.now() > saved.expiresAt) return;
    if (!force && Date.now() - (session.discord.roleCheckedAt || 0) < 10 * 60 * 1000) return;
    try {
      await discordRelay({ mode: 'refresh', accessToken: saved.token });
    } catch (e) { return; }
    await refreshSessionRole();
  }

  // Affichage seulement : les règles de la base relisent elles-mêmes
  // « discordRoles/<uid> » (écrit par le relais) avant toute écriture.
  function hasDiscordRoleAccess() {
    if (hasAdmiraltyCodeAccess()) return true;
    const s = getSession();
    if (s && s.role === 'Gérant') return true; // Gérants exemptés
    return !!(s && s.discord && s.discord.hasRole === true);
  }

  let discordLockOverlay = null;
  function applyDiscordPageLock() {
    if (DISCORD_ROLE_PAGES.indexOf(currentPageFile()) === -1) return;
    const locked = !hasDiscordRoleAccess();
    document.documentElement.classList.toggle('discord-locked', locked);
    if (!locked) {
      if (discordLockOverlay) discordLockOverlay.hidden = true;
      return;
    }
    if (!discordLockOverlay) {
      const css = document.createElement('style');
      css.textContent = `
        html.discord-locked, html.discord-locked body { overflow: hidden !important; }
        #discordLockOverlay {
          position: fixed; inset: 0; z-index: 9000; display: flex; align-items: center; justify-content: center;
          padding: 20px; background: rgba(4,4,9,0.97); backdrop-filter: blur(8px);
        }
        #discordLockOverlay[hidden] { display: none; }
        #discordLockOverlay .auth-modal { text-align: center; }
        #discordLockOverlay .lock-icon { font-size: 2.2rem; margin-bottom: 8px; }
        #discordLockOverlay .lock-actions { display: flex; flex-direction: column; gap: 10px; margin-top: 18px; }
        #discordLockOverlay .lock-status { font-size: 0.78rem; color: var(--text-dim); margin-top: 10px; }
        #discordLockOverlay .lock-home { color: var(--text-dim); font-size: 0.72rem; text-decoration: underline; margin-top: 4px; }
        #discordLockOverlay .lock-home:hover { color: var(--gold); }
      `;
      document.head.appendChild(css);
      discordLockOverlay = document.createElement('div');
      discordLockOverlay.id = 'discordLockOverlay';
      discordLockOverlay.innerHTML = `
        <div class="auth-modal" role="dialog" aria-modal="true" aria-labelledby="discordLockTitle">
          <div class="lock-icon">🔒</div>
          <div class="auth-title" id="discordLockTitle">Accès réservé</div>
          <div class="auth-subtitle">Cette page est réservée aux membres ayant le grade requis sur le Discord du 327th.</div>
          <div class="lock-status" id="discordLockStatus"></div>
          <div class="lock-actions">
            <button type="button" class="auth-discord-btn" id="discordLockBtn">${DISCORD_ICON_SVG}<span id="discordLockBtnText">Se connecter avec Discord</span></button>
            <button type="button" class="auth-btn admiralty-btn" id="discordLockAdmiraltyBtn" style="justify-content:center;">⚓ Accès Amirauté</button>
            <div class="auth-error" id="discordLockError"></div>
            <a class="lock-home" href="index.html">← Retour à l'accueil</a>
          </div>
        </div>
      `;
      document.body.appendChild(discordLockOverlay);
      q('discordLockBtn').addEventListener('click', function () {
        startDiscordAuth(getSession() ? 'link' : 'login', q('discordLockError'));
      });
      q('discordLockAdmiraltyBtn').addEventListener('click', function () { admiraltyBtn.click(); });
    }
    const s = getSession();
    let status, btnText;
    if (!s) {
      status = "Connectez-vous avec Discord pour vérifier votre grade.";
      btnText = 'Se connecter avec Discord';
    } else if (!s.discord) {
      status = 'Connecté en tant que ' + s.pseudo + ', mais aucun compte Discord n\'est lié.';
      btnText = 'Lier mon compte Discord';
    } else {
      status = 'Votre compte Discord @' + s.discord.username + " n'a pas le grade requis sur le serveur du 327th.";
      btnText = 'Revérifier mon grade';
    }
    q('discordLockStatus').textContent = status;
    q('discordLockBtnText').textContent = btnText;
    discordLockOverlay.hidden = false;
  }

  let editModeToastTimer = null;
  function showEditModeToast() {
    editModeToast.classList.add('show');
    clearTimeout(editModeToastTimer);
    editModeToastTimer = setTimeout(function () { editModeToast.classList.remove('show'); }, 2600);
  }

  // En mode modification, on bloque uniquement la navigation vers une
  // AUTRE page du site (liens internes) — pas les liens externes
  // (Google Docs/Forms/Sites...), pas les ancres sur la page en cours,
  // et on peut toujours changer d'onglet/fenêtre du navigateur.
  document.addEventListener('click', function (e) {
    if (!isEditMode()) return;
    const link = e.target.closest('a[href]');
    if (!link) return;

    let url;
    try { url = new URL(link.href, location.href); } catch (err) { return; }

    if (url.protocol !== location.protocol) return;
    if (url.hostname !== location.hostname) return;
    if (url.pathname === location.pathname && url.search === location.search) return;

    e.preventDefault();
    e.stopPropagation();
    showEditModeToast();
  }, true);

  // Sans bouton pour le couper, le mode modification bloquerait la
  // navigation : on le désactive sur les pages non modifiables.
  if (isEditMode() && !isEditablePage()) localStorage.setItem(KEY_EDIT_MODE, 'false');
  document.body.classList.toggle('edit-mode-active', isEditMode());
  updateWidget();
  // Firebase Auth : la session affichée est remplacée par celle que
  // Firebase confirme (ou effacée si personne n'est connecté)
  initFirebaseAuth();

  // Retour de Discord (sur index.html) ou message à afficher après redirection
  if (location.hash.indexOf('state=') !== -1) handleDiscordCallback();
  else if (localStorage.getItem(KEY_DISCORD_NOTICE)) showDiscordNotice();
  authReady.then(function () { return refreshSessionRole(); }).then(function () { refreshDiscordRole(false); });

  // Accès Amirauté par code : vérifié au chargement puis toutes les minutes
  // (si le Gérant change le code, l'ancien ne donne plus accès).
  if (localStorage.getItem(KEY_ADMIRALTY_CODE)) {
    verifyAdmiraltyAccess().then(updateWidget);
    setInterval(verifyAdmiraltyAccess, 60000);
  }

  // Liste hebdomadaire des blâmes : créée par le premier visiteur après
  // le dimanche minuit, quelle que soit la page (voir blame-list.js).
  if (!window.blameList) {
    const blameScript = document.createElement('script');
    blameScript.src = 'blame-list.js';
    document.body.appendChild(blameScript);
  }
})();
