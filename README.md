# DeepFake Shield

Plateforme web d’aide au recrutement permettant d’analyser les vidéos et enregistrements audio de candidats afin de repérer des indices possibles de manipulation par intelligence artificielle.

## Parcours utilisateur (5 étapes)

1. **Connexion** : authentification sécurisée du recruteur via Google (Firebase Authentication).
2. **Sélection du candidat** : création ou choix d’un dossier candidat privé dans Firestore.
3. **Import média** : dépôt d’une vidéo (`MP4`, `WebM`, `MOV`) ou d’un audio (`MP3`, `WAV`, `M4A`, `OGG`).
4. **Analyse** :
   - calcul local de l’empreinte **SHA-256**,
   - décodage audio et analyse spectrale (**Web Audio API** + FFT),
   - extraction d’images clés vidéo (**Canvas API**),
   - inspection multimodale côté serveur via l’API **Gemini** (`@google/genai`).
5. **Rapport d’indices** : conclusion nuancée, horodatages interactifs synchronisés au lecteur, contrôles techniques, questions recommandées pour un entretien en direct, notes recruteur et export JSON / HTML / impression.

## Technologies utilisées

- **Frontend** : React 19, TypeScript, Vite, Tailwind CSS v4, Lucide React
- **Backend** : Node.js, Express, TypeScript (`tsx`)
- **IA multimodale** : `@google/genai` (appelé exclusivement côté serveur)
- **Traitement média navigateur** : Web Audio API, HTML5 Video/Audio, Canvas API, Web Crypto API
- **Authentification & base de données** : Firebase Authentication (Google) et Cloud Firestore

## Installation locale

### 1. Installer les dépendances

```bash
npm install
```

### 2. Configurer les variables d’environnement

Copiez `.env.example` vers `.env` et renseignez votre propre clé Gemini :

```bash
cp .env.example .env
```

```env
GEMINI_API_KEY="VOTRE_CLE_GEMINI"
```

### 3. Configurer Firebase

1. Créez un projet dans la [console Firebase](https://console.firebase.google.com/).
2. Activez **Authentication → Méthode de connexion → Google**.
3. Créez une base de données **Cloud Firestore**.
4. Copiez `firebase-applet-config.example.json` vers `firebase-applet-config.json` et complétez les valeurs avec la configuration de votre application Web Firebase.
5. Publiez le contenu de `firestore.rules` dans **Firestore Database → Règles**.

### 4. Lancer l’application

```bash
npm run dev
```

L’application sera accessible sur `http://localhost:3000`.

## Confidentialité et limites méthodologiques

- Les clés privées (`GEMINI_API_KEY`) restent exclusivement côté serveur.
- Les médias sont analysés sans conservation côté serveur.
- Chaque recruteur accède uniquement à ses propres candidats et rapports grâce aux règles de sécurité Firestore.
- Cet outil constitue une aide à la vérification humaine : aucun résultat automatisé ne remplace un entretien en direct.
