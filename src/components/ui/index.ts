/**
 * FICHIER : src/components/ui/index.ts
 * IDENTIFIANT INVENTAIRE : FICHIER-052
 * MODULE : Point d'Exportation Central des Composants UI Atomiques
 *
 * MISSION DU FICHIER :
 * Centraliser sous un seul point d'entrée (`@/components/ui`) tous les composants atomiques
 * d'interface utilisateur ainsi que leurs types publics associés.
 *
 * RÔLE DU MODULE :
 * Regroupe et réexporte l'ensemble des briques atomiques d'interface utilisateur
 * afin de permettre des imports propres et standardisés (ex: `import { Button, Input } from '@/components/ui'`).
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Simplifie et homogénéise les imports dans l'ensemble des écrans et composants métier
 * (formulaires, tableaux de bord, états vides, écrans de chargement et graphiques d'analyse).
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN (IMPACT SUR L'INTERFACE) :
 * Ce fichier ne rend rien directement : il expose les briques visuelles affichées partout dans
 * Masrouf (bannières d'alerte, boutons, cartes d'état vide, champs de saisie, pastilles de prix,
 * graphiques mensuels en capsules, squelettes de chargement et textes typographiques).
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS (MODULES RÉEXPORTÉS) :
 * - `./AlertBanner` : bannière d'alerte 4 tonalités (`AlertBanner`, type `Tone`).
 * - `./Button` : bouton tactile principal/secondaire/danger avec spinner (`Button`).
 * - `./EmptyState` : carte pédagogique d'état vide avec médaillon et action (`EmptyState`).
 * - `./Input` : champ de saisie stylisé bilingue avec label, erreur et aide (`Input`).
 * - `./PriceIndicator` : pastille de comparaison de prix unitaire (`PriceIndicator`).
 * - `./PillBarChart` : histogramme mensuel interactif en capsules (`PillBarChart`, `formatShortAmount`, `PillBarChartProps`).
 * - `./Skeleton` : blocs animés de chargement et écran squelette complet (`Skeleton`, `LoadingScreen`).
 * - `./Typography` : hiérarchie textuelle standardisée (`Eyebrow`, `SectionTitle`, `Body`, `Hint`).
 */

// Réexporte AlertBanner et Tone : bannières colorées d'information, succès, alerte et erreur
export * from './AlertBanner';
// Réexporte Button : boutons d'action pleine largeur (primary, secondary, danger) avec spinner de chargement
export * from './Button';
// Réexporte EmptyState : cartes d'état vide avec icône en médaillon, message pédagogique et bouton optionnel
export * from './EmptyState';
// Réexporte Input : champs de saisie encadrés avec libellé supérieur, mode mot de passe, erreur et aide
export * from './Input';
// Réexporte PriceIndicator : pastilles d'évolution de prix unitaire (premier achat, hausse, baisse, stabilité)
export * from './PriceIndicator';
// Réexporte PillBarChart, PillBarChartProps et formatShortAmount : graphique mensuel en capsules et légende interactive
export * from './PillBarChart';
// Réexporte Skeleton et LoadingScreen : silhouettes animées pulsantes et écran complet de démarrage
export * from './Skeleton';
// Réexporte Eyebrow, SectionTitle, Body et Hint : niveaux typographiques uniformes adaptés au RTL/LTR
export * from './Typography';
