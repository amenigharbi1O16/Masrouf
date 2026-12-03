/**
 * FICHIER : src/app/notifications.tsx
 * IDENTIFIANT INVENTAIRE : ECRAN-NOTIFICATIONS-CENTRE
 * MODULE : Centre de Notifications Budgétaires et Historique des Alertes Smartphone
 *
 * MISSION DU FICHIER :
 * Centraliser l'historique complet des alertes budgétaires et notifications d'activité,
 * permettre leur lecture chronologique et gérer leur statut lu / non lu dans le store local.
 *
 * RÔLE DU MODULE / DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Fournit une interface complète et soignée pour visualiser et gérer l'ensemble des notifications :
 * 1. Présentation des alertes de seuils (50%, 80%, 100% de dépassement, fin de période imminente ≤ 3j, ajustements, nouveaux achats/dépenses).
 * 2. Distinction visuelle immédiate entre notifications non lues (pastille rouge corail "Nouveau", carte ombrée bordée menthe) et lues.
 * 3. Affichage explicite pour chaque notification :
 *    - La période budgétaire concernée (dates exactes de début et fin via `periodLabel`).
 *    - Le résumé financier complet dans le corps de l'alerte.
 *    - L'action corrective ou préventive recommandée dans un encadré dédié.
 * 4. Bouton d'action pour marquer toutes les alertes comme lues d'un seul clic, ou tap direct sur une carte non lue.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * - Un en-tête avec titre 'Notifications' et flèche de retour arrière sécurisée.
 * - Une barre supérieure indiquant le nombre d'alertes non lues (ou 'Toutes les alertes sont lues') et le lien 'Tout marquer comme lu'.
 * - Soit un `EmptyState` avec cloche `notifications-outline` si la boîte est vide, soit une liste chronologique de cartes d'alertes.
 * - Chaque carte affiche une pastille ronde colorée avec icône Ionicons, le titre, la période, un badge rouge 'Nouveau' si non lue, le message, l'encadré d'action conseillée et la date/heure.
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `@expo/vector-icons` (`Ionicons`) : icônes thématiques dans les pastilles rondes de chaque carte d'alerte.
 * - `expo-router` (`useRouter`) : gestion du retour arrière vers l'écran précédent ou l'accueil.
 * - `react` (`useMemo`) : tri chronologique mémoïsé des notifications du store.
 * - `react-native` (`Pressable`, `StyleSheet`, `Text`, `View`) : cartes interactives, pastilles, encadrés d'action et mise en page RTL.
 * - `@/components/Screen`, `@/components/ui` (`Button`, `EmptyState`), `@/constants/theme` (`colors`).
 * - `@/state/store` (`useStore`), `@/state/types` (`InAppNotification`), `@/utils/format` (`money`), `@/utils/i18n` (`useTranslation`).
 */

// Icônes vectorielles `Ionicons` : affiche l'icône thématique colorée dans le rond de 34x34 de chaque carte d'alerte (cloche, attention, alerte rouge, panier, reçu, graphique, horloge, feuille)
import { Ionicons } from '@expo/vector-icons';
// Hook `useRouter` d'Expo Router : gère le retour sécurisé vers l'écran précédent (ou `/(tabs)` si l'historique est vide)
import { useRouter } from 'expo-router';
// React et `useMemo` : mémorise le tri décroissant des notifications par date de création `createdAt` pour éviter des tris répétés à chaque rendu
import React, { useMemo } from 'react';
// Primitives React Native : `Pressable` rend chaque carte cliquable (marquage comme lu) et le bouton "Tout marquer comme lu" ; `View`/`Text`/`StyleSheet` dessinent la carte, la pastille "Nouveau" et l'encadré d'action
import { Pressable, StyleSheet, Text, View } from 'react-native';
// Conteneur d'écran `Screen` : affiche la barre supérieure avec titre 'Notifications' + flèche retour sur fond crème #FBFAF6 défilable
import { Screen } from '@/components/Screen';
// Composants UI : `EmptyState` affiche la carte blanche avec médaillon cloche quand aucune notification n'existe ; `Button` est importé depuis les atomes d'interface
import { Button, EmptyState } from '@/components/ui';
// Palette officielle Masrouf : fournit `colors.forest` (titres), `colors.coral` (alertes 100% et pastille 'Nouveau'), `colors.mint` (bordure non lue), `colors.muted` et `colors.border`
import { colors } from '@/constants/theme';
// Store global connecté à SQLite : fournit la liste `notifications`, le compteur `unreadNotificationsCount`, le profil `me` et les actions `markNotificationRead` / `markAllNotificationsRead`
import { useStore } from '@/state/store';
// Utilitaire de formatage monétaire tunisien importé depuis `@/utils/format`
import { money } from '@/utils/format';
// Système d'internationalisation : fournit `t` pour les libellés, `isRTL` pour l'alignement arabe droite-à-gauche et `langue` pour le formatage régional de la date
import { useTranslation } from '@/utils/i18n';
// Type TypeScript `InAppNotification` : décrit les champs d'une alerte (type, titre, corps, période, action recommandée, statut lu/non lu, horodatage)
import type { InAppNotification } from '@/state/types';

/**
 * MISSION DU COMPOSANT : NotificationsScreen
 * RÔLE : Affiche le centre de notifications avec distinction lu / non lu et détails financiers complets.
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   - En-tête avec flèche retour et titre "Notifications".
 *   - Bannière explicative sur le fonctionnement local des notifications sans serveur backend.
 *   - Bouton "Tout marquer comme lu".
 *   - Liste des alertes ordonnées chronologiquement (de la plus récente à la plus ancienne).
 */
export default function NotificationsScreen() {
  // Outil de navigation
  const router = useRouter();
  // Accès aux notifications et aux actions de mutation du store
  const { notifications, unreadNotificationsCount, actions, me } = useStore();
  // Outils de traduction et détection du sens d'écriture
  const { t, isRTL, langue } = useTranslation();

  // Liste triée des notifications : les plus récentes en premier
  const list = useMemo(() => {
    return [...notifications].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [notifications]);

  /**
   * Retourne l'icône `Ionicons`, la couleur de premier plan et le fond pastel de la pastille
   * adaptés à chaque catégorie d'alerte (`user_registered`, seuils 50/80/100%, achats, dépenses, période).
   */
  const getVisual = (type: InAppNotification['type']) => {
    switch (type) {
      case 'user_registered':
        return { icon: 'person-add' as const, color: colors.forest, bg: '#E8F5E9' };
      case 'system':
        return { icon: 'leaf' as const, color: colors.forest, bg: '#EBF4F0' };
      case 'alert_100':
      case 'category_alert_100':
        return { icon: 'alert-circle' as const, color: colors.coral, bg: '#FDF0ED' };
      case 'alert_80':
      case 'category_alert_80':
        return { icon: 'warning' as const, color: '#D97706', bg: '#FEF3C7' };
      case 'alert_50':
        return { icon: 'trending-up' as const, color: '#2563EB', bg: '#EFF6FF' };
      case 'new_purchase':
        return { icon: 'cart' as const, color: colors.forest, bg: '#E8F5E9' };
      case 'new_expense':
        return { icon: 'receipt' as const, color: '#2563EB', bg: '#EFF6FF' };
      case 'budget_allocation':
        return { icon: 'pie-chart' as const, color: '#7C3AED', bg: '#FAF5FF' };
      case 'period_end':
        return { icon: 'time' as const, color: colors.forest, bg: '#E8F5E9' };
      case 'budget_change':
      default:
        return { icon: 'calculator' as const, color: colors.forest, bg: '#EBF4F0' };
    }
  };

  return (
    <Screen
      // Titre affiché dans l'en-tête
      title={t('notifications')}
      // Bouton flèche retour vers la page précédente
      back
      // Action de retour explicite vers la page précédente ou l'accueil
      onBack={() => {
        // Si possible, retour à l'écran précédent
        if (router.canGoBack()) {
          // Navigation arrière standard
          router.back();
        } else {
          // Sinon retour au tableau de bord principal
          router.replace('/(tabs)');
        }
      }}
    >
      {/* 1. Barre d'action supérieure : affiche le compteur d'alertes non lues à gauche (droite en RTL) et le bouton 'Tout marquer comme lu' s'il reste des non lues */}
      {list.length > 0 && (
        <View
          style={[
            styles.actionBar,
            { flexDirection: isRTL ? 'row-reverse' : 'row' },
          ]}
        >
          {/* Nombre de notifications non lues ou confirmation que toutes les alertes sont lues */}
          <Text style={styles.countText}>
            {unreadNotificationsCount > 0
              ? t('non_lues_count', { count: unreadNotificationsCount })
              : t('toutes_alertes_lues')}
          </Text>

          {/* Lien cliquable pour marquer toutes les notifications comme lues d'un seul appui */}
          {unreadNotificationsCount > 0 && (
            <Pressable
              onPress={() => actions.markAllNotificationsRead()}
              hitSlop={8}
              accessibilityRole="button"
            >
              <Text style={styles.markAllText}>{t('tout_marquer_lu')}</Text>
            </Pressable>
          )}
        </View>
      )}

      {/* 2. Corps principal : carte d'état vide (cloche verte) si aucune alerte, sinon liste des cartes d'alertes triées */}
      {list.length === 0 ? (
        // État vide pédagogique affiché lorsqu'aucune alerte n'a encore été générée
        <EmptyState
          icon="notifications-outline"
          title={t('aucune_notification')}
          detail={t('aucune_notification_detail')}
        />
      ) : (
        // Rendu d'une carte interactive par notification : fond crème ombré + bordure menthe si non lue, fond blanc standard si lue
        list.map((item) => {
          const vis = getVisual(item.type);
          return (
            <Pressable
              key={item.id}
              // Toucher une notification non lue la marque instantanément comme lue dans SQLite
              onPress={() => {
                if (!item.isRead) actions.markNotificationRead(item.id);
              }}
              style={[
                styles.card,
                !item.isRead && styles.unreadCard,
              ]}
              accessibilityRole="button"
            >
              {/* En-tête de la carte : pastille ronde d'icône (34x34), titre + période et badge rouge corail 'Nouveau' */}
              <View
                style={[
                  styles.cardHeader,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                {/* Pastille circulaire colorée contenant l'icône correspondant au type d'alerte */}
                <View style={[styles.iconBox, { backgroundColor: vis.bg }]}>
                  <Ionicons name={vis.icon} size={18} color={vis.color} />
                </View>

                {/* Colonne titre en gras + période budgétaire concernée (si renseignée) */}
                <View style={{ flex: 1 }}>
                  <Text style={[styles.titleText, { textAlign: isRTL ? 'right' : 'left' }]}>
                    {item.title}
                  </Text>
                  {!!item.periodLabel && (
                    <Text style={[styles.periodText, { textAlign: isRTL ? 'right' : 'left' }]}>
                      {t('periode_concernee')} : {item.periodLabel}
                    </Text>
                  )}
                </View>

                {/* Pastille rouge corail 'Nouveau' affichée uniquement tant que l'alerte n'est pas lue */}
                {!item.isRead && (
                  <View style={styles.newBadge}>
                    <Text style={styles.newBadgeText}>{t('nouveau')}</Text>
                  </View>
                )}
              </View>

              {/* Corps explicatif détaillant le seuil atteint ou l'opération enregistrée */}
              <Text style={[styles.bodyText, { textAlign: isRTL ? 'right' : 'left' }]}>
                {item.body}
              </Text>

              {/* Encadré beige (#F5F3ED) affichant le conseil ou l'action corrective recommandée si présente */}
              {item.actionRecommended ? (
                <View style={styles.actionBox}>
                  <Text style={[styles.actionLabel, { textAlign: isRTL ? 'right' : 'left' }]}>
                    {t('action_recommandee')} :
                  </Text>
                  <Text style={[styles.actionDesc, { textAlign: isRTL ? 'right' : 'left' }]}>
                    {item.actionRecommended}
                  </Text>
                </View>
              ) : null}

              {/* Horodatage discret formaté selon la locale (`ar-TN`, `en-US`, `fr-TN`) et aligné à l'opposé du sens de lecture */}
              <Text style={[styles.dateText, { textAlign: isRTL ? 'left' : 'right' }]}>
                {new Date(item.createdAt).toLocaleDateString(
                  langue === 'ar' ? 'ar-TN' : langue === 'en' ? 'en-US' : 'fr-TN',
                  {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  }
                )}
              </Text>
            </Pressable>
          );
        })
      )}

      {/* Marge de sécurité inférieure */}
      <View style={{ height: 20 }} />
    </Screen>
  );
}

// Feuilles de styles du centre de notifications
const styles = StyleSheet.create({
  // Rangée d'actions
  actionBar: {
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 4,
  },
  // Compteur d'alertes non lues
  countText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.muted,
  },
  // Lien tout marquer comme lu
  markAllText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.forest,
  },
  // Carte de notification standard
  card: {
    backgroundColor: colors.white,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  // Style accentué pour les cartes non encore consultées
  unreadCard: {
    borderColor: colors.mint,
    backgroundColor: '#FAFAF7',
    shadowColor: colors.forest,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  // En-tête de la carte
  cardHeader: {
    alignItems: 'center',
    gap: 10,
  },
  // Conteneur de l'icône de type
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Titre principal
  titleText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.forest,
  },
  // Libellé de la période
  periodText: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 2,
  },
  // Pastille "Nouveau"
  newBadge: {
    backgroundColor: colors.coral,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  // Texte de la pastille
  newBadgeText: {
    color: colors.white,
    fontSize: 11,
    fontWeight: '700',
  },
  // Corps explicatif
  bodyText: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.forest,
  },
  // Encadré d'action conseillée
  actionBox: {
    backgroundColor: '#F5F3ED',
    padding: 10,
    borderRadius: 8,
    marginTop: 2,
  },
  // Libellé action recommandée
  actionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.forest,
    marginBottom: 2,
  },
  // Description de l'action
  actionDesc: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.forest,
  },
  // Horodatage discret
  dateText: {
    fontSize: 11,
    color: colors.muted,
    marginTop: 4,
  },
});