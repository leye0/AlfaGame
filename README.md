# AlfaGame

Quiz vocal solo en français. Trouve le maximum de mots en 180 secondes de jeu. Le compteur s’arrête pendant la validation et les répliques. Après Z, la partie repart à A.

<img src="docs/accueil.jpg" width="295" alt="Accueil"> <img src="docs/plateau.jpg" width="295" alt="Partie au micro">

## Jouer

Avec Node.js 22 ou plus récent, depuis la racine du dépôt privé, exécuter `node server.mjs` et ouvrir [le jeu local](http://127.0.0.1:3000). Aucune installation npm requise. Les voix sont incluses dans le dépôt après le premier passage du studio.

Sur téléphone, utiliser une origine HTTPS privée avec accès au serveur Node, par exemple le port 3000 privé d’un Codespace. Autoriser la dictée en français. Si le navigateur ne fournit pas SpeechRecognition, choisir le clavier. Le bouton de micro interrompt la question. Dire « je passe » révèle le mot. « Suite » coupe la réplique. Le score record reste sur cet appareil.

## Arbitre

La reconnaissance vocale fr-CA dépend du navigateur, qui peut transmettre l’audio à son service de dictée. AlfaGame ne stocke pas cet audio. Le jeu accepte immédiatement les réponses exactes, articles, accents et variantes préparées. Les réponses finales ambiguës sont soumises au modèle avec les transcriptions, la cible et l’indice lorsque le serveur a une clé. Le chrono est alors arrêté. Sans clé, sur erreur ou après 850 ms côté navigateur, un comparateur phonétique local prend le relais. Le bilan précise la méthode et le délai après transcription.

Pour activer Gemini 2.5 Flash Lite, définir OPENROUTER_API_KEY dans l’environnement privé du serveur, ou dans un fichier .env ignoré par Git et lancer `node --env-file=.env server.mjs`. Le secret GitHub Actions est réservé aux workflows. Aucun secret ne doit être copié dans web/. Le serveur est conçu pour un seul joueur de confiance. Garder le port privé pour éviter qu’un tiers consomme le crédit. JUDGE_MODEL permet de changer de modèle.

## Studio

La première édition relue est dans edition.json. La réserve est dans web/base.mjs. Le workflow [Studio AlfaGame](../../actions/workflows/studio.yml) lancé manuellement génère une nouvelle sélection avec MiMo Pro et enregistre questions et répliques françaises avec Kokoro. Une exécution utilise le crédit OpenRouter et remplace les clips sur main. Relire les questions générées avant de jouer avec d’autres personnes. Pour réenregistrer l’édition relue avec une clé locale, lancer `node --env-file=.env generate.mjs --edition`. Les clips manquants utilisent la synthèse vocale du navigateur.

Les jingles, pulsations et signaux sont créés avec Web Audio. Les applaudissements proviennent de [Applause i, thore, domaine public](https://commons.wikimedia.org/wiki/File:Applause_i.ogg), extrait de quatre secondes avec fondu.

## Vérification

- `node --test test.mjs` contrôle les lettres et la tolérance de la dictée.
- Le workflow Plateau mobile teste Chrome avec un micro simulé et actualise les captures. Pour reproduire localement, installer Playwright Python et Chrome, démarrer le serveur, puis lancer `python smoke.py`.
- `node benchmark.mjs` effectue des requêtes payantes sur six cas synthétiques par modèle avec la clé du serveur. Les mesures excluent la reconnaissance vocale et la connexion mobile.
