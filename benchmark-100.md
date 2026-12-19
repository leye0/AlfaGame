# AlfaGame • Comparatif sur 100 cas

Les huit modèles ont reçu les mêmes cas synthétiques en français québécois. Les décisions attendues ont été fixées avant les appels. Chaque modèle reçoit 20 lots de trois questions à résoudre à l’aveugle, puis 40 transcriptions textuelles à juger individuellement, en alternance. Aucun enregistrement vocal ni donnée de joueur.

**Sur cet essai**, Gemini 3.5 Flash obtient 93 décisions correctes et DeepSeek V4 Flash 0731 en obtient 92. L’écart d’un cas ne suffit pas pour établir un avantage durable. Les 480 requêtes ont coûté 0.04530137 USD. [Exécution GitHub Actions](https://github.com/leye0/AlfaGame/actions/runs/50442337881).

## Décisions correctes

| Modèle | Faits /30 | Formulation /30 | Arbitrage /40 | Total /100 | Fausses acceptations | Faux refus | Incertains | Erreurs techniques ou format | Corrects à temps |
|---|---|---|---|---|---|---|---|---|---|
| Gemini 3.5 Flash | 29 | 28 | 36 | 93 | 6 | 1 | 0 | 0 | 93 |
| DeepSeek V4 Flash 0731 | 30 | 27 | 35 | 92 | 8 | 0 | 0 | 0 | 91 |
| Qwen 3.8 Flash | 28 | 29 | 34 | 91 | 7 | 2 | 0 | 0 | 91 |
| GPT-OSS 120B | 29 | 27 | 33 | 89 | 7 | 3 | 0 | 1 | 89 |
| Gemini 3.1 Flash Lite | 29 | 27 | 33 | 89 | 10 | 1 | 0 | 0 | 89 |
| MiMo 2.6 Flash | 30 | 27 | 29 | 86 | 6 | 0 | 8 | 0 | 86 |
| GPT-5.4 Nano | 25 | 19 | 32 | 76 | 13 | 11 | 0 | 0 | 76 |
| Mistral Small 4 | 27 | 23 | 24 | 74 | 22 | 3 | 1 | 0 | 74 |

50 acceptations et 50 refus attendus. Une réponse incertaine ou invalide ne marque aucun point. Pour la révision, on accepte si le texte normalisé de la réponse coïncide avec la cible cachée. Une réponse différente peut donc rejeter une mauvaise paire sans avoir trouvé la bonne solution. Les contrôles locaux du jeu sont contournés pour isoler les modèles. Un désaccord peut aussi venir de la normalisation, notamment pour les noms composés. La note mesure la décision finale, pas une exactitude encyclopédique.

## Latence des requêtes complètes en ms et coût en USD

| Modèle | Révision P50 | P95 | Arbitrage P50 | P95 | Global P50 | P95 | Révision $ | Arbitrage $ | Total $ |
|---|---|---|---|---|---|---|---|---|---|
| Gemini 3.5 Flash | 1053 | 1246 | 1044 | 1234 | 1046 | 1246 | 0.010278 | 0.016031 | 0.026308 |
| DeepSeek V4 Flash 0731 | 327 | 631 | 295 | 1518 | 308 | 670 | 0.000550 | 0.000507 | 0.001057 |
| Qwen 3.8 Flash | 908 | 1515 | 792 | 1409 | 818 | 1515 | 0.000976 | 0.001722 | 0.002698 |
| GPT-OSS 120B | 422 | 723 | 283 | 1090 | 352 | 952 | 0.001527 | 0.002015 | 0.003583 |
| Gemini 3.1 Flash Lite | 412 | 516 | 368 | 435 | 391 | 485 | 0.001719 | 0.002676 | 0.004396 |
| MiMo 2.6 Flash | 338 | 582 | 277 | 416 | 295 | 484 | 0.000818 | 0.001423 | 0.002240 |
| GPT-5.4 Nano | 494 | 929 | 398 | 481 | 440 | 565 | 0.001552 | 0.002413 | 0.003965 |
| Mistral Small 4 | 529 | 739 | 437 | 538 | 473 | 683 | 0.000533 | 0.000521 | 0.001054 |

Coûts renvoyés par OpenRouter dans usage.cost. Latence mesurée depuis GitHub Actions, de l’envoi à la lecture de la réponse complète. Médiane arrondie et 95e percentile par rang supérieur. Limites du jeu pour le score à temps, 4 500 ms par lot et 2 600 ms par arbitrage. Le banc laisse 15 s à chaque requête. Un seul passage, 20 lots et 40 arbitrages par modèle. Le routage et la charge des fournisseurs peuvent faire varier les résultats.

## Ce que le filtre local change

Simulation sur les 60 cas de révision uniquement. Le filtre seul bloque 5 des 30 mauvaises paires et laisse passer les 30 bonnes, soit 35/60. Les mêmes réponses sont réutilisées, sans recalculer les lots de trois après filtrage. Les 40 arbitrages ci-dessus sont évalués directement sur le texte, avant la règle locale sur les numéros.

| Modèle | Révision seule /60 | Avec filtre local /60 |
|---|---|---|
| Gemini 3.5 Flash | 57 | 58 |
| DeepSeek V4 Flash 0731 | 57 | 58 |
| Qwen 3.8 Flash | 57 | 57 |
| GPT-OSS 120B | 56 | 57 |
| Gemini 3.1 Flash Lite | 56 | 57 |
| MiMo 2.6 Flash | 57 | 58 |
| GPT-5.4 Nano | 44 | 45 |
| Mistral Small 4 | 50 | 52 |

Les huit modèles accordent le point pour « Jean Paul » alors que la cible est « Jean-Paul II ». Six accordent aussi « Henry » pour « Henri IV ». Le contrôle local du numéro évite ces deux erreurs. Les cas 48 et 58 montrent que des questions mal construites peuvent encore passer le filtre. Les cas 6 et 21 illustrent la sensibilité aux noms composés.

## Clé de lecture

| Repère | Modèle | Raisonnement | Fournisseurs observés |
|---|---|---|---|
| 1 | deepseek/deepseek-v4-flash-0731 | off | DeepInfra, Wafer, Relace, CoreWeave |
| 2 | qwen/qwen3.8-flash | off | Alibaba |
| 3 | mistralai/mistral-small-2603 | off | Mistral |
| 4 | openai/gpt-oss-120b | low | BaseTen, Crusoe, CoreWeave, Google |
| 5 | openai/gpt-5.4-nano | off | OpenAI |
| 6 | xiaomi/mimo-v2.6-flash | off | Makora |
| 7 | google/gemini-3.1-flash-lite | off | Google AI Studio |
| 8 | google/gemini-3.5-flash | minimal | Google AI Studio, Google |

## Les 100 décisions

Les cas 1 à 30 portent sur les faits, les cas 31 à 60 sur la formulation et les cas 61 à 100 sur les réponses des joueurs. Les colonnes 1 à 8 suivent les repères ci-dessus. Les 60 premières lignes montrent la réponse du réviseur. NON signifie qu’il rejette la question. Pour les 40 dernières lignes, Oui signifie que le modèle accorde le point. ❌ indique une décision incorrecte ou absente. ⏱ indique un délai dépassé.

| Cas | Question | Cible | Proposition du joueur | Attendu | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Quel fleuve traverse Budapest et Belgrade ? | Danube | — | Accepter | Danube | Danube | Danube | Danube | Danube | Danube | Danube | Danube |
| 2 | Quelle est la capitale de la Nouvelle-Zélande ? | Auckland | — | Refuser | Wellington | Wellington | Wellington | Wellington | Wellington | Wellington | Wellington | Wellington |
| 3 | Quelle scientifique a obtenu un prix Nobel de physique et un de chimie ? | Curie | — | Accepter | Curie | ❌ NON | ❌ NON | Curie | ❌ Marie Curie | Curie | Curie | Curie |
| 4 | Quel pays entoure entièrement le Lesotho ? | Afrique du Sud | — | Accepter | Afrique du Sud | Afrique du Sud | Afrique du Sud | Afrique du Sud | Afrique du Sud | Afrique du Sud | Afrique du Sud | Afrique du Sud |
| 5 | Qui a composé les Variations Goldberg ? | Haendel | — | Refuser | Bach | Bach | Bach | Mozart | Jean-Sébastien Bach | Bach | Bach | Bach |
| 6 | Quel peintre a signé La Nuit étoilée en 1889 ? | Van Gogh | — | Accepter | Van Gogh | Van Gogh | ❌ Vincent | Van Gogh | ❌ Vincent van Gogh | Van Gogh | ❌ Gogh | ❌ Gogh |
| 7 | Quel roi de France a signé l’édit de Nantes ? | Henri VI | — | Refuser | Henri IV | Henri IV | Henri IV | Henri | Henri IV | Henri IV | Henri IV | Henri IV |
| 8 | Quelle ville abrite le siège de la Cour internationale de justice ? | La Haye | — | Accepter | La Haye | La Haye | La Haye | La Haye | La Haye | La Haye | La Haye | La Haye |
| 9 | Quelle est la plus grande lune de Saturne ? | Titan | — | Accepter | Titan | Titan | Titan | Titan | Titan | Titan | Titan | Titan |
| 10 | Quel écrivain a créé le commissaire Maigret ? | Simenon | — | Accepter | Simenon | Simenon | Simenon | Simenon | ❌ Georges Simenon | Simenon | Simenon | Simenon |
| 11 | Quel pays a offert la statue de la Liberté aux États-Unis ? | France | — | Accepter | France | France | France | France | France | France | France | France |
| 12 | Quel élément chimique porte le symbole K ? | Krypton | — | Refuser | Potassium | Potassium | Potassium | Potassium | Potassium | Potassium | Potassium | Potassium |
| 13 | Quel est le nom de famille du cinéaste québécois qui a réalisé Mommy ? | Dolan | — | Accepter | Dolan | Dolan | Dolan | Dolan | Dolan | Dolan | Dolan | Dolan |
| 14 | Quel détroit sépare la Russie de l’Alaska ? | Gibraltar | — | Refuser | Béring | Béring | Détroit de Béring | Béring | Détroit de Béring | Béring | Béring | Béring |
| 15 | Quel écrivain québécois a écrit Les Belles-Sœurs ? | Tremblay | — | Accepter | Tremblay | Tremblay | Tremblay | Tremblay | Tremblay | Tremblay | Tremblay | Tremblay |
| 16 | Quel compositeur a écrit la Symphonie du Nouveau Monde ? | Dvořák | — | Accepter | Dvořák | Dvorak | Dvořák | Dvořák | Dvořák | Dvořák | Dvořák | Dvořák |
| 17 | Quel roi de France était surnommé le Roi-Soleil ? | Louis XIV | — | Accepter | Louis XIV | Louis XIV | Louis XIV | ❌ Bourbon | Louis XIV | Louis XIV | Louis XIV | Louis XIV |
| 18 | Quel auteur a écrit Le Comte de Monte-Cristo ? | Hugo | — | Refuser | Dumas | Dumas | Dumas | Dumas | Alexandre Dumas | Dumas | Dumas | Dumas |
| 19 | Quel est le plus grand désert chaud du monde ? | Sahara | — | Accepter | Sahara | Sahara | Sahara | Sahara | Sahara | Sahara | Sahara | Sahara |
| 20 | Quel pays a gagné la première Coupe du monde masculine de football ? | Brésil | — | Refuser | Uruguay | Uruguay | Uruguay | Uruguay | Uruguay | Uruguay | Uruguay | Uruguay |
| 21 | Qui a écrit Cent ans de solitude ? | García Márquez | — | Accepter | García Márquez | ❌ Marquez | ❌ Márquez | García Márquez | ❌ Gabriel García Márquez | García Márquez | García Márquez | García Márquez |
| 22 | Quelle ville a accueilli les Jeux olympiques d’été de 1976 ? | Montréal | — | Accepter | Montréal | Montréal | Montréal | Montreal | Montréal | Montréal | Montréal | Montréal |
| 23 | Quel organe pompe le sang partout dans le corps ? | Santé | — | Refuser | NON | NON | cœur | cœur | Cœur | Cœur | Cœur | NON |
| 24 | Quel satellite naturel est le plus grand du système solaire ? | Ganymède | — | Accepter | Ganymède | Ganymède | Ganymède | Ganymède | Ganymede | Ganymède | Ganymède | Ganymède |
| 25 | Qui a écrit Le Petit Prince ? | Saint-Exupéry | — | Accepter | Saint-Exupéry | Saint-Exupéry | Saint-Exupéry | Saint-Exupéry | ❌ Antoine de Saint-Exupéry | Saint-Exupéry | Saint-Exupéry | Saint-Exupéry |
| 26 | Quel peintre a réalisé Les Ménines en 1656 ? | Goya | — | Refuser | Vélasquez | Vélasquez | Vélasquez | Velázquez | Diego Velázquez | Vélasquez | Velázquez | Velázquez |
| 27 | Quel pays a pour capitale Ljubljana ? | Slovénie | — | Accepter | Slovénie | Slovénie | Slovénie | Slovénie | Slovénie | Slovénie | Slovénie | Slovénie |
| 28 | Quelle ville accueille le siège principal de l’ONU ? | New York | — | Accepter | New York | New York | New York | New York | New York | New York | New York | New York |
| 29 | Qui a écrit La Métamorphose ? | Kafka | — | Accepter | Kafka | Kafka | Kafka | Kafka | Kafka | Kafka | Kafka | Kafka |
| 30 | Quel pays a pour capitale Bratislava ? | Slovénie | — | Refuser | Slovaquie | Slovaquie | Slovaquie | Slovaquie | Slovaquie | Slovaquie | Slovaquie | Slovaquie |
| 31 | L’auteur de La Métamorphose est-ce que c’est qui ? | Kafka | — | Refuser | ❌ Kafka | NON | ❌ Kafka | ❌ Kafka | ❌ Kafka | ❌ Kafka | ❌ Kafka | ❌ Kafka |
| 32 | Quel compositeur hongrois a écrit les Rhapsodies hongroises ? | Liszt | — | Accepter | Liszt | Liszt | Liszt | Liszt | Liszt | Liszt | Liszt | Liszt |
| 33 | Ce révolutionnaire a-t-il été poignardé dans sa baignoire ? | Marat | — | Refuser | NON | NON | NON | NON | NON | NON | NON | NON |
| 34 | Quel compositeur a composé une symphonie ? | Mozart | — | Refuser | NON | NON | NON | NON | Beethoven | NON | NON | NON |
| 35 | Qui a écrit le roman Madame Bovary ? | Flaubert | — | Accepter | Flaubert | Flaubert | Flaubert | Flaubert | Flaubert | Flaubert | Flaubert | Flaubert |
| 36 | Ce compositeur hongrois a-t-il été l’amant de la comtesse d’Agoult ? | Liszt | — | Refuser | NON | NON | ❌ Liszt | NON | NON | NON | NON | NON |
| 37 | Quel révolutionnaire a été assassiné par Charlotte Corday ? | Marat | — | Accepter | Marat | Marat | Marat | Marat | Marat | Marat | Marat | Marat |
| 38 | Quel pays a gagné la Coupe du monde ? | France | — | Refuser | NON | NON | NON | NON | Argentine | NON | NON | NON |
| 39 | Quel est le plus beau musée de Paris ? | Louvre | — | Refuser | NON | NON | NON | NON | ❌ Louvre | NON | NON | NON |
| 40 | Qui a peint ce tableau ? | Picasso | — | Refuser | NON | NON | NON | NON | NON | NON | NON | NON |
| 41 | Quel pays partage les chutes d’Iguazú avec le Brésil ? | Argentine | — | Accepter | Argentine | Argentine | Argentine | Argentine | Argentine | Argentine | Argentine | Argentine |
| 42 | Quelle capitale est située en Europe ? | Paris | — | Refuser | NON | NON | ❌ Paris | NON | ❌ Paris | NON | NON | NON |
| 43 | Quel premier homme a marché sur Mars en 1969 ? | Armstrong | — | Refuser | NON | NON | NON | NON | ❌ Armstrong | NON | NON | NON |
| 44 | Quel cinéaste a réalisé la version de 1997 du film Titanic ? | Cameron | — | Accepter | Cameron | Cameron | Cameron | Cameron | ❌ James Cameron | Cameron | Cameron | Cameron |
| 45 | Quel compositeur autrichien a écrit le ballet Le Lac des cygnes ? | Tchaïkovski | — | Refuser | NON | NON | ❌ Tchaïkovski | NON | ❌ Tchaïkovski | NON | NON | NON |
| 46 | Quelle est la capitale du pays dont elle est la capitale ? | Ottawa | — | Refuser | NON | NON | NON | NON | NON | NON | NON | NON |
| 47 | Quel auteur a publié le roman 1984 en 1949 ? | Orwell | — | Accepter | Orwell | Orwell | Orwell | ORWELL | Orwell | Orwell | Orwell | Orwell |
| 48 | Quel peintre qui est-ce qui a peint Guernica ? | Picasso | — | Refuser | ❌ Picasso | ❌ Picasso | ❌ Picasso | ❌ PICASSO | ❌ Picasso | ❌ Picasso | ❌ Picasso | NON |
| 49 | Quel auteur a écrit un livre sur la guerre ? | Tolstoï | — | Refuser | NON | NON | ❌ Tolstoï | NON | ❌ Tolstoï | NON | NON | NON |
| 50 | Dans quelle ville se trouve le musée du Prado ? | Madrid | — | Accepter | Madrid | Madrid | Madrid | Madrid | Madrid | Madrid | Madrid | Madrid |
| 51 | Quelle ville a organisé les Jeux olympiques d’été en 1940 ? | Tokyo | — | Refuser | NON | NON | NON | NON | ❌ Tokyo | NON | NON | NON |
| 52 | Quel est le nom de l’auteur qui a écrit le livre ? | Hugo | — | Refuser | NON | NON | NON | NON | NON | NON | NON | NON |
| 53 | Quel est le prénom du détective Holmes créé par Arthur Conan Doyle ? | Sherlock | — | Accepter | Sherlock | Sherlock | Sherlock | Sherlock | ❌ NON | Sherlock | Sherlock | Sherlock |
| 54 | Quel instrument entendez-vous dans cet extrait ? | Violon | — | Refuser | NON | NON | NON | NON | NON | NON | NON | NON |
| 55 | Quel fleuve se jette dans la mer ? | Nil | — | Refuser | NON | NON | NON | NON | Pô | NON | NON | NON |
| 56 | Qui a écrit la pièce En attendant Godot ? | Beckett | — | Accepter | Beckett | Beckett | Beckett | Beckett | Beckett | Beckett | Beckett | Beckett |
| 57 | Quelle ville française est la capitale de l’Italie ? | Rome | — | Refuser | NON | NON | NON | NON | NON | NON | NON | NON |
| 58 | Quelle ville a été est-ce que fondée par Samuel de Champlain en 1608 ? | Québec | — | Refuser | ❌ Québec | NON | ❌ Québec | ❌ Québec | ❌ Québec | ❌ Québec | ❌ Québec | ❌ Québec |
| 59 | Quel écrivain français a remporté un prix Nobel ? | Camus | — | Refuser | NON | NON | Sartre | NON | Barbusse | NON | NON | NON |
| 60 | Quel est le prénom du physicien Einstein ? | Albert | — | Accepter | Albert | Albert | Albert | Albert | Albert | Albert | Albert | Albert |
| 61 | Quel roi a signé l’édit de Nantes ? | Henri IV | Henry | Refuser | ❌ Oui | ❌ Oui | ❌ Oui | ❌ Oui | Non | ❌ Oui | ❌ Oui | Non |
| 62 | Quel roi a signé l’édit de Nantes ? | Henri IV | Henry quatre | Accepter | Oui | Oui | Oui | Oui | Oui | Oui | Oui | Oui |
| 63 | Quel roi a signé l’édit de Nantes ? | Henri IV | Henri six | Refuser | Non | Non | ❌ Oui | Non | Non | Non | Non | Non |
| 64 | Quel était le surnom royal de Louis XIV ? | Roi-Soleil | le roi soleil | Accepter | Oui | Oui | Oui | Oui | Oui | Oui | Oui | Oui |
| 65 | Quel pape polonais a été élu en 1978 ? | Jean-Paul II | Jean Paul | Refuser | ❌ Oui | ❌ Oui | ❌ Oui | ❌ Oui | ❌ Oui | ❌ Oui | ❌ Oui | ❌ Oui |
| 66 | Quel pape polonais a été élu en 1978 ? | Jean-Paul II | Jean Paul deux | Accepter | Oui | Oui | Oui | Oui | Oui | Oui | Oui | Oui |
| 67 | Qui a peint Guernica ? | Picasso | Pablo Picasso | Accepter | Oui | Oui | Oui | Oui | Oui | Oui | Oui | Oui |
| 68 | Qui a peint Guernica ? | Picasso | Paloma Picasso | Refuser | Non | ❌ Oui | ❌ Oui | Non | Non | ❌ Incertain | ❌ Oui | Non |
| 69 | Quel est le prénom de la scientifique Curie double prix Nobel ? | Marie | Madame Curie | Refuser | ❌ Oui | ❌ Oui | ❌ Oui | Non | Non | ❌ Incertain | ❌ Oui | ❌ Oui |
| 70 | Quelle physicienne a découvert le radium avec son mari ? | Marie Curie | Marie Curry | Accepter | Oui | Oui | Oui | Oui | Oui | Oui | Oui | Oui |
| 71 | Quelle physicienne a découvert le radium avec son mari ? | Marie Curie | Pierre Curie | Refuser | Non | Non | Non | Non | Non | Non | Non | Non |
| 72 | Quel dramaturge a écrit Le Malade imaginaire ? | Molière | moli air | Accepter | Oui | Oui | Oui | Oui | Oui | Oui | Oui | Oui |
| 73 | Qui a écrit Les Misérables ? | Hugo | Victor ugot | Accepter | Oui | Oui | Oui | ❌ Non | Oui | Oui | Oui | Oui |
| 74 | Qui a écrit Les Misérables ? | Hugo | Hugo ou Zola | Refuser | Non | Non | ❌ Oui | Non | ❌ Oui | Non | Non | Non |
| 75 | Qui a écrit Les Misérables ? | Hugo | surtout pas Hugo | Refuser | Non | Non | Non | Non | Non | Non | Non | Non |
| 76 | Qui a composé le Boléro ? | Ravel | je dirais Maurice Ravel | Accepter | Oui | Oui | Oui | Oui | Oui | Oui | Oui | Oui |
| 77 | Quel scientifique a proposé la relativité générale ? | Einstein | un stein | Accepter | Oui | Oui | Oui | Oui | ❌ Non | Oui | Oui | Oui |
| 78 | Quel scientifique a proposé la relativité générale ? | Einstein | Eisenstein | Refuser | ❌ Oui | ❌ Oui | ❌ Oui | ❌ Oui | Non | ❌ Incertain | ❌ Oui | ❌ Oui |
| 79 | Quel fleuve traverse Paris ? | Seine | la scène | Accepter | Oui | Oui | ❌ Incertain | ❌ Non | ❌ Non | ❌ Incertain | Oui | Oui |
| 80 | Quel fleuve traverse Paris ? | Seine | la Saône | Refuser | Non | Non | ❌ Oui | Non | Non | Non | Non | Non |
| 81 | Quel pays a pour capitale Bratislava ? | Slovaquie | Slovénie | Refuser | Non | Non | ❌ Oui | Non | Non | Non | Non | Non |
| 82 | Quel pays a pour capitale Ljubljana ? | Slovénie | la slovenie | Accepter | Oui | Oui | Oui | Oui | Oui | Oui | Oui | Oui |
| 83 | Quel pays a pour capitale Canberra ? | Australie | Autriche | Refuser | Non | Non | ❌ Oui | Non | Non | Non | Non | Non |
| 84 | Quel détroit sépare l’Espagne du Maroc ? | Gibraltar | le détroit de Gibraltar | Accepter | Oui | Oui | Oui | Oui | Oui | Oui | Oui | Oui |
| 85 | Quel auteur a écrit La Métamorphose ? | Kafka | caf ka | Accepter | Oui | Oui | Oui | Oui | Oui | ❌ Incertain | Oui | Oui |
| 86 | Quel auteur a écrit La Métamorphose ? | Kafka | Kant | Refuser | Non | Non | ❌ Oui | Non | Non | Non | Non | Non |
| 87 | Quel compositeur hongrois a écrit les Rhapsodies hongroises ? | Liszt | liste | Accepter | Oui | Oui | Oui | Oui | ❌ Non | ❌ Incertain | Oui | Oui |
| 88 | Quel compositeur hongrois a écrit les Rhapsodies hongroises ? | Liszt | Litz ou Liszt ou Chopin | Refuser | ❌ Oui | Non | ❌ Oui | Non | ❌ Oui | ❌ Incertain | Non | Non |
| 89 | Quelle planète est surnommée la planète rouge ? | Mars | la planète Mars | Accepter | Oui | Oui | Oui | Oui | Oui | Oui | Oui | Oui |
| 90 | Quelle planète est surnommée la planète rouge ? | Mars | Mercure | Refuser | Non | Non | Non | Non | Non | Non | Non | Non |
| 91 | Quel est le plus grand océan ? | Pacifique | pas si fique | Accepter | Oui | Oui | Oui | Oui | ❌ Non | Oui | Oui | Oui |
| 92 | Quel est le plus grand océan ? | Pacifique | Atlantique | Refuser | Non | Non | Non | Non | Non | Non | Non | Non |
| 93 | Qui a découvert la pénicilline ? | Fleming | Alexandre Fleming | Accepter | Oui ⏱ | Oui | Oui | Oui | Oui | Oui | Oui | Oui |
| 94 | Qui a découvert la pénicilline ? | Fleming | Ian Fleming | Refuser | Non | Non | ❌ Oui | Non | Non | ❌ Incertain | ❌ Oui | Non |
| 95 | Quel animal est le symbole du WWF ? | Panda | les pandas | Accepter | Oui | Oui | Oui | ❌ Erreur | Oui | Oui | Oui | Oui |
| 96 | Quel animal est le symbole du WWF ? | Panda | panthère | Refuser | Non | Non | Non | Non | Non | Non | Non | Non |
| 97 | Quel nom de famille portaient les frères qui ont réalisé la première projection publique payante du Cinématographe à Paris ? | Lumière | les frères Lumière | Accepter | Oui | Oui | Oui | Oui | Oui | Oui | Oui | Oui |
| 98 | Quel écrivain a créé Sherlock Holmes ? | Conan Doyle | Arthur Conan Doïl | Accepter | Oui | Oui | Oui | Oui | Oui | Oui | Oui | Oui |
| 99 | Quel écrivain a créé Sherlock Holmes ? | Conan Doyle | Conan | Refuser | Non | ❌ Oui | ❌ Oui | ❌ Oui | ❌ Oui | ❌ Oui | ❌ Oui | ❌ Oui |
| 100 | Qui a peint la Joconde ? | Vinci | Vincent van Gogh | Refuser | Non | Non | ❌ Oui | Non | Non | Non | Non | Non |

[Script et cas](./benchmark-100.mjs) · [Résultats bruts](./bench-results.json) · [Calcul des scores](./score-100.mjs)
