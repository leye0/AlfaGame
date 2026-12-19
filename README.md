# AlfaGame

Quiz vocal solo en français. Trouve le maximum de mots en 180 secondes de jeu. Le compteur s’arrête pendant la validation et les répliques. Après Z, la partie repart à A.

<img src="docs/accueil.jpg" width="295" alt="Accueil"> <img src="docs/plateau.jpg" width="295" alt="Partie au micro">

## Jouer

Après une connexion réussie, « Se souvenir de moi » préremplit le prénom et le mot de passe dans ce navigateur. Les données sont chiffrées dans IndexedDB et la clé locale reste utilisable depuis ce profil. Toute personne ayant accès à ce navigateur peut donc réutiliser le mot de passe. Choisir « Oublier » à la connexion pour supprimer les données mémorisées par le jeu. Le score et les mots récents restent disponibles. Le dossier web est autonome sur HTTPS. Pour jouer localement, utiliser Node.js 22 et lancer `node server.mjs` à la racine, puis ouvrir [le jeu](http://127.0.0.1:3000).

Sur téléphone, ouvrir le jeu en HTTPS. En mode micro, une seule demande d’accès au démarrage suffit pour toute la partie. Le bouton de micro interrompt la question. Dire « je passe » révèle le mot. Les résultats précédents restent visibles pendant que la lettre suivante s’affiche.

## Arbitre

La détection de parole se fait dans le navigateur lorsque le bouton d’écoute est actif. Seuls les extraits de réponse, au plus 3,6 secondes environ chacun, sont envoyés à Whisper Large V3 Turbo via OpenRouter, ce qui utilise le crédit de la clé. La pause désactive la piste. Le clavier, la sortie et la fin de partie libèrent le micro. Une nouvelle activation explicite du micro peut redemander la permission. Le chrono est suspendu pendant la transcription. AlfaGame ne stocke pas cet audio. Au micro, le jeu accepte localement une correspondance exacte normalisée, une variante préparée de la réserve, une flexion ou une prononciation identique. Les numéros de règne restent obligatoires. Si la réponse ne correspond pas, Gemini 3.1 Flash Lite reçoit le court extrait audio seul via OpenRouter pour une seconde transcription indépendante. Les deux lectures doivent être compatibles et la seconde doit satisfaire les critères locaux pour obtenir le point. Si les lectures divergent fortement, le jeu invite à répéter. Le clavier conserve ses règles et son arbitrage texte par DeepSeek. Le chrono s’arrête pendant la vérification. En cas d’incertitude, d’erreur ou de dépassement des 2,6 secondes, le joueur peut réessayer dans le temps restant. Une mauvaise réponse explicite termine la question. Le bilan indique la méthode d’arbitrage.

Pendant la lecture, une mémoire circulaire conserve les 150 dernières millisecondes du micro. Elles sont jointes au début d’une réponse immédiate, sans pouvoir déclencher la détection seules. La réponse commentée et les plaisanteries de l’animateur mettent le chrono en pause, avec un indicateur doré.

### Lexique phonétique

Le navigateur charge `web/lexique383.gz` au démarrage. Il indexe les prononciations, le genre, le nombre et les lemmes des noms et adjectifs. Les verbes gardent leurs prononciations sans équivalence automatique entre conjugaisons. Le comparateur examine toutes les lectures connues d’un mot et limite les combinaisons à 16 pour une expression décomposée. Un mot absent utilise une conversion approximative. Les homographes restent ambigus et le corpus ne décrit pas toutes les prononciations québécoises.

Données adaptées de [Lexique 3.83](https://www.lexique.org/databases/Lexique383/) de Boris New, Christophe Pallier et collaborateurs. L’extrait est distribué sous [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Le script `prepare-lexique.py` vérifie le SHA-256 du TSV, sélectionne six champs, combine les informations de flexion, déduplique et compresse les lignes. Le workflow « Préparer le lexique français » reproduit cet extrait. Les tests vérifient sa cohérence interne, sans mesurer la précision du micro sur des locuteurs réels.

GitHub Actions génère web/vault.json avec les secrets PASSWORD et OPENROUTER_API_KEY. PBKDF2-SHA256 (600 000 itérations, sel aléatoire) dérive la clé AES-GCM. Le navigateur déchiffre la clé en mémoire et appelle OpenRouter. DeepSeek V4 Flash 0731 vérifie les questions générées quand la révision est activée. Il arbitre aussi les réponses au clavier qui nécessitent une vérification. Gemini 3.1 Flash Lite reste chargé de réécouter les réponses vocales incertaines. Le mot de passe ne quitte pas le formulaire. Toute personne qui le connaît peut extraire la clé API. Les données chiffrées permettent des essais hors ligne. Utiliser un mot de passe long et unique et une clé dédiée plafonnée. Les questions et les sons restent des fichiers statiques accessibles indépendamment.

Après modification des secrets, relancer « Chiffrer la clé de jeu » puis republier. Révoquer l’ancienne clé pour invalider les copies précédentes, y compris dans Git. Ne jamais écrire les secrets dans le dépôt.

## Jeu en direct

Dès le déverrouillage, MiMo V2.6 Pro commence par A à D, puis E à J. Les lignes arrivent en flux. Fish Audio Drama 3 enregistre en parallèle l’indice et la solution avec sa blague. Le jeu vise dix lettres d’avance et commande la suite par groupes de quatre. Une partie peut commander jusqu’à 104 lettres. Ces appels utilisent le crédit OpenRouter même si la partie est abandonnée.

Après un appui sur Jouer, le jeu attend A et B pendant au plus 4,5 secondes avant le jingle. Le chrono commence avec la première question. Un indice généré est utilisable dès que sa voix est prête, même si la réplique arrive plus tard. Quand la solution de réserve a déjà été vue ou que le son est coupé, le jeu privilégie aussi un indice généré disponible uniquement en texte. La synthèse du navigateur peut alors prendre le relais. Le plateau et le bilan distinguent MiMo de la réserve.

La difficulté cible est intermédiaire. MiMo reçoit des catégories tirées au sort, sans exemples de réponses, et une liste de mots à exclure. Le jeu conserve dans ce navigateur les 300 dernières solutions et les 500 derniers indices présentés. Il demande une deuxième fois les lettres manquantes, sans dépasser un rattrapage par lot. Pour W, X, Y et Z, ce deuxième passage peut réutiliser un ancien mot avec un indice inédit en excluant le dernier mot de cette lettre. Ces contrôles ne garantissent ni la qualité de toutes les devinettes ni une réserve inépuisable.

Le workflow « Variété et précision des questions MiMo » contrôle deux séries sur les mêmes huit lettres et vérifie les répétitions sans générer les voix.

## Studio de réserve

La première édition relue est dans edition.json. La réserve est dans web/base.mjs. Le workflow [Studio AlfaGame](../../actions/workflows/studio.yml) lancé manuellement génère une nouvelle sélection avec MiMo Pro et enregistre questions et répliques françaises avec Fish Audio Drama 3. Une exécution utilise le crédit OpenRouter et remplace les clips sur main. Relire les questions générées avant de jouer avec d’autres personnes. Pour réenregistrer l’édition relue avec une clé locale, lancer `node --env-file=.env generate.mjs --edition`. Les clips manquants utilisent la synthèse vocale du navigateur.

Les jingles, pulsations et signaux sont créés avec Web Audio. Les applaudissements proviennent de deux prises de thore dans le domaine public, [Applause I](https://commons.wikimedia.org/wiki/File:Applause_i.ogg) et [Applause II](https://commons.wikimedia.org/wiki/File:Applause_ii.ogg). Le programme alterne quatre extraits courts pour les points marquants et trois extraits longs en début et fin de partie. La voix de l’animateur atténue les applaudissements, qui s’arrêtent à l’écoute du joueur.

## Vérification

- `node --test test.mjs` contrôle les lettres et la tolérance de la dictée.
- Le workflow Plateau mobile teste Chrome avec un micro simulé et actualise les captures. Pour reproduire localement, installer Playwright Python et Chrome, démarrer le serveur, puis lancer `python smoke.py`.
- `node benchmark.mjs` effectue des requêtes payantes sur six cas synthétiques par modèle avec la clé du serveur. Les mesures excluent la reconnaissance vocale et la connexion mobile.

### Détection locale et limite de réponse

AlfaGame intègre le moteur WebRTC de [libfvad-wasm 2.0.6](https://github.com/OzymandiasTheGreat/libfvad-wasm) dans `web/fvad.mjs`, avec la notice de licence. Le navigateur analyse des trames de 20 ms à 16 kHz. Il attend 120 ms de voix sur 240 ms et conserve le début du mot. À défaut de WebAssembly, le seuil de niveau sonore demande 180 ms. La fin automatique attend 680 ms sans voix et au moins 1,3 s depuis l’ouverture de l’écoute. La limite de capture reste de 3,6 s.

Chaque lettre dispose de huit secondes de réponse après la lecture. La transcription, la pause et la relance ne consomment pas ce délai. Une réponse déjà en cours peut se terminer pendant 1,2 s supplémentaires. Une transcription suspecte déclenche au plus une relance vocale, uniquement si le délai restant atteint 1,5 s. Le silence seul fait passer la question à l’expiration du délai.
