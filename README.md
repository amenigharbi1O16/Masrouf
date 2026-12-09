# Masrouf — Application Mobile React Native (Expo 58)

Application de gestion budgétaire personnelle et familiale **locale** (Français, Arabe RTL, Anglais — **822 clés**) construite avec **Expo ~58.0.26**, **React Native 0.88.1**, **TypeScript ~6.0.3**, **Expo Router ~58.0.32** et **SQLite (`expo-sqlite ~58.0.18`)**. Les transactions et données restent dans SQLite.

## Documentation Technique Complète (`../docs/`)

- **Point d'entrée & index complet :** [`docs/README.md`](file:///c:/Users/USER/Documents/react-native-project/docs/README.md) · [`docs_explications/README.md`](file:///c:/Users/USER/Documents/react-native-project/docs_explications/README.md) · [`docs/00_INDEX_ET_GUIDE_COMPLET.md`](file:///c:/Users/USER/Documents/react-native-project/docs/00_INDEX_ET_GUIDE_COMPLET.md) · [`ANALYSE_COMPLETE_MASROUF.md`](file:///c:/Users/USER/Documents/react-native-project/ANALYSE_COMPLETE_MASROUF.md)
- **Guide des 38 bibliothèques, Navigation & Notifications :** [`librairies.md`](file:///c:/Users/USER/Documents/react-native-project/docs/explications/librairies.md) · [`navigation.md`](file:///c:/Users/USER/Documents/react-native-project/docs/explications/navigation.md) · [`notifications.md`](file:///c:/Users/USER/Documents/react-native-project/docs/explications/notifications.md)
- **Profils documentés (écran, UI & code) :** **Normal User**, **Parent**, **Enfant** ([Comparatif & Conformité](file:///c:/Users/USER/Documents/react-native-project/docs/02C_COMPARAISON_ET_CONFORMITE_PROFILS.md))
- **31 fichiers composants & Design System :** [`docs/COMPOSANTS/`](file:///c:/Users/USER/Documents/react-native-project/docs/COMPOSANTS/00_INDEX_COMPOSANTS.md) et [`docs/DESIGN/`](file:///c:/Users/USER/Documents/react-native-project/docs/DESIGN/00_INDEX_DESIGN.md)
- **SQLite (21 tables + 8 vues) & Passerelle :** [`docs/04_BASE_DE_DONNEES_ET_PERSISTANCE/`](file:///c:/Users/USER/Documents/react-native-project/docs/04_BASE_DE_DONNEES_ET_PERSISTANCE/01_SCHEMA_SQLITE_21_TABLES_8_VUES.md)
- **Exigences pédagogiques & Soutenance orale :** [`docs/06_EXIGENCES_PROFESSEUR_ET_ORAL/`](file:///c:/Users/USER/Documents/react-native-project/docs/06_EXIGENCES_PROFESSEUR_ET_ORAL/01_LES_6_EXIGENCES_DU_PROFESSEUR.md)
- **Modélisation académique UML :** [`docs/ACADEMIQUE/DOSSIER_ACADEMIQUE_UML_PDF.md`](file:///c:/Users/USER/Documents/react-native-project/docs/ACADEMIQUE/DOSSIER_ACADEMIQUE_UML_PDF.md)

## Commandes de Développement

```bash
npm install
npx expo start
npx tsc --noEmit
```

## Saisie vocale

Le bouton micro de l'accueil ouvre la saisie vocale; le champ phrase reçoit automatiquement le focus et affiche le clavier. Touchez le micro du clavier pour dicter. Masrouf analyse le texte reçu et affiche un aperçu à confirmer. Il n'y a ni enregistrement audio dans Masrouf ni backend de transcription. La dictée dépend du clavier installé. Consultez [`docs/VOICE_RECOGNITION.md`](docs/VOICE_RECOGNITION.md).
