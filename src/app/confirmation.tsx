/**
 * FICHIER : src/app/confirmation.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-019
 * ÉCRAN : ECRAN-NOTIF-02 (Confirmation de Transaction Enregistrée)
 *
 * MISSION DU FICHIER :
 * Rassurer immédiatement l'utilisateur après chaque enregistrement réussi d'achat ou de dépense :
 * 1. Affiche le montant exact enregistré avec la devise en Dinars Tunisiens (3 décimales, ex: 4.350 DT).
 * 2. Calcule et présente en direct l'impact sur l'enveloppe budgétaire de la catégorie (ex: 'Alimentation : 124 DT / 400 DT').
 * 3. Propose des raccourcis d'actions rapides (retour au tableau de bord d'accueil, consulter la fiche de l'article, ou enchaîner sur un nouvel enregistrement).
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Il ferme la boucle d'interaction de manière gratifiante et claire. L'utilisateur a la certitude
 * que sa saisie est bien persistée dans la base SQLite locale et voit tout de suite l'état de son budget restant.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN POUR L'UTILISATEUR :
 * - Un grand médaillon circulaire vert menthe (`colors.mint` #D9EEDD) au centre avec une coche verte animée (✓).
 * - Le message de succès ('Achat enregistré', 'Dépense enregistrée' ou 'Modifications enregistrées').
 * - Le montant de la transaction en très grands chiffres vert forêt (`colors.forest` #112B28) de 34px.
 * - La ligne d'information de la catégorie concernée avec son icône.
 * - La ligne de consommation budgétaire (vert si sain, rouge si l'enveloppe est dépassée).
 * - Le bouton vert principal 'Retour à l'accueil'.
 * - Les boutons secondaires 'Voir le produit' (si achat d'article) et 'Ajouter un autre achat / dépense'.
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `@expo/vector-icons` (`Ionicons`) : icône coche verte (`checkmark`) de 46px au centre du médaillon de validation.
 * - `expo-router` (`useLocalSearchParams`, `useRouter`) : récupération du type/montant/catégorie/produit et redirections sans retour arrière (`replace`).
 * - `react` : moteur JSX du composant fonctionnel.
 * - `react-native` (`Text`, `View`) : conteneur centré, cercle du médaillon (84x84) et grands textes titre + montant (34px).
 * - `@/components/Screen`, `@/components/Cards` (`InfoRow`), `@/components/ui` (`Button`), `@/constants/theme` (`colors`).
 * - `@/state/store` (`useStore`), `@/state/selectors`, `@/utils/format`, `@/utils/i18n`.
 */

// Icône vectorielle `Ionicons` : affiche la grande coche verte `checkmark` (46px) à l'intérieur du médaillon circulaire de confirmation
import { Ionicons } from '@expo/vector-icons';
// Hooks Expo Router : `useLocalSearchParams` lit les paramètres transmis (`kind`, `amount`, `categoryId`, `productId`) et `useRouter` redirige vers l'accueil, la fiche produit ou un nouveau formulaire
import { useLocalSearchParams, useRouter } from 'expo-router';
// Bibliothèque React pour définir le composant d'écran et son rendu JSX
import React from 'react';
// Primitives React Native : `View` construit le bloc centré et le médaillon rond 84x84, `Text` affiche le titre de succès (22px) et le montant en grands chiffres (34px)
import { Text, View } from 'react-native';
// Composant `InfoRow` : affiche les cartes blanches clé/valeur de la catégorie concernée et de l'état actualisé de son enveloppe budgétaire
import { InfoRow } from '@/components/Cards';
// Conteneur d'écran Masrouf en mode immersif `plain` (masque le bouton menu/retour dans l'en-tête sur fond crème #FBFAF6)
import { Screen } from '@/components/Screen';
// Composant `Button` : affiche le bouton principal vert (`retour_a_accueil`) et les boutons secondaires menthe (`voir_le_produit_btn`, `ajouter_autre_*`)
import { Button } from '@/components/ui';
// Palette officielle Masrouf : fournit `colors.mint` (#D9EEDD) pour le fond du médaillon, `colors.green` (#2E7D43) pour la coche et `colors.forest` (#112B28) pour les textes
import { colors } from '@/constants/theme';
// Sélecteurs SQLite : traduit le nom de catégorie, récupère le budget en cours et calcule la somme déjà dépensée dans la catégorie
import {
  categoryName,
  currentBudget,
  spentByCategory,
} from '@/state/selectors';
// Magasin d'état global connecté à SQLite : fournit l'instantané `db` et l'utilisateur connecté `me`
import { useStore } from '@/state/store';
// Fonctions utilitaires de formatage monétaire : `money` formate le montant principal avec 3 décimales DT, `short` formate les montants de l'enveloppe budgétaire
import { money, short } from '@/utils/format';
// Système d'internationalisation : `t` traduit les libellés, `isRTL` indique le sens droite-à-gauche, `traduireCategorie` traduit le nom de la catégorie
import { useTranslation } from '@/utils/i18n';

/**
 * MISSION DU COMPOSANT :
 * Gérer l'écran récapitulatif de validation post-enregistrement.
 *
 * RÔLE DANS L'APPLICATION :
 * Calcule l'état actualisé de l'enveloppe budgétaire dans SQLite et offre des options de rebond à l'utilisateur.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * La vue complète avec le médaillon de succès, le grand montant en DT et les boutons de redirection.
 */
export default function ConfirmationScreen() {
  // Hook de navigation Expo Router
  const router = useRouter();
  // Récupération des paramètres passés lors de la redirection
  const {
    kind = 'purchase',
    amount = '0',
    categoryId = '',
    productId,
  } = useLocalSearchParams<{
    kind?: string;
    amount?: string;
    categoryId?: string;
    productId?: string;
  }>();
  // Extraction des données de la base et du profil utilisateur
  const { db, me } = useStore();
  // Fonctions de traduction et sens de lecture
  const { t, isRTL, traduireCategorie } = useTranslation();

  // Recherche du budget actif de l'utilisateur connecté
  const budget = me ? currentBudget(db, me.id) : null;
  // Calcul de la somme totale consommée pour cette catégorie dans la période active
  const spent =
    budget && me
      ? spentByCategory(db, me.id, budget.start, budget.end)[categoryId] ?? 0
      : 0;
  // Plafond alloué pour cette catégorie
  const alloc = budget?.allocations[categoryId] ?? 0;

  // Libellé adapté selon la nature de l'opération (dépense directe, mise à jour ou achat)
  const label =
    kind === 'expense'
      ? t('depense_enregistree_succes')
      : kind === 'update'
      ? t('modifications_enregistrees_succes')
      : t('achat_enregistre_succes');

  return (
    // Screen : conteneur plein écran sans en-tête parasite
    <Screen title={t('confirmation_titre')} plain>
      {/* Bloc centré mettant en valeur la réussite avec le grand médaillon et le montant */}
      <View style={{ alignItems: 'center', gap: 10, paddingVertical: 24 }}>
        {/* Médaillon circulaire vert menthe (#D9EEDD, 84x84, rayon 42) centrant l'icône coche verte */}
        <View
          style={{
            width: 84,
            height: 84,
            borderRadius: 42,
            backgroundColor: colors.mint,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {/* Icône coche verte (`checkmark`, 46px) symbolisant l'enregistrement réussi */}
          <Ionicons name="checkmark" size={46} color={colors.green} />
        </View>

        {/* Titre de l'opération réussie */}
        <Text
          style={{
            fontSize: 22,
            fontWeight: '600',
            color: colors.forest,
            textAlign: 'center',
          }}
        >
          {label}
        </Text>

        {/* Montant exact de la transaction en grands caractères vert forêt de 34px */}
        <Text
          style={{
            fontSize: 34,
            fontWeight: '600',
            color: colors.forest,
            textAlign: 'center',
          }}
        >
          {money(Number(amount))}
        </Text>
      </View>

      {/* Ligne récapitulative affichant le nom du rayon de dépenses */}
      <InfoRow
        label={t('categorie')}
        value={traduireCategorie(categoryName(db, categoryId))}
      />

      {/* Ligne de consommation budgétaire : affichée uniquement si un budget actif existe ; verte ('good') sous le plafond, rouge corail ('danger') en cas de dépassement */}
      {budget ? (
        <InfoRow
          label={`${traduireCategorie(categoryName(db, categoryId))} (${t('budget')})`}
          value={`${short(spent)} / ${short(alloc)} DT${alloc > 0 ? ` (${((spent / alloc) * 100).toFixed(0)}%)` : ''}`}
          tone={spent > alloc && alloc > 0 ? 'danger' : 'good'}
        />
      ) : null}

      {/* Bouton principal vert : remplace la pile de navigation pour revenir directement au tableau de bord */}
      <Button
        label={t('retour_a_accueil')}
        onPress={() => router.replace('/(tabs)')}
      />

      {/* Bouton secondaire menthe : affiché uniquement s'il s'agit d'un achat lié à un produit, redirige vers sa fiche détaillée `/produit/[id]` */}
      {productId ? (
        <Button
          label={t('voir_le_produit_btn')}
          variant="secondary"
          onPress={() =>
            router.replace({
              pathname: '/produit/[id]',
              params: { id: productId },
            } as never)
          }
        />
      ) : null}

      {/* Bouton secondaire menthe : redirige vers le formulaire d'ajout correspondant (`nouvelle-depense` ou `nouvel-achat`) selon `kind` */}
      <Button
        label={
          kind === 'expense'
            ? t('ajouter_autre_depense_btn')
            : t('ajouter_autre_achat_btn')
        }
        variant="secondary"
        onPress={() =>
          router.replace(
            (kind === 'expense'
              ? '/nouvelle-depense'
              : '/nouvel-achat') as never
          )
        }
      />
    </Screen>
  );
}
