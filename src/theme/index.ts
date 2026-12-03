// ============================================================
// FICHIER : src/theme/index.ts
// MISSION DU FICHIER :
//   Point d'entrée unique et centralisé (barrel export) pour l'ensemble du système
//   de design (Design System) de l'application Masrouf.
//
// DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
//   Permet à n'importe quel écran ou composant d'importer les constantes de styles,
//   couleurs, espacements, rayons de bordure et typographies via un chemin court `@/theme`
//   plutôt que de multiplier les chemins relatifs vers `src/constants/theme`.
//
// ANALOGIE DE LA VIE RÉELLE :
//   C'est le guide de style et la charte graphique de la marque reliés en un seul classeur :
//   tout le monde (développeurs, designers, composants visuels) s'y réfère pour s'assurer
//   qu'un bouton ou une carte respecte exactement les rayons (`radius`), le bon vert forêt,
//   et que les marges restent toujours régulières et harmonieuses.
//
// CE QUI EST AFFICHÉ À L'ÉCRAN / IMPACT SUR L'INTERFACE :
//   Garantit une cohérence visuelle parfaite sur tous les écrans de l'application (routes `src/app/`),
//   en fournissant les couleurs (vert forêt #112B28, crème #FBFAF6, menthe #D9EEDD, corail #DC7770),
//   les arrondis (16px/24px/28px), la typographie et les préréglages de cartes/boutons/champs.
//
// LIBRAIRIES ET MODULES UTILISÉS :
//   - `../constants/theme` : source unique des constantes graphiques réexportées ici.
// ============================================================

// Réexporte l'ensemble des jetons de design (`colors`, `space`, `radius`, `type`, `fontSizes`, `cardStyle`, `buttonStyle`, `inputStyle`) utilisés pour styliser les écrans
export * from '../constants/theme';
// Réexporte explicitement les objets agrégés (`Theme`, `Colors`, `Spacing`) pour garantir leur visibilité dans les imports nommés `@/theme`
export { Theme, Colors, Spacing } from '../constants/theme';
