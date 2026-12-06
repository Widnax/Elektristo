# Elektristo

Application de révision en français pour préparer le CAP électricien. Le build web produit un fichier HTML autonome ouvrable directement, une PWA hors ligne et une application Android avec Capacitor.

## Démarrer en local

1. Installer Node.js (version LTS) et npm.
2. À la racine du projet, lancer `npm install` puis `npm run build`.
3. Ouvrir `dist/index.html` dans un navigateur pour utiliser le fichier HTML autonome, sans serveur.

Pour développer avec rechargement à chaud, lancer `npm run dev`. Pour tester le site de production sous HTTP, lancer `npm run preview`. Le service worker PWA est actif sous HTTP/HTTPS; ouvrir l'application en ligne au moins une fois pour mettre les fichiers en cache. Le HTML autonome reste utilisable directement avec les fonctions principales et sans réseau.

## Application Android (APK)

Prérequis : Android Studio, Android SDK et JDK 21 ou plus récent (le JDK fourni par Android Studio convient).

1. Le projet natif est dans `android/`. Si la plateforme a été supprimée, la recréer avec `npx cap add android`.
2. Synchroniser les fichiers web avec `npm run cap:sync`.
3. Ouvrir le projet natif avec `npm run android`, puis construire l'APK depuis Android Studio (Build > Build Bundle(s) / APK(s) > Build APK(s)).

En ligne de commande Windows, après avoir sélectionné un JDK 21+ : `android\gradlew.bat -p android assembleDebug`. L'APK de test est généré dans `android/app/build/outputs/apk/debug/app-debug.apk`.

Après chaque modification web, relancer `npm run cap:sync` avant de reconstruire l'APK. Une publication Play Store ou une signature de production nécessitera une configuration de signature séparée.

## Ajouter et mettre à jour des quiz

Les quiz et leur version sont centralisés dans `src/quizzes.ts`. Ajouter un objet `Quiz` dans la liste `quizzes` et des objets `Question` dans son tableau `questions`. Types pris en charge :

- `single` : une réponse, avec les indices corrects dans `correct`;
- `multi` : plusieurs réponses, avec tous les indices corrects dans `correct`;
- `numeric` : renseigner `value`, `unit` et éventuellement `tolerance`.

Les explications sont affichées après validation. La version `2026.2` ajoute 15 questions à chacun des quiz NF C 15-100, NF C 14-100 et NF C 16-600. Les références d'édition et leurs dates de vérification sont attachées aux quiz normatifs et affichées pendant la révision. La série NF C 15-100 indiquée est celle publiée à partir d'août 2024; la NF C 14-100 est référencée à juillet 2021; la NF C 16-600 est référencée à juillet 2017. Vérifier le statut, les amendements et la partie applicable dans le catalogue AFNOR avant usage. Lorsqu'une norme ou un référentiel évolue, vérifier et dater les questions qui en dépendent dans les sources officielles avant de les publier; adapter la version de contenu en conséquence. Les filtres et quiz mixtes reprennent automatiquement les quiz de la banque.

## Fonctionnalités

- Progression, score, niveaux, séries et préférences sonores mémorisés dans le navigateur.
- QCU, QCM, saisie numérique et calculatrice intégrée.
- Recherche, catégories, quiz aléatoires mixtes et raccourcis vers les organismes de référence.
- Aucun compte requis; les données de progression restent locales à l'appareil.

## Sources et prudence

Les questions fournies sont des exemples pédagogiques, pas un résumé officiel des normes. Les normes AFNOR peuvent être payantes et évoluer. Vérifier systématiquement l'édition applicable, les textes réglementaires, le référentiel d'examen et les procédures de sécurité avant toute intervention réelle. En cas de doute, demander conseil à l'enseignant ou à l'encadrant habilité.

- AFNOR : https://www.boutique.afnor.org/
- Éduscol : https://eduscol.education.fr/
- INRS : https://www.inrs.fr/
- Norme NF C15-100 Legrand : https://www.legrand.fr/pro/normes-et-reglementations/norme-nf-c-15-100/norme-nf-c-15-100-suivez-le-guide

## Limites de cette première version

La progression est stockée localement et ne se synchronise pas entre appareils. Les illustrations pédagogiques peuvent être ajoutées sous forme de fichiers dans `public/`, puis référencées dans la question; aucun visuel technique n'est fourni par défaut. Le site utilise Google Fonts lorsqu'une connexion est disponible et reprend une police système en mode hors ligne.

## Projet futur
Rajouter des questionnaires :
- avec images
- symboles
- schémas
- calculs
