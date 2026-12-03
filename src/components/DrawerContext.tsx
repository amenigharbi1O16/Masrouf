/**
 * FICHIER : src/components/DrawerContext.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-045
 * CONTEXTE : DrawerContext & DrawerProvider (Gestionnaire d'État du Tiroir Latéral)
 *
 * MISSION DU FICHIER :
 * Centraliser l'état d'ouverture/fermeture (`visible`, `open()`, `close()`) du menu tiroir
 * de navigation latérale via un contexte React global (`DrawerCtx`) et exposer le hook `useDrawer()`.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Permet à n'importe quel composant (notamment le bouton menu hamburger de `AppHeader`
 * ou les éléments internes des tiroirs `AdminDrawer` et `AppDrawer`) d'ouvrir ou de fermer
 * le tiroir latéral sans faire transiter de props à travers chaque écran.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * Ce fichier n'affiche aucun élément visuel par lui-même (`DrawerProvider` ne rend que `{children}`).
 * Son état booléen `visible` déclenche l'affichage animé du menu coulissant vert forêt
 * (avec assombrissement de l'arrière-plan) monté au sommet de l'application par `DrawerHost.tsx`
 * selon le rôle de l'utilisateur connecté :
 * - Si `me.role === 'parent'` (ou `'admin'` hérité) -> `<AdminDrawer />`
 * - Si `me.role === 'user'` ou `'child'` -> `<AppDrawer />`
 * (Note architecturale : le rendu du tiroir a été délégué à `DrawerHost` pour éviter les cycles
 * d'importation entre `DrawerContext`, `AdminDrawer` et `SideDrawer`.)
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `react` (`createContext`, `useCallback`, `useContext`, `useMemo`, `useState`) : gestion du contexte global et de l'état `visible`.
 */

// Importe React et les hooks de contexte/mémorisation : n'affiche rien à l'écran,
// sert à stocker l'état `visible` du tiroir latéral et à le partager via `DrawerCtx` et `useDrawer()`.
import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

/**
 * Interface du contexte de gestion du tiroir latéral.
 */
interface Ctx {
  /** Ouvre le tiroir latéral en passant `visible` à `true` (ex. appui sur le bouton menu de l'en-tête) */
  open: () => void;
  /** Ferme le tiroir latéral en passant `visible` à `false` (ex. navigation, appui sur le fond sombre ou bouton fermer) */
  close: () => void;
  /** Indique si le tiroir latéral doit actuellement être affiché à l'écran (`true`) ou masqué (`false`) */
  visible: boolean;
}

// Création (ou récupération depuis `globalThis` en développement) du contexte global du tiroir.
// La conservation sur `globalThis.__masrouf_drawer_ctx__` évite qu'un rechargement à chaud (Fast Refresh / HMR)
// ne recrée une nouvelle référence de contexte et ne désynchronise `DrawerProvider` et `useDrawer()`.
const DrawerCtx: React.Context<Ctx> =
  ((globalThis as any).__masrouf_drawer_ctx__ as React.Context<Ctx>) ||
  createContext<Ctx>({
    open: () => { },
    close: () => { },
    visible: false,
  });
if (process.env.NODE_ENV !== 'production') {
  (globalThis as any).__masrouf_drawer_ctx__ = DrawerCtx;
}

/**
 * Hook personnalisé permettant à n'importe quel écran ou barre d'en-tête
 * d'ouvrir (`open`), de fermer (`close`) ou d'observer (`visible`) le tiroir latéral.
 */
export const useDrawer = () => useContext(DrawerCtx);

/**
 * Fournisseur de contexte englobant l'application pour partager l'état d'ouverture du tiroir
 * avec l'ensemble des écrans et avec `DrawerHost`.
 */
export function DrawerProvider({ children }: { children: React.ReactNode }) {
  // État local contrôlant la visibilité du tiroir latéral (fermé par défaut au lancement)
  const [visible, setVisible] = useState(false);

  // Fonctions mémorisées pour éviter de déclencher des re-rendus inutiles chez les consommateurs du contexte
  const open = useCallback(() => setVisible(true), []);
  const close = useCallback(() => setVisible(false), []);
  // Objet valeur du contexte recalculé uniquement lorsque `visible` change
  const value = useMemo(
    () => ({ open, close, visible }),
    [open, close, visible]
  );

  // Diffuse `value` à toute l'arborescence enfant sans ajouter de conteneur visuel à l'écran
  return (
    <DrawerCtx.Provider value={value}>
      {children}
    </DrawerCtx.Provider>
  );
}
