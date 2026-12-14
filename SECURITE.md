# Mise à jour sécurité de la connexion : à faire une seule fois

Avant cette mise à jour, le site croyait le navigateur sur parole. Il suffisait de modifier
le `localStorage` pour devenir Gérant, et la base Firebase était ouverte à tous en lecture
comme en écriture. Désormais :

- **Firebase Authentication** vérifie les comptes (mot de passe, mail confirmé).
- **Les règles de la base** (`firebase-rules-update.json`) vérifient les rôles à chaque
  lecture et à chaque écriture.
- **Le relais Cloudflare** vérifie la connexion Discord, le grade Discord et le droit
  d'envoyer dans chaque salon.

Ce fichier n'est pas publié sur le site (il est exclu dans `deploy.yml`).

Fais les étapes **dans l'ordre**. Tant que les étapes 2 à 5 ne sont pas faites, personne ne
peut se connecter sur le site en ligne. Pousse donc le code sur `main` seulement à l'étape 6.

## 1. URGENT : révoquer le jeton GitHub

Le jeton GitHub du panneau d'édition (`panelGithub` dans Firebase) était lisible par
n'importe qui. Considère-le comme volé :

1. GitHub → photo de profil → **Settings** → **Developer settings** → **Personal access tokens**
2. Supprime le jeton utilisé par le panneau du site.
3. Crée-en un nouveau, limité au dépôt du site, que tu remettras dans le panneau à l'étape 7.

## 2. Activer les modes de connexion dans Firebase

Console Firebase (https://console.firebase.google.com), projet `th-site-f3656`, puis
**Authentication** → **Commencer** :

1. **Sign-in method** :
   - Active **Adresse e-mail/Mot de passe** (la première option seulement, pas « Lien par e-mail »).
   - Active **Anonyme** (sert à l'accès Amirauté par code pour les personnes sans compte).
2. **Settings** → **Domaines autorisés** → ajoute `lucasmasure.github.io`
   (et `localhost` s'il n'y est pas).
3. Facultatif : **Templates**, pour mettre les mails (confirmation, mot de passe oublié) en français.

## 3. Mettre la clé Web dans `auth.js`

Console Firebase → ⚙ **Paramètres du projet** → **Général** → **Vos applications** :

1. S'il n'y a pas d'application Web, clique sur `</>` pour en créer une (nom : `site`,
   sans Hosting).
2. Copie la valeur `apiKey` (elle commence par `AIza…`).
3. Colle-la dans `auth.js`, à la place de `REMPLACER_PAR_LA_CLE_WEB_FIREBASE`
   (constante `FIREBASE_API_KEY`, vers le début du fichier).

Cette clé n'est pas secrète : elle désigne seulement le projet. Ce qui protège les
données, ce sont les règles de l'étape 4.

## 4. Publier les règles de la base

Console Firebase → **Realtime Database** → **Règles** :

1. Sauvegarde d'abord les règles actuelles (copie-colle dans un fichier) au cas où.
2. Remplace tout le contenu par celui de `firebase-rules-update.json`.
3. Clique sur **Publier**.

Pour modifier les règles plus tard, ne touche pas directement à `firebase-rules-update.json`.
Modifie `firebase/rules.template.json`, puis régénère le fichier avec cette commande :

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File 'F:\site 327th\firebase\build-rules.ps1'
```

## 5. Mettre à jour le relais Cloudflare

Suis `discord-relay/README.md`, section **4 bis** :

1. Ajoute le secret `FIREBASE_SERVICE_ACCOUNT`.
2. Recolle le nouveau `worker.js` dans le Worker.
3. Clique sur **Deploy**.

## 6. Publier le site

Pousse le code sur `main`. Le déploiement GitHub Pages se lance tout seul.

## 7. Première connexion du Gérant (lucas.masure@gmail.com) — juste après la mise en ligne

Fais-le dès que le site est publié : tant que le Gérant ne s'est pas connecté, les anciennes
listes de rôles ne sont pas encore recopiées, et les Officiers / la Gérance n'ont pas leurs droits.

1. Connecte-toi avec ton **ancien** mot de passe. Le compte passe dans Firebase et un mail de
   confirmation part (le Gérant est le seul compte qui doit confirmer son adresse).
2. Clique sur le lien reçu par mail, puis reviens sur le site. Le rôle Gérant s'active tout seul.
3. Au passage, le site recopie les anciennes listes de rôles (Gérants, Officiers, Gérance
   administrative et leurs pages, pseudos) et le code Amirauté dans le nouveau format protégé,
   puis efface les anciennes listes. Vérifie le résultat dans **🛡️ Gestion des accès**.
4. **Code Amirauté** : l'ancien code est repris tel quel, l'Amirauté garde donc son accès sans
   rien faire. Comme il était lisible par tous jusqu'ici, change-le quand tu veux (8 caractères
   minimum, bouton « Générer » conseillé) puis transmets le nouveau à l'Amirauté.
5. Remets le nouveau jeton GitHub (étape 1) dans le panneau d'édition du site.

## Ce qui change pour les membres : rien à faire

- **Même formulaire, même mot de passe, aucun mail à valider.** À leur prochaine connexion,
  le compte passe automatiquement dans Firebase, sans qu'ils le voient.
- **Seule chose visible :** les membres déjà connectés au moment de la mise à jour devront
  retaper leur mot de passe une fois (comme après avoir vidé les cookies). C'est inévitable :
  l'ancienne session n'était qu'une ligne dans le navigateur, sans preuve d'identité.
- **Accès Amirauté :** gardé, sans retaper le code.
- **Le compte marche ensuite sur tous les appareils.** Cas rare : quelqu'un qui avait créé
  deux comptes locaux (deux appareils) avec deux mots de passe différents devra utiliser le
  mot de passe du premier appareil où il s'est reconnecté, ou « Mot de passe oublié ».
- **Mot de passe oublié :** un lien est envoyé par mail au lieu du code à 6 chiffres.
- **Connexion Discord :** inchangée. Le grade est maintenant vérifié par le relais.
- **Rapports :** chaque rapport est enregistré séparément. Un membre ne peut plus lire,
  modifier ni effacer ceux des autres.
- **Liste des blâmes de la semaine :** elle est créée par le premier membre du staff qui
  ouvre le site après le dimanche minuit, et non plus par n'importe quel visiteur.

## Ce qui reste volontairement ouvert

- **Le texte des pages.** GitHub Pages sert tous les fichiers à tout le monde : le contenu
  HTML des pages réservées reste lisible en regardant le code source. Les données (base
  Firebase) sont protégées. N'écris jamais de secret dans une page.
- **Officiers et Gérance sans mail à confirmer.** C'est ce qui évite toute action aux membres.
  Contrepartie : quelqu'un qui connaît l'adresse d'un Officier pourrait créer un compte à
  cette adresse **avant** que l'Officier ne se reconnecte, et récupérer ses droits. Firebase
  n'accepte qu'un compte par adresse, donc l'Officier ne pourrait plus se connecter : il
  ferait « Mot de passe oublié » (le lien arrive dans SA boîte mail), ce qui reprend le
  compte et déconnecte l'intrus. Pour réduire ce risque : mets le site en ligne et préviens
  le staff de se reconnecter le jour même. Le rôle Gérant, lui, exige une adresse confirmée.
- **Ce qu'un membre connecté peut encore faire :**
  - cocher ou décocher la colonne « rapport » de l'effectif ;
  - compléter la liste des blâmes de la semaine (rattrapage).

  Ces deux fonctions du site en ont besoin.
- **Votes :** un membre du staff peut techniquement écrire un vote sous le nom d'un autre
  membre du staff.
- **Code Amirauté :** l'ancien code a été lisible par tous. Il reste valable pour ne rien
  imposer à l'Amirauté, mais change-le dès que possible : tous les anciens accès sont alors
  retirés immédiatement.