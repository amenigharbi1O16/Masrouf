/**
 * FICHIER : src/utils/notifications.ts
 * IDENTIFIANT INVENTAIRE : FICHIER-UTIL-NOTIF
 * MODULE : Service de Notifications Locales Natives Expo et Gestionnaire d'Alertes Budgétaires
 *
 * MISSION DU FICHIER :
 *   Centraliser la configuration, la demande d'autorisation, le déclenchement natif
 *   et l'analyse métier des alertes financières de Masrouf sur le smartphone de l'utilisateur.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 *   Gère l'intégralité du cycle de vie des notifications réelles envoyées sur le téléphone :
 *   1. Configuration du gestionnaire d'affichage Expo Notifications (`setNotificationHandler`).
 *   2. Création du canal de notification Android haute importance avec son, LED et vibration.
 *   3. Demande explicite de permission système (`requestPermissionsAsync`).
 *   4. Déclenchement de vraies notifications locales sur l'appareil (bannière, son, vibration, pastille badge).
 *   5. Prévention anti-doublon et anti-rebond pour éviter de spammer l'utilisateur sur une même période.
 *   6. Évaluation des seuils budgétaires (50 %, 80 %, 100 % global et par catégorie, fin de période ≤ 3 jours).
 *   7. Explication de l'absence de push distant : Masrouf étant une application locale décentralisée sans serveur backend,
 *      les notifications locales natives sont la solution officielle, sécurisée et respectueuse de la vie privée.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN / IMPACT INTERFACE :
 *   - Déclenche la boîte de dialogue système "Autoriser Masrouf à envoyer des notifications".
 *   - Affiche des bannières natives flottantes en haut de l'écran du téléphone avec son et vibration.
 *   - Met à jour la pastille numérique (+1, etc.) sur l'icône de l'application Masrouf.
 *   - Enregistre simultanément des alertes détaillées (montants, conseils) dans le centre de notifications in-app (`notifs.tsx`).
 *   - Sur Web : journalise un message `[NOTIFICATION-WEB]` dans la console sans provoquer d'erreur.
 *
 * LIBRAIRIES ET MODULES UTILISÉS :
 *   - `expo-notifications` : bannières système, permissions iOS/Android, canal Android, badge d'icône.
 *   - `expo-constants` : détection d'Expo Go pour éviter l'erreur de création de canal en client StoreClient.
 *   - `react-native` (`Platform`) : adaptation stricte Android / iOS / Web.
 *   - `@/state/types` : typage des budgets, dépenses, achats, catégories et notifications internes.
 *   - `./format` (`fmtRange`, `money`, `todayISO`) : formatage des dates et montants DT dans les messages affichés.
 */

// `expo-notifications` : déclenche sur mobile les bannières popup natives, le son/vibration, la boîte de permission OS, le canal Android haute importance et le compteur badge sur l'icône de l'application
import * as Notifications from 'expo-notifications';
// `expo-constants` (`ExecutionEnvironment`) : détecte si l'app tourne dans Expo Go (StoreClient) afin d'ignorer la création du canal Android qui y est instable
import Constants, { ExecutionEnvironment } from 'expo-constants';
// `Platform` (`react-native`) : distingue Android, iOS et Web (sur Web les API natives sont désactivées et simulées en console ; sur Android un `channelId` est requis)
import { Platform } from 'react-native';
// Types métier TypeScript structurant les budgets, catégories, achats, dépenses et notifications internes affichées dans la cloche d'alertes
import type { Budget, Category, DB, Expense, InAppNotification, Product, Purchase } from '@/state/types';
// Utilitaires de formatage : `fmtRange` formate la plage de dates lisible dans la notification, `money` formate les montants en DT, `todayISO` fournit la date du jour pour calculer la fin de période
import { fmtRange, money, todayISO } from './format';

// ------------------------------------------------------------
// CONFIGURATION DU COMPORTEMENT VISUEL DES NOTIFICATIONS
// ------------------------------------------------------------
// Définit comment le système d'exploitation présente la notification lorsque l'app est active au premier plan.
// Garde stricte : exécuté uniquement sur mobile (Android / iOS), jamais sur Web.
if (Platform.OS !== 'web') {
  try {
    // Configuration globale d'affichage des notifications réelles sur smartphone
    Notifications.setNotificationHandler({
      // Fonction asynchrone déterminant les options d'affichage natives
      handleNotification: async () => ({
        // Émet le signal sonore par défaut de l'appareil
        shouldPlaySound: true,
        // Met à jour la pastille numérique (badge) sur l'icône de l'application
        shouldSetBadge: true,
        // Affiche la bannière popup en haut de l'écran (nouvelle API Expo Notifications)
        shouldShowBanner: true,
        // Intègre l'alerte dans la liste du tiroir des notifications système (nouvelle API Expo Notifications)
        shouldShowList: true,
        // Priorité maximale pour garantir l'affichage immédiat
        priority: Notifications.AndroidNotificationPriority.MAX,
      } as any),
    });
  } catch (e) {
    // Journalisation discrète si non supporté sur l'environnement
    console.warn('[Notifications] setNotificationHandler notice:', e);
  }
}

// Variable booléenne au niveau module garantissant que la création du canal Android n'est exécutée qu'une seule fois
let channelInitAttempted = false;

/**
 * MISSION DE LA FONCTION : initNotificationChannels
 *   Crée et configure le canal de notification Android pour garantir une sonnerie et une priorité maximale.
 * RÔLE DANS L'APPLICATION :
 *   Sur Android 8.0+, chaque notification doit obligatoirement être rattachée à un canal système.
 *   Exécutée une seule et unique fois, protégée par try/catch pour Expo Go sur Android.
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Définit le nom du canal ("Alertes Masrouf") visible dans les paramètres système du téléphone.
 */
export async function initNotificationChannels(): Promise<void> {
  // Exclusion stricte : exécuté uniquement sur Android, et une seule fois au total
  if (Platform.OS !== 'android' || channelInitAttempted) return;
  // Marque immédiatement le canal comme tenté pour éviter les appels concurrents ou répétés
  channelInitAttempted = true;

  // Détection Expo Go : passer la configuration du canal sous Expo Go pour éviter les avertissements et instabilités
  const isExpoGo =
    Constants.appOwnership === 'expo' ||
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
  if (isExpoGo) return;

  try {
    // Enregistrement du canal Android haute importance avec son et badge
    await Notifications.setNotificationChannelAsync('masrouf_budget', {
      // Nom lisible affiché dans les paramètres du téléphone
      name: 'Alertes Masrouf',
      // Description détaillée du canal
      description: 'Notifications pour seuils de budget (80%, 100%), fin de période, inscriptions et alertes système.',
      // Niveau d'importance maximal pour afficher la bannière et émettre un son
      importance: Notifications.AndroidImportance.MAX,
      // Schéma de vibration : silence initial puis 3 impulsions de 250ms
      vibrationPattern: [0, 250, 250, 250],
      // Couleur de la LED de notification (vert forêt de Masrouf)
      lightColor: '#1B4332',
      // Active le voyant lumineux
      enableLights: true,
      // Active la vibration
      enableVibrate: true,
      // Active le son par défaut
      sound: 'default',
      // Affiche la pastille badge (+1)
      showBadge: true,
      // Visibilité sur l'écran verrouillé
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      // Ne contourne pas Ne Pas Déranger
      bypassDnd: false,
    });
  } catch (err) {
    // Protégé par try/catch sans polluer la console ni bloquer l'application
  }
}

/**
 * MISSION DE LA FONCTION : requestNotificationPermissions
 *   Demande à l'utilisateur l'autorisation d'envoyer des notifications sur son téléphone.
 * RÔLE DANS L'APPLICATION :
 *   Exécutée au démarrage ou lors du premier budget pour s'assurer que le smartphone autorise les alertes.
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Déclenche la boîte de dialogue système native d'Android ou iOS demandant "Autoriser Masrouf à envoyer des notifications".
 */
export async function requestNotificationPermissions(): Promise<boolean> {
  // Exclusion du Web où les notifications natives mobiles ne s'appliquent pas
  if (Platform.OS === 'web') return false;

  try {
    // Vérification de l'état actuel des permissions
    const settings = await Notifications.getPermissionsAsync();
    // Si la permission est déjà accordée
    if (settings.granted || settings.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) {
      // Initialisation du canal Android
      await initNotificationChannels();
      // Retourne vrai : permissions accordées
      return true;
    }

    // Demande de permission active auprès de l'utilisateur
    const request = await Notifications.requestPermissionsAsync({
      // Demande d'alerte visuelle, sonore et de badge
      ios: {
        allowAlert: true,
        allowBadge: true,
        allowSound: true,
      },
    });

    // Initialisation du canal Android si accepté
    if (request.granted) {
      await initNotificationChannels();
    }

    // Retourne le statut final accordé ou refusé
    return request.granted;
  } catch (err) {
    // Repli de sécurité en cas d'impossibilité d'accès aux APIs natives
    console.warn('Permissions request warning:', err);
    return false;
  }
}

/**
 * MISSION DE LA FONCTION : sendPhoneNotification
 *   Envoie une véritable notification locale sur le smartphone de l'utilisateur avec son, vibration et badge.
 * RÔLE DANS L'APPLICATION :
 *   Fait vibrer et sonner le téléphone avec le titre et le message financier explicatif, et incrémente le badge (+1).
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Une bannière système native flottante en haut de l'écran du smartphone et une pastille +1 sur l'icône de l'app.
 */
export async function sendPhoneNotification(params: {
  title: string;
  body: string;
  data?: Record<string, unknown>;
  badge?: number;
}): Promise<string | null> {
  // En environnement Web, simulation en console uniquement
  if (Platform.OS === 'web') {
    console.log('[NOTIFICATION-WEB]', params.title, params.body);
    return null;
  }

  try {
    // Calcul et incrément de la pastille badge (+1)
    let nextBadge = params.badge;
    if (typeof nextBadge !== 'number') {
      try {
        const currentBadge = await Notifications.getBadgeCountAsync();
        nextBadge = (currentBadge || 0) + 1;
      } catch {
        nextBadge = 1;
      }
    }

    // Mise à jour de la pastille badge système sur l'icône de l'application
    try {
      await Notifications.setBadgeCountAsync(nextBadge);
    } catch (e) {
      console.warn('Set badge error:', e);
    }

    // Assurer l'existence et la configuration haute importance du canal Android
    if (Platform.OS === 'android') {
      await initNotificationChannels();
    }

    // Déclenchement immédiat de la notification locale sur le smartphone avec son et bannière
    const id = await Notifications.scheduleNotificationAsync({
      // Contenu visuel et sonore affiché dans la bannière système du téléphone
      content: {
        // Titre en gras en haut de la notification
        title: params.title,
        // Texte explicatif détaillant montants et recommandations
        body: params.body,
        // Métadonnées attachées pour le routage ou l'inspection au clic
        data: params.data ?? {},
        // Son système par défaut lors de l'apparition
        sound: 'default',
        // Valeur numérique affichée sur le badge de l'icône
        badge: nextBadge,
        // Motif de vibration tactile
        vibrate: [0, 250, 250, 250],
        // Priorité maximale pour affichage immédiat en tête de liste
        priority: 'max',
        // Couleur d'accentuation vert forêt de l'icône sur Android
        color: '#1B4332',
      } as any,
      // Sur Android : rattache au canal haute importance créé ; sur iOS : déclenchement immédiat (null)
      trigger: Platform.OS === 'android' ? ({ channelId: 'masrouf_budget' } as any) : null,
    });
    // Renvoie l'identifiant unique généré par Expo Notifications
    return id;
  } catch (err) {
    // Log discret si le système refuse ou échoue à planifier la notification
    console.warn('Notification schedule error:', err);
    return null;
  }
}

/**
 * MISSION DE LA FONCTION : syncPhoneBadgeCount
 *   Synchronise la pastille numérique de l'icône de l'application avec le nombre réel d'alertes non lues.
 *
 * RÔLE DANS L'APPLICATION :
 *   Appelée lorsque l'utilisateur marque ses alertes comme lues dans le centre de notifications
 *   afin d'effacer ou décrémenter le badge sur l'écran d'accueil du téléphone.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Met à jour (ou fait disparaître si 0) le chiffre rouge sur l'icône Masrouf du lanceur Android/iOS.
 */
export async function syncPhoneBadgeCount(count: number): Promise<void> {
  // Pas de badge natif d'icône sur navigateur Web
  if (Platform.OS === 'web') return;
  try {
    // Borne à 0 minimum pour éviter toute valeur négative invalide
    await Notifications.setBadgeCountAsync(Math.max(0, count));
  } catch (err) {
    // Échec silencieux si le lanceur du téléphone ne supporte pas les badges
  }
}

/**
 * Interface des paramètres d'évaluation budgétaire pour génération d'alertes automatiques.
 */
export interface BudgetAlertCheckParams {
  // Identifiant du compte utilisateur propriétaire du budget
  userId: string;
  // Période budgétaire active à contrôler (total, dates début/fin, allocations par catégorie)
  budget: Budget;
  // Montant total déjà dépensé sur cette période en Dinars Tunisiens
  spent: number;
  // Historique des notifications déjà générées (utilisé pour éviter les doublons)
  existingNotifications: InAppNotification[];
  // Callback créant l'alerte persistante dans le centre de notifications in-app
  onTriggerNotification: (n: Omit<InAppNotification, 'id' | 'createdAt'>) => void;
  // Liste optionnelle des achats de produits pour calculer la consommation par catégorie
  purchases?: Purchase[];
  // Liste optionnelle des dépenses directes pour calculer la consommation par catégorie
  expenses?: Expense[];
  // Référentiel des catégories afin d'afficher leur nom lisible dans les alertes
  categories?: Category[];
  // Référentiel des produits permettant de retrouver la catégorie de chaque achat
  products?: Product[];
}

/**
 * MISSION DE LA FONCTION : evaluateBudgetAlerts
 *   Analyse mathématiquement l'état d'un budget par rapport aux dépenses réelles
 *   et déclenche les notifications sur le smartphone pour les événements clés :
 *   1. Seuil de 50 % (évolution), 80 % (prévention) et 100 % (dépassement) au niveau global.
 *   2. Fin de période imminente (dans les 3 derniers jours).
 *   3. Alertes par catégorie allouée : 80 % et 100 % / dépassement de l'enveloppe de catégorie.
 *
 * RÔLE DANS L'APPLICATION :
 *   Surveille en permanence le budget sélectionné lors de chaque ajout ou modification de transaction.
 *   Empêche les doublons en vérifiant la liste des notifications déjà émises pour ce cycle.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Déclenche des bannières système sur le téléphone et ajoute des cartes d'alerte détaillées
 *   dans l'écran Notifications (cloche en haut à droite).
 */
export function evaluateBudgetAlerts({
  userId,
  budget,
  spent,
  existingNotifications,
  onTriggerNotification,
  purchases,
  expenses,
  categories,
  products,
}: BudgetAlertCheckParams): void {
  // Sécurité : si le budget total est nul ou négatif, aucune alerte n'est pertinente
  if (!budget || budget.total <= 0) return;

  // Libellé clair de la période concernée (ex: "01 nov. – 30 nov. 2026")
  const periodLabel = fmtRange(budget.start, budget.end);
  // Date du jour au format ISO
  const today = todayISO();
  // Ratio de consommation budgétaire (dépensé / total)
  const ratio = spent / budget.total;

  // ------------------------------------------------------------
  // CAS 1 : ALERTE 100% DÉPASSÉ (Priorité Haute)
  // ------------------------------------------------------------
  if (ratio >= 1.0) {
    // Vérification anti-doublon : cette alerte 100% a-t-elle déjà été envoyée pour cette période ?
    const alreadySent100 = existingNotifications.some(
      (n) => n.userId === userId && n.periodId === budget.id && n.type === 'alert_100'
    );

    // Si l'alerte n'a pas encore été transmise
    if (!alreadySent100) {
      // Calcul du dépassement exact
      const overAmount = spent - budget.total;
      // Titre explicatif
      const title = 'Dépassement de budget : 100% franchi ⚠️';
      // Corps détaillé indiquant la période, les montants et l'action recommandée
      const body = `Période ${periodLabel} : Vous avez dépassé votre budget de ${money(budget.total)} (Dépensé : ${money(spent)}, soit +${money(overAmount)} de dépassement). Action conseillée : Ajustez vos allocations ou limitez les dépenses imprévues pour cette période.`;
      // Action recommandée
      const actionRecommended = 'Réduisez vos sorties non indispensables ou rééquilibrez vos enveloppes budgétaires.';

      // Envoi de la notification réelle sur le smartphone
      sendPhoneNotification({
        title,
        body,
        data: { type: 'alert_100', budgetId: budget.id, spent, total: budget.total },
      });

      // Enregistrement dans le centre de notifications de l'application
      onTriggerNotification({
        userId,
        type: 'alert_100',
        title,
        body,
        periodLabel,
        periodId: budget.id,
        amountSpent: spent,
        budgetTotal: budget.total,
        actionRecommended,
        isRead: false,
      });
    }
  } else if (ratio >= 0.8) {
    // ------------------------------------------------------------
    // CAS 2 : ALERTE 80% DU BUDGET ATTEINT (Prévention)
    // ------------------------------------------------------------
    // Vérifie qu'une alerte 80% n'a pas déjà été émise sur ce budget
    const alreadySent80 = existingNotifications.some(
      (n) => n.userId === userId && n.periodId === budget.id && n.type === 'alert_80'
    );

    if (!alreadySent80) {
      // Solde restant avant d'atteindre 100%
      const remain = budget.total - spent;
      // Titre préventif avec icône cloche
      const title = 'Seuil d’alerte : 80% du budget atteint 🔔';
      // Corps précisant le pourcentage exact et le reste disponible
      const body = `Période ${periodLabel} : Vous avez consommé ${(ratio * 100).toFixed(1)}% de votre budget (${money(spent)} sur ${money(budget.total)}). Il vous reste ${money(remain)}. Action conseillée : Modérez vos dépenses quotidiennes pour terminer la période sereinement.`;
      // Conseil pratique affiché dans la carte de notification interne
      const actionRecommended = 'Surveillez vos achats au supermarché et privilégiez les produits essentiels.';

      // Envoi de la bannière système mobile
      sendPhoneNotification({
        title,
        body,
        data: { type: 'alert_80', budgetId: budget.id, spent, total: budget.total },
      });

      // Sauvegarde de l'alerte dans le centre de notifications in-app
      onTriggerNotification({
        userId,
        type: 'alert_80',
        title,
        body,
        periodLabel,
        periodId: budget.id,
        amountSpent: spent,
        budgetTotal: budget.total,
        actionRecommended,
        isRead: false,
      });
    }
  } else if (ratio >= 0.5) {
    // ------------------------------------------------------------
    // CAS 2b : ÉVOLUTION DE LA CONSOMMATION : 50% DU BUDGET ATTEINT
    // ------------------------------------------------------------
    // Vérification anti-doublon pour le palier informatif des 50%
    const alreadySent50 = existingNotifications.some(
      (n) => n.userId === userId && n.periodId === budget.id && n.type === 'alert_50'
    );

    if (!alreadySent50) {
      // Reste à dépenser pour la seconde moitié du cycle
      const remain = budget.total - spent;
      // Titre informatif avec icône graphique
      const title = 'Évolution du budget : 50% consommé 📊';
      // Corps rassurant avec le pourcentage arrondi et le reste
      const body = `Période ${periodLabel} : Vous avez atteint la moitié de votre budget (${(ratio * 100).toFixed(0)}% consommé, soit ${money(spent)} sur ${money(budget.total)}). Il vous reste ${money(remain)} pour la suite.`;
      // Conseil positif de suivi
      const actionRecommended = 'Votre rythme de consommation est bien maîtrisé. Continuez à suivre vos dépenses.';

      // Envoi sur le smartphone
      sendPhoneNotification({
        title,
        body,
        data: { type: 'alert_50', budgetId: budget.id, spent, total: budget.total },
      });

      // Enregistrement dans le journal in-app
      onTriggerNotification({
        userId,
        type: 'alert_50',
        title,
        body,
        periodLabel,
        periodId: budget.id,
        amountSpent: spent,
        budgetTotal: budget.total,
        actionRecommended,
        isRead: false,
      });
    }
  }

  // ------------------------------------------------------------
  // CAS 3 : FIN DE PÉRIODE BUDGÉTAIRE IMMINENTE (≤ 3 jours restants)
  // ------------------------------------------------------------
  // Conversion de la date du jour et de la date de fin en objets Date
  const dToday = new Date(today);
  const dEnd = new Date(budget.end);
  // Calcul du nombre de jours calendaires restants avant expiration
  const diffDays = Math.ceil((dEnd.getTime() - dToday.getTime()) / (1000 * 3600 * 24));

  // Déclenchement uniquement dans les 3 derniers jours si la période a déjà commencé
  if (diffDays >= 0 && diffDays <= 3 && today >= budget.start) {
    // Vérification anti-doublon pour l'alerte de fin de période
    const alreadySentEnd = existingNotifications.some(
      (n) => n.userId === userId && n.periodId === budget.id && n.type === 'period_end'
    );

    if (!alreadySentEnd) {
      // Montant encore disponible (borné à 0 si déjà dépassé)
      const remain = Math.max(0, budget.total - spent);
      // Titre avec sablier
      const title = 'Fin de période budgétaire imminente ⏳';
      // Corps adaptant "aujourd'hui", "1 jour" ou "X jours"
      const body = `Votre période ${periodLabel} se termine dans ${diffDays === 0 ? "aujourd'hui" : diffDays === 1 ? '1 jour' : `${diffDays} jours`}. Montant restant disponible : ${money(remain)}. Action conseillée : Préparez dès maintenant votre prochaine période de budget.`;
      // Recommandation affichée sous l'alerte
      const actionRecommended = 'Planifiez vos prochaines enveloppes budgétaires dans le calendrier.';

      // Envoi natif mobile
      sendPhoneNotification({
        title,
        body,
        data: { type: 'period_end', budgetId: budget.id, diffDays },
      });

      // Ajout dans l'historique des notifications de l'application
      onTriggerNotification({
        userId,
        type: 'period_end',
        title,
        body,
        periodLabel,
        periodId: budget.id,
        amountSpent: spent,
        budgetTotal: budget.total,
        actionRecommended,
        isRead: false,
      });
    }
  }

  // ------------------------------------------------------------
  // CAS 4 : ALERTES SUR LES ENVELOPPES ALLOUÉES AUX CATÉGORIES
  // ------------------------------------------------------------
  if (budget.allocations && purchases && expenses) {
    // Parcours de chaque enveloppe configurée sur la période
    for (const [catId, allocAmount] of Object.entries(budget.allocations)) {
      const allocated = Number(allocAmount) || 0;
      // Ignore les catégories sans enveloppe positive définie
      if (allocated <= 0) continue;

      // Recherche du nom lisible de la catégorie
      const catObj = categories?.find((c) => c.id === catId);
      const catName = catObj?.name || catId;

      // Calcul des dépenses pour cette catégorie dans cette période (achats catalogue)
      const pCat = purchases
        .filter((p) => {
          if (p.userId !== userId || p.date < budget.start || p.date > budget.end) return false;
          const prod = products?.find((pr) => pr.id === p.productId);
          return prod?.categoryId === catId;
        })
        .reduce((sum, p) => sum + p.price, 0);

      // Somme des dépenses directes rattachées à la même catégorie sur la période
      const eCat = expenses
        .filter((e) => e.userId === userId && e.date >= budget.start && e.date <= budget.end && e.categoryId === catId)
        .reduce((sum, e) => sum + e.amount, 0);

      // Total consommé dans cette catégorie et ratio par rapport à son enveloppe
      const totalCatSpent = pCat + eCat;
      const catRatio = totalCatSpent / allocated;

      // 4A : Dépassement de l'enveloppe allouée à la catégorie (100% franchi)
      if (catRatio >= 1.0) {
        const alreadySentCat100 = existingNotifications.some(
          (n) =>
            n.userId === userId &&
            n.periodId === budget.id &&
            n.type === 'category_alert_100' &&
            (n.categoryId === catId || n.body.includes(`"${catName}"`))
        );

        if (!alreadySentCat100) {
          // Montant excédentaire dans la catégorie
          const over = totalCatSpent - allocated;
          const title = `Dépassement : Catégorie "${catName}" ⚠️`;
          const body = `Période ${periodLabel} : Le budget alloué à "${catName}" (${money(allocated)}) a été dépassé de ${money(over)} (Dépensé : ${money(totalCatSpent)}). Pensez à rééquilibrer vos dépenses.`;
          const actionRecommended = `Ajustez vos allocations ou limitez les prochains achats dans le rayon ${catName}.`;

          // Envoi notification mobile
          sendPhoneNotification({
            title,
            body,
            data: { type: 'category_alert_100', budgetId: budget.id, categoryId: catId, totalCatSpent, allocated },
          });

          // Enregistrement in-app avec identifiant et nom de catégorie
          onTriggerNotification({
            userId,
            type: 'category_alert_100',
            title,
            body,
            periodLabel,
            periodId: budget.id,
            categoryId: catId,
            categoryName: catName,
            amountSpent: totalCatSpent,
            budgetTotal: allocated,
            actionRecommended,
            isRead: false,
          });
        }
      } else if (catRatio >= 0.8) {
        // 4B : Seuil d'alerte préventif de 80% sur l'enveloppe de catégorie
        const alreadySentCat80 = existingNotifications.some(
          (n) =>
            n.userId === userId &&
            n.periodId === budget.id &&
            n.type === 'category_alert_80' &&
            (n.categoryId === catId || n.body.includes(`"${catName}"`))
        );

        if (!alreadySentCat80) {
          // Reste disponible sur l'enveloppe de cette catégorie
          const remain = allocated - totalCatSpent;
          const title = `Alerte 80% : Catégorie "${catName}" 🔔`;
          const body = `Période ${periodLabel} : Vous avez consommé ${(catRatio * 100).toFixed(0)}% du budget alloué à "${catName}" (${money(totalCatSpent)} sur ${money(allocated)}). Il vous reste ${money(remain)}.`;
          const actionRecommended = `Surveillez vos achats dans la catégorie ${catName} pour ne pas dépasser votre enveloppe.`;

          // Envoi notification mobile
          sendPhoneNotification({
            title,
            body,
            data: { type: 'category_alert_80', budgetId: budget.id, categoryId: catId, totalCatSpent, allocated },
          });

          // Enregistrement dans le centre d'alertes
          onTriggerNotification({
            userId,
            type: 'category_alert_80',
            title,
            body,
            periodLabel,
            periodId: budget.id,
            categoryId: catId,
            categoryName: catName,
            amountSpent: totalCatSpent,
            budgetTotal: allocated,
            actionRecommended,
            isRead: false,
          });
        }
      }
    }
  }
}

// Variables anti-rebond pour éviter le spam lors d'enregistrements rapides
let lastBudgetNotifyKey = '';
let lastBudgetNotifyTime = 0;

/**
 * MISSION DE LA FONCTION : notifyBudgetChange
 *   Envoie une notification sur le smartphone lorsqu'un budget est créé ou modifié.
 * RÔLE DANS L'APPLICATION :
 *   Confirme à l'utilisateur la prise en compte de sa modification de plafond budgétaire.
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Une bannière système confirmant la création ou mise à jour du budget en DT et une entrée dans l'historique des alertes.
 */
export function notifyBudgetChange(
  userId: string,
  budget: Budget,
  isCreation: boolean,
  onTriggerNotification: (n: Omit<InAppNotification, 'id' | 'createdAt'>) => void
): void {
  // Clé composite permettant de filtrer deux déclenchements identiques à moins de 2,5 secondes d'intervalle
  const now = Date.now();
  const key = `${userId}_${budget.id}_${budget.total}_${isCreation}`;
  if (key === lastBudgetNotifyKey && now - lastBudgetNotifyTime < 2500) {
    return;
  }
  lastBudgetNotifyKey = key;
  lastBudgetNotifyTime = now;

  // Formatage de la plage de dates et adaptation du titre selon création/modification
  const periodLabel = fmtRange(budget.start, budget.end);
  const title = isCreation
    ? 'Nouvelle période budgétaire créée 📅'
    : 'Période budgétaire modifiée 🔄';
  
  // Comptage des catégories dotées d'une enveloppe positive
  const allocCount = Object.keys(budget.allocations || {}).filter((k) => (budget.allocations?.[k] ?? 0) > 0).length;
  const allocInfo = allocCount > 0 ? ` réparti sur ${allocCount} catégorie(s)` : '';
  const body = `Le budget pour la période ${periodLabel} a été fixé à ${money(budget.total)}${allocInfo}. Toutes vos jauges et enveloppes sont actives.`;
  const actionRecommended = 'Consultez votre tableau de bord d’accueil pour suivre l’évolution de vos dépenses.';

  // Notification native sur smartphone
  sendPhoneNotification({
    title,
    body,
    data: { type: 'budget_change', budgetId: budget.id, total: budget.total },
  });

  // Ajout dans le centre de notifications interne
  onTriggerNotification({
    userId,
    type: 'budget_change',
    title,
    body,
    periodLabel,
    periodId: budget.id,
    amountSpent: 0,
    budgetTotal: budget.total,
    actionRecommended,
    isRead: false,
  });
}

/**
 * MISSION DE LA FONCTION : notifyNewPurchase
 *   Envoie une notification lorsqu'un nouvel achat de produit est enregistré.
 * RÔLE DANS L'APPLICATION :
 *   Fournit un accusé visuel immédiat confirmant l'impact de l'achat sur le budget en cours.
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Bannière système affichant le nom du produit, son prix, le magasin éventuel et la catégorie.
 */
export function notifyNewPurchase({
  userId,
  productName,
  categoryName,
  price,
  store,
  onTriggerNotification,
}: {
  userId: string;
  productName: string;
  categoryName: string;
  price: number;
  store?: string;
  onTriggerNotification: (n: Omit<InAppNotification, 'id' | 'createdAt'>) => void;
}): void {
  // Construction du titre et du message descriptif incluant l'enseigne si renseignée
  const title = 'Nouvel achat enregistré 🛒';
  const storeInfo = store ? ` chez ${store}` : '';
  const body = `Achat de "${productName}" (${money(price)})${storeInfo} dans la catégorie "${categoryName}" ajouté à vos dépenses.`;
  const actionRecommended = 'Vos jauges de consommation ont été actualisées en temps réel.';

  // Envoi sur le smartphone
  sendPhoneNotification({
    title,
    body,
    data: { type: 'new_purchase', price, productName, categoryName },
  });

  // Enregistrement dans la liste in-app des alertes
  onTriggerNotification({
    userId,
    type: 'new_purchase',
    title,
    body,
    categoryName,
    amountSpent: price,
    actionRecommended,
    isRead: false,
  });
}

/**
 * MISSION DE LA FONCTION : notifyNewExpense
 *   Envoie une notification lorsqu'une nouvelle dépense directe est enregistrée.
 * RÔLE DANS L'APPLICATION :
 *   Confirme l'ajout d'une facture ou dépense ponctuelle et notifie l'actualisation du solde.
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Bannière système affichant l'intitulé de la dépense, le montant en DT et sa catégorie.
 */
export function notifyNewExpense({
  userId,
  title: expenseTitle,
  categoryName,
  amount,
  onTriggerNotification,
}: {
  userId: string;
  title: string;
  categoryName: string;
  amount: number;
  onTriggerNotification: (n: Omit<InAppNotification, 'id' | 'createdAt'>) => void;
}): void {
  // Construction du libellé de notification
  const notifTitle = 'Nouvelle dépense enregistrée 🧾';
  const body = `Dépense de "${expenseTitle}" (${money(amount)}) dans la catégorie "${categoryName}" ajoutée à votre consommation.`;
  const actionRecommended = 'Votre solde et vos jauges budgétaires ont été mis à jour.';

  // Envoi sur le smartphone
  sendPhoneNotification({
    title: notifTitle,
    body,
    data: { type: 'new_expense', amount, title: expenseTitle, categoryName },
  });

  // Enregistrement dans la liste interne des alertes
  onTriggerNotification({
    userId,
    type: 'new_expense',
    title: notifTitle,
    body,
    categoryName,
    amountSpent: amount,
    actionRecommended,
    isRead: false,
  });
}
