/**
 * FICHIER : src/app/comparer-prix.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-018
 * ÉCRAN : ECRAN-FORM-04 (Comparateur de Prix Avant Confirmation)
 *
 * MISSION DU FICHIER :
 * Analyser le prix du produit avant de valider définitivement l'achat dans SQLite :
 * 1. Calcule automatiquement le nouveau prix unitaire au litre/kg/pièce (`prix / quantité`).
 * 2. Interroge la table `purchases` pour retrouver le dernier achat du même produit avec la même unité.
 * 3. Calcule la variation de prix (delta monétaire en DT et pourcentage d'inflation/économie).
 * 4. Trace la courbe d'évolution des prix sur les 6 derniers passages en caisse via `PriceChart`.
 * 5. Simule l'impact immédiat sur l'enveloppe budgétaire de la catégorie (ex: 'Alimentation : 345 DT / 400 DT').
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Il transforme Masrouf d'un simple carnet passif en un véritable conseiller d'achat intelligent.
 * L'utilisateur voit immédiatement s'il fait une bonne affaire ou s'il subit une hausse de prix abusive du magasin.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN POUR L'UTILISATEUR :
 * - Un en-tête avec titre traduit 'Comparer le prix' et flèche retour.
 * - Le surtitre 'AVANT DE CONFIRMER L'ACHAT'.
 * - La carte du produit affichant son nom, sa catégorie et le nouveau prix unitaire calculé.
 * - Deux lignes comparatives : 'Prix unitaire précédent' (ex: 1.450 DT / l) et 'Nouveau prix unitaire' (ex: 1.600 DT / l).
 * - Une pastille visuelle `PriceIndicator` verte (économie avec flèche vers le bas) ou rouge corail (inflation avec flèche vers le haut).
 * - La date et l'enseigne du précédent achat (ex: 'Monoprix · 02/11/2026').
 * - Le graphique linéaire React Native `PriceChart` (vues `<View>`) montrant la courbe d'évolution du prix au fil des mois.
 * - Une ligne de simulation budgétaire affichant la consommation de l'enveloppe (rouge si dépassement).
 * - Un grand bouton vert 'Confirmer et enregistrer l'achat'.
 * - Un bouton secondaire clair 'Modifier l'achat' pour corriger une erreur de saisie.
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `expo-router` (`useLocalSearchParams`, `useRouter`) : lecture des paramètres d'achat transmis par le formulaire et redirections.
 * - `react` : moteur JSX du composant fonctionnel.
 * - `react-native` (`View`) : conteneur visuel pour l'alerte de budget manquant.
 * - `@/components/Screen`, `@/components/Cards` (`ProductCard`, `InfoRow`), `@/components/PriceChart` (`PriceChart`).
 * - `@/components/ui` (`AlertBanner`, `Button`, `EmptyState`, `Eyebrow`, `PriceIndicator`).
 * - `@/state/store` (`useStore`), `@/state/selectors`, `@/utils/format`, `@/utils/i18n`.
 */

// Hook `useLocalSearchParams` pour lire les données de l'achat transmises dans l'URL, et `useRouter` pour revenir ou rediriger vers `/confirmation` ou `/budget-mois`
import { useLocalSearchParams, useRouter } from 'expo-router';
// Bibliothèque React pour définir le composant d'écran et son arbre JSX
import React from 'react';
// Conteneur natif `View` utilisé ici pour regrouper verticalement la bannière d'alerte et le bouton d'action si aucun budget n'est défini
import { View } from 'react-native';
// Composants de cartes : `ProductCard` affiche la fiche produit (photo/icône, nom, catégorie, prix unitaire) et `InfoRow` affiche chaque ligne clé/valeur (ancien/nouveau prix, date, magasin, total, budget)
import { InfoRow, ProductCard } from '@/components/Cards';
// Composant `PriceChart` : trace à l'écran la carte blanche avec la courbe linéaire vert forêt des 6 derniers prix unitaires
import { PriceChart } from '@/components/PriceChart';
// Conteneur d'écran standard Masrouf : affiche la barre d'en-tête avec flèche retour, le fond crème (#FBFAF6) et le défilement SafeArea
import { Screen } from '@/components/Screen';
// Composants atomiques UI : `AlertBanner` (bannière jaune d'avertissement), `Button` (boutons vert/menthe), `EmptyState` (carte d'erreur si données absentes), `Eyebrow` (surtitre gris), `PriceIndicator` (pastille verte/corail/or de variation de prix)
import {
  AlertBanner,
  Button,
  EmptyState,
  Eyebrow,
  PriceIndicator,
} from '@/components/ui';
// Sélecteurs SQLite : nom de catégorie, budget actif, dernier achat comparable, calcul d'écart de prix, historique des achats du produit, total dépensé par rayon et prix unitaire
import {
  categoryName,
  currentBudget,
  previousPurchase,
  priceChange,
  productPurchases,
  spentByCategory,
  unitOf,
} from '@/state/selectors';
// Magasin d'état global connecté à SQLite : fournit `db`, le profil `me`, la période `selectedBudget` et `actions` (addPurchase / updatePurchase)
import { useStore } from '@/state/store';
// Fonctions utilitaires de calcul et formatage monétaire tunisien (millimes, dates ISO/lisibles, mois abrégés, montants DT, prix unitaire)
import {
  dt,
  fmtDate,
  money,
  monthShort,
  parseISO,
  short,
  unitPrice,
} from '@/utils/format';
// Système d'internationalisation (`t`) et détection du sens d'écriture droite-à-gauche (`isRTL` pour l'arabe)
import { useTranslation } from '@/utils/i18n';

/**
 * MISSION DU COMPOSANT :
 * Gérer l'écran d'analyse comparative de prix avant confirmation en base de données.
 *
 * RÔLE DANS L'APPLICATION :
 * Récupère les paramètres de l'achat saisis à l'écran précédent, interroge l'historique SQLite
 * et effectue les calculs de variation monétaire et de pourcentage d'inflation.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * La vue comparative complète avec la carte produit, la pastille d'inflation, le graphique `PriceChart` et le bouton vert de confirmation.
 */
export default function ComparePriceScreen() {
  // Hook de navigation Expo Router
  const router = useRouter();
  // Récupération des paramètres de l'achat transmis depuis le formulaire
  const q = useLocalSearchParams<{
    productId: string;
    price: string;
    quantity: string;
    unit: string;
    store: string;
    date: string;
    purchaseId?: string;
  }>();
  // Extraction des données de la base, de l'utilisateur connecté, du budget sélectionné et des actions
  const { db, me, selectedBudget, actions } = useStore();
  // Fonctions de traduction et sens de lecture
  const { t, isRTL } = useTranslation();

  // Détection d'un profil Enfant (rôle ou type de compte 'child') qui dispose d'une allocation dédiée
  const isChildUser = me?.role === 'child' || me?.accountType === 'child';
  // Budget de référence : priorité à la période sélectionnée par l'utilisateur, sinon budget en cours dans SQLite
  const activeBudget = selectedBudget ?? (me ? currentBudget(db, me.id) : null);
  // Vérification de la présence d'un budget actif, d'un profil enfant ou d'une enveloppe/solde utilisateur avant d'autoriser l'enregistrement
  const hasBudget = Boolean(
    (selectedBudget && Number(selectedBudget.total) > 0) ||
    (activeBudget && Number(activeBudget.total) > 0) ||
    isChildUser ||
    (me && (
      (me.balance !== undefined && me.balance > 0) ||
      (me.allocatedTotal !== undefined && me.allocatedTotal > 0) ||
      (me.budgetMensuel !== undefined && me.budgetMensuel > 0)
    ))
  );

  // Recherche de l'article dans le catalogue SQLite
  const product = db.products.find((p) => p.id === q.productId);
  // Conversion numérique du prix total payé et de la quantité achetée depuis les paramètres URL
  const price = Number(q.price);
  const quantity = Number(q.quantity);

  // Sécurité : si l'article, la session ou les montants sont invalides, affiche une carte EmptyState avec bouton retour
  if (!product || !me || !Number.isFinite(price) || !(quantity > 0)) {
    return (
      // Écran de secours avec titre traduit et flèche retour
      <Screen title={t('comparaison_prix_titre')} back>
        {/* Carte d'état vide signalant qu'aucune donnée valide n'est à comparer */}
        <EmptyState
          title={t('rien_a_comparer')}
          actionLabel={t('retour')}
          onAction={() => router.back()}
        />
      </Screen>
    );
  }

  // Identifiant si l'achat est en cours de modification plutôt que de création
  const editingId = q.purchaseId;
  // Calcul mathématique du nouveau prix unitaire strict au millime près : prix_total / quantité
  const newUnit = unitPrice(price, quantity);
  // Recherche du dernier achat de référence enregistré dans SQLite pour cet article avec la même unité
  const prev = previousPurchase(db, product.id, q.date, q.unit, editingId);
  // Calcul de la variation relative : ((nouveau - ancien) / ancien) * 100
  const change = prev ? priceChange(unitOf(prev), newUnit) : null;
  // Détection si l'utilisateur a changé d'unité par rapport aux achats passés (ex: acheté en pack au lieu de litre)
  const mismatch =
    productPurchases(db, product.id).some(
      (p) => p.id !== editingId && p.unit !== q.unit
    ) && !prev;

  // Préparation de la série de données historiques pour le tracé de la courbe linéaire
  const history = productPurchases(db, product.id)
    .filter((p) => p.id !== editingId && p.unit === q.unit)
    .map((p) => ({ date: p.date, v: unitOf(p) }));

  // Tri chronologique des 6 derniers points pour une courbe lisible
  const series = [...history, { date: q.date, v: newUnit }]
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .slice(-6)
    .map((p) => ({
      label: monthShort(parseISO(p.date).getUTCMonth()),
      value: p.v,
    }));

  // Simulation de l'impact de cet achat sur le budget de référence sélectionné
  const budget = selectedBudget ?? (me ? currentBudget(db, me.id) : null);
  // Identifiant du rayon/catégorie auquel appartient le produit
  const catId = product.categoryId;
  // Vérifie si la date de cet achat tombe à l'intérieur des bornes de la période budgétaire active
  const inBudget = !!budget && q.date >= budget.start && q.date <= budget.end;
  // Montant simulé déjà consommé dans ce rayon (hors achat en cours d'édition) + prix de cet achat s'il appartient à la période
  const spentAfter = budget
    ? (spentByCategory(db, me.id, budget.start, budget.end, editingId)[catId] ??
        0) + (inBudget ? price : 0)
    : 0;
  // Enveloppe maximale allouée pour cette catégorie dans le budget de référence
  const alloc = budget?.allocations[catId] ?? 0;

  /**
   * MISSION DE LA FONCTION :
   * Confirmer et enregistrer définitivement l'achat dans la table SQLite 'purchases'.
   *
   * RÔLE DANS L'APPLICATION :
   * Déclenche l'écriture SQL, recalcule le total de l'enveloppe budgétaire,
   * crédite les points de gamification et redirige vers l'écran récapitulatif `/confirmation`.
   *
   * CE QUI EST AFFICHÉ À L'ÉCRAN :
   * Valide l'opération et bascule instantanément vers l'écran de félicitations.
   */
  const confirm = () => {
    // Blocage strict : sauvegarde interdite sans période sélectionnée et budget alloué (sauf profil enfant couvert par hasBudget)
    if (!hasBudget) return;

    // Construction de l'objet normalisé d'achat à enregistrer dans la table `purchases`
    const values = {
      productId: product.id,
      price,
      quantity,
      unit: q.unit,
      store: q.store ?? '',
      date: q.date,
    };
    let id = editingId;
    if (editingId) {
      // Mise à jour de l'achat existant dans SQLite
      actions.updatePurchase(editingId, values);
    } else {
      // Création d'un nouvel achat dans SQLite et récupération de son nouvel identifiant
      id = actions.addPurchase(values);
    }
    // Redirection vers l'écran de confirmation avec transmission des paramètres de l'opération
    router.replace({
      pathname: '/confirmation',
      params: {
        kind: editingId ? 'update' : 'purchase',
        purchaseId: id,
        productId: product.id,
        categoryId: catId,
        amount: String(price),
      },
    } as never);
  };

  return (
    // Screen : conteneur assurant les marges physiques et le défilement fluide
    <Screen title={t('comparaison_prix_titre')} back>
      {/* Surtitre explicatif en lettres capitales */}
      <Eyebrow style={{ textAlign: isRTL ? 'right' : 'left' }}>
        {t('avant_de_confirmer')}
      </Eyebrow>

      {/* Carte du produit affichant le nom de l'article, son rayon et le prix unitaire calculé */}
      <ProductCard
        product={product}
        categoryName={categoryName(db, catId)}
        unit={q.unit}
        latestUnitPrice={newUnit}
      />

      {/* Bannière d'avertissement jaune si l'unité est différente des achats passés */}
      {mismatch ? (
        <AlertBanner
          tone="warning"
          title={t('unite_differente')}
          detail={t('unite_differente_detail')}
        />
      ) : null}

      {/* Ligne affichant le prix unitaire du précédent achat */}
      {prev ? (
        <InfoRow
          label={t('prix_unitaire_precedent')}
          value={
            prev.unit
              ? `${dt(unitOf(prev))} DT / ${prev.unit}`
              : `${dt(unitOf(prev))} DT`
          }
        />
      ) : null}

      {/* Ligne affichant le nouveau prix unitaire calculé aujourd'hui */}
      <InfoRow
        label={t('nouveau_prix_unitaire')}
        value={
          q.unit
            ? `${dt(newUnit)} DT / ${q.unit}`
            : `${dt(newUnit)} DT`
        }
        tone="good"
      />

      {/* Pastille visuelle : affiche la flèche rouge d'inflation ou verte de réduction */}
      <PriceIndicator change={change} unitLabel={q.unit} />

      {/* Ligne affichant la date du dernier passage en caisse */}
      {prev ? (
        <InfoRow
          label={t('achat_precedent_label')}
          value={fmtDate(prev.date)}
        />
      ) : null}

      {/* Ligne affichant l'enseigne du précédent achat (ex: Carrefour, Monoprix) */}
      {prev ? (
        <InfoRow
          label={t('magasin_precedent_label')}
          value={prev.store || '—'}
        />
      ) : null}

      {/* Graphique linéaire React Native (`PriceChart`) traçant la courbe des prix unitaires */}
      <PriceChart
        title={t('votre_historique_prix')}
        unit={`DT / ${q.unit}`}
        points={series}
      />

      {/* Ligne récapitulative du montant total payé en caisse */}
      <InfoRow label={t('total_achat_label')} value={money(price)} />

      {/* Bloc de simulation budgétaire : si un budget existe, affiche la ligne de consommation prévisionnelle (rouge corail si dépassement) ; sinon affiche une bannière d'avertissement jaune et un bouton de création */}
      {hasBudget && budget ? (
        <InfoRow
          label={`${categoryName(db, catId)} (${t('budget_apres_enregistrement')})`}
          value={`${short(spentAfter)} / ${short(alloc)} DT${alloc > 0 ? ` (${((spentAfter / alloc) * 100).toFixed(0)}%)` : ''}`}
          tone={spentAfter > alloc && alloc > 0 ? 'danger' : undefined}
        />
      ) : (
        <View style={{ gap: 8, marginVertical: 6 }}>
          {/* Bannière d'avertissement jaune ambré invitant à définir d'abord une période et un budget */}
          <AlertBanner
            tone="warning"
            title={t('selectionner_periode_et_budget_dabord')}
            detail={t('selectionner_periode_et_budget_detail')}
          />
          {/* Bouton secondaire vert menthe redirigeant vers la configuration du budget mensuel */}
          <Button
            label={t('definir_periode_budget')}
            variant="secondary"
            onPress={() => router.push('/budget-mois')}
          />
        </View>
      )}

      {/* Bouton vert forêt : confirmation finale et écriture dans SQLite */}
      <Button label={t('confirmer_achat_btn')} onPress={confirm} />

      {/* Bouton secondaire clair : permet de retourner corriger le prix ou la quantité */}
      <Button
        label={t('modifier_achat_btn')}
        variant="secondary"
        onPress={() => router.back()}
      />
    </Screen>
  );
}
