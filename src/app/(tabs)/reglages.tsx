/**
 * FICHIER : src/app/(tabs)/reglages.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-015
 * ÉCRAN : ECRAN-TAB-05 (Réglages et Préférences Utilisateur)
 *
 * MISSION DU FICHIER :
 *   Centraliser la gestion du compte utilisateur connecté (`user`, `parent` ou `child`),
 *   l'affichage de ses catégories suivies, l'accès aux modules de paramétrage (budget, catégories,
 *   points, sécurité, manuel PDF), le choix de la langue et la déconnexion sécurisée.
 *
 * RÔLE DU COMPOSANT :
 *   Permet à l'utilisateur de gérer son identité et ses préférences personnelles :
 *   - Modification du nom d'affichage (`actions.updateProfile`)
 *   - Consultation de l'adresse e-mail associée (en lecture seule)
 *   - Pour un compte Enfant (`isChild`), affichage du budget mensuel alloué par le parent en lecture seule
 *   - Visualisation et modification des catégories suivies dans le profil
 *   - Liens d'accès direct vers le budget en cours, la gestion des catégories, les points, le changement de mot de passe et le manuel PDF
 *   - Sélecteur de langue d'interface trilingue (Français, Arabe RTL, Anglais)
 *   - Déconnexion sécurisée de la session (`actions.logout`)
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 *   Offre un point d'entrée unique pour mettre à jour le profil, consulter ou ajuster les
 *   préférences de l'application, ouvrir la documentation PDF dans la bonne langue et quitter
 *   proprement sa session (notamment lors d'un changement entre comptes Parent / Enfant).
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN (EFFET VISUEL SUR L'INTERFACE) :
 *   - Surtitre « COMPTE ENFANT » ou « COMPTE PERSONNEL ».
 *   - Formulaire profil : champ nom modifiable, champ e-mail figé, champ budget alloué en
 *     lecture seule (si Enfant), bannière verte de confirmation et bouton secondaire « Enregistrer ».
 *   - Carte blanche « Vos Catégories » listant les pastilles d'icônes des catégories suivies.
 *   - Liste de 5 rangées blanches arrondies `Row` avec icônes vertes et chevrons directionnels.
 *   - Sélecteur de langue en 3 pastilles (« Français », « العربية », « English »).
 *   - Note sur le stockage local SQLite et bouton rouge « Se déconnecter ».
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 *   - `@expo/vector-icons` (`Ionicons`), `expo-router` (`useRouter`), `react` (`useMemo`, `useState`).
 *   - `react-native` (`Alert`, `Pressable`, `Text`, `View` — styles définis en ligne).
 *   - Composants Masrouf : `Screen`, `LanguageSelector`, `AlertBanner`, `Body`, `Button`, `Eyebrow`, `Input`, `SectionTitle`.
 *   - Store & utilitaires : `useStore`, `formatTND`, `todayISO`, `useTranslation`, `getCategoryIcon`, `ouvrirManuelUtilisation`, `colors`, `radius`.
 *
 * ACTIONS ASSOCIÉES :
 *   - Mise à jour du profil dans SQLite
 *   - ACTION-USER-15 : Déconnexion de la session
 *   - Navigation vers les sous-modules
 */

// Icônes vectorielles Ionicons affichées à gauche de chaque ligne d'option, sur les pastilles de catégories et pour les chevrons directionnels
import { Ionicons } from '@expo/vector-icons';
// Hook Expo Router permettant de rediriger vers les sous-écrans (`/budget-mois`, `/gerer-categories`, `/points`, `/changer-mot-de-passe`)
import { useRouter } from 'expo-router';
// Hooks React pour la mémorisation du budget enfant calculé (`useMemo`) et les états locaux du formulaire profil (`useState`)
import React, { useMemo, useState } from 'react';
// Primitives React Native : alerte native informative pour l'enfant (`Alert`), rangées cliquables (`Pressable`), textes (`Text`) et conteneurs (`View`)
import { Alert, Pressable, Text, View } from 'react-native';
// Composant affichant les 3 pastilles cliquables de langue (« Français », « العربية », « English ») et déclenchant la bascule RTL
import { LanguageSelector } from '@/components/LanguageSelector';
// Conteneur d'écran Masrouf affichant l'en-tête « Réglages », le tiroir de navigation et le ScrollView sécurisé
import { Screen } from '@/components/Screen';
// Composants UI atomiques : bannière verte (`AlertBanner`), note texte (`Body`), boutons (`Button`), surtitre (`Eyebrow`), champs formulaire (`Input`) et titres (`SectionTitle`)
import { AlertBanner, Body, Button, Eyebrow, Input, SectionTitle } from '@/components/ui';
// Constantes de thème officielles (couleurs blanc, menthe, vert forêt, vert institutionnel, gris atténué, bordure et arrondis)
import { colors, radius } from '@/constants/theme';
// Accès au Store global SQLite (base `db`, profil connecté `me` et actions `updateProfile` / `logout`)
import { useStore } from '@/state/store';
// Outils de formatage monétaire tunisien exact en 3 décimales (`formatTND`) et date ISO du jour (`todayISO`) pour le calcul du budget enfant
import { formatTND, todayISO } from '@/utils/format';
// Système d'internationalisation (FR/EN/AR), traduction de catégories et drapeau `isRTL` pour inverser rangées et chevrons
import { useTranslation } from '@/utils/i18n';
// Résolveur d'icône Ionicons associé à chaque catégorie suivie dans la carte « Catégories sélectionnées »
import { getCategoryIcon } from '@/utils/categoryIcons';
// Utilitaire ouvrant le manuel d'utilisation PDF intégré dans la langue active (FR, AR ou EN)
import { ouvrirManuelUtilisation } from '@/utils/pdf';

/**
 * MISSION DE LA FONCTION : Row
 *   Composant atomique de ligne d'option de réglage avec icône vectorielle à gauche,
 *   titre et sous-titre au centre, et chevron directionnel à droite (adapté au mode RTL/LTR).
 *
 * RÔLE DANS L'APPLICATION :
 *   Sert de brique de navigation interne vers les sous-écrans de configuration.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Boîte blanche de 60px min avec contour arrondi fin, icône verte et texte vert forêt.
 */
function Row({
  icon,
  label,
  detail,
  onPress,
  isRTL,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  detail?: string;
  onPress: () => void;
  isRTL?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={{
        flexDirection: isRTL ? 'row-reverse' : 'row',
        alignItems: 'center',
        gap: 14,
        backgroundColor: colors.white,
        borderRadius: radius.card,
        padding: 16,
        minHeight: 60,
      }}
    >
      {/* Icône vectorielle verte à gauche (ou à droite en RTL) */}
      <Ionicons name={icon} size={22} color={colors.green} />
      {/* Bloc central contenant le libellé principal et un éventuel sous-titre explicatif */}
      <View style={{ flex: 1 }}>
        <Text
          style={{
            fontSize: 15,
            fontWeight: '600',
            color: colors.forest,
            textAlign: isRTL ? 'right' : 'left',
          }}
        >
          {label}
        </Text>
        {/* Sous-titre grisé affiché uniquement s'il est fourni (ex: montant alloué pour Enfant) */}
        {detail ? (
          <Text
            style={{
              fontSize: 12,
              color: colors.muted,
              textAlign: isRTL ? 'right' : 'left',
            }}
          >
            {detail}
          </Text>
        ) : null}
      </View>
      {/* Chevron directionnel inversé automatiquement en mode RTL */}
      <Ionicons
        name={isRTL ? 'chevron-back' : 'chevron-forward'}
        size={18}
        color={colors.muted}
      />
    </Pressable>
  );
}

/**
 * MISSION DE LA FONCTION : SettingsScreen
 *   Composant principal de l'écran des Réglages (`/(tabs)/reglages`).
 *   Gère l'affichage du profil de l'utilisateur, la mise à jour de son nom,
 *   l'accès aux sous-écrans de gestion et la déconnexion sécurisée.
 *
 * RÔLE DANS L'APPLICATION :
 *   Centralise toutes les préférences du compte utilisateur connecté.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   - Champ de modification du nom avec bouton vert "Enregistrer".
 *   - Lignes de navigation cliquables vers le budget, les catégories, les points et le mot de passe.
 *   - Sélecteur de langue trilingue sous forme de pastilles (Français / العربية / English).
 *   - Bouton d'action rouge de déconnexion "Se déconnecter".
 */
export default function SettingsScreen() {
  // Outil de routage déclaratif Expo Router pour les transitions d'écran
  const router = useRouter();
  // Données de l'utilisateur connecté, catalogue de base et actions
  const { db, me, actions } = useStore();
  // Hook de traduction multilingue, détection RTL et langue courante
  const { t, isRTL, langue, traduireCategorie } = useTranslation();
  // État local du champ nom complet synchronisé avec le profil utilisateur
  const [name, setName] = useState(me?.name ?? '');
  // État local indiquant si la confirmation de sauvegarde doit être affichée
  const [saved, setSaved] = useState(false);

  // Détection du profil Enfant afin de verrouiller l'édition du budget en lecture seule
  const isChild = me?.role === 'child' || me?.accountType === 'child';

  // Budget alloué à l'enfant par le parent sans aucun changement ni ajout :
  // Résout le montant réel du mois courant (budget enfant -> somme des allocations du mois -> champs de secours du profil)
  // Placé AVANT tout return conditionnel pour respecter strictement les règles des Hooks React
  const childAllocatedBudget = useMemo(() => {
    if (!isChild || !me) return 0;
    const now = new Date();
    const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const startOfMonth = `${currentMonthKey}-01`;
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const endOfMonth = `${currentMonthKey}-${String(lastDay).padStart(2, '0')}`;

    // Recherche prioritaire d'un budget actif ou du mois courant rattaché à l'enfant
    const chBudget =
      db.budgets.find(
        (b) => b.userId === me.id && (b.start.slice(0, 7) === currentMonthKey || (b.start <= todayISO() && todayISO() <= b.end))
      ) || db.budgets.find((b) => b.userId === me.id);

    // Somme des allocations transférées par le parent durant le mois courant
    const allocsInMonth = db.allocations
      .filter((a) => a.childId === me.id && a.date >= startOfMonth && a.date <= endOfMonth)
      .reduce((s, a) => s + a.amount, 0);

    return chBudget?.total || allocsInMonth || me.allocatedTotal || me.balance || me.budgetMensuel || 0;
  }, [isChild, db.budgets, db.allocations, me]);

  // Sécurité : si aucun profil utilisateur n'est connecté
  if (!me) return null;

  // Catégories actuellement suivies par l'utilisateur (résolues depuis `me.categoryIds` dans `db.categories`)
  const userCategories = (me.categoryIds ?? [])
    .map((cid) => db.categories.find((c) => c.id === cid))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  return (
    <Screen title={t('reglages')}>
      {/* ============================================================ */}
      {/* 1. FORMULAIRE DE PROFIL ET BUDGET ALLOUÉ (ENFANT) */}
      {/* ============================================================ */}
      {/* Surtitre indiquant le type de compte connecté (COMPTE ENFANT vs COMPTE PERSONNEL) */}
      <Eyebrow style={{ textAlign: isRTL ? 'right' : 'left' }}>
        {(isChild ? t('compte_enfant') : t('compte_personnel')).toUpperCase()}
      </Eyebrow>
      {/* Champ de saisie pour modifier le nom complet de l'utilisateur (réinitialise la bannière `saved` lors de la frappe) */}
      <Input
        label={t('nom_complet')}
        value={name}
        onChangeText={(textVal) => {
          setName(textVal);
          setSaved(false);
        }}
        autoCapitalize="words"
      />
      {/* Champ d'affichage en lecture seule de l'adresse e-mail de connexion (non modifiable) */}
      <Input label={t('email')} value={me.email} editable={false} />
      {/* Bloc spécifique au compte Enfant : champ en lecture seule (`editable={false}`) affichant exactement le budget mensuel alloué par le parent */}
      {isChild ? (
        <Input
          label={t('budget_alloue') || 'Budget alloué par le parent'}
          value={formatTND(childAllocatedBudget)}
          editable={false}
        />
      ) : null}
      {/* Bannière de confirmation verte affichée dès que le nouveau nom est enregistré dans SQLite */}
      {saved ? <AlertBanner tone="success" title={t('profil_enregistre')} /> : null}
      {/* Bouton secondaire vert menthe pour enregistrer le nom (désactivé si vide ou inchangé) */}
      <Button
        label={t('enregistrer')}
        variant="secondary"
        disabled={!name.trim() || name.trim() === me.name}
        onPress={() => {
          actions.updateProfile(name);
          setSaved(true);
        }}
      />

      {/* ============================================================ */}
      {/* 2. VOS CATÉGORIES SUIVIES DANS LE PROFIL */}
      {/* ============================================================ */}
      <SectionTitle style={{ textAlign: isRTL ? 'right' : 'left' }}>
        {t('vos_categories')}
      </SectionTitle>

      {/* Carte blanche listant les catégories suivies sous forme de pastilles avec lien d'édition vers `/gerer-categories` */}
      <View
        style={{
          backgroundColor: colors.white,
          borderRadius: radius.card,
          padding: 16,
          marginBottom: 14,
          borderWidth: 1,
          borderColor: colors.border,
        }}
      >
        {/* En-tête de la carte : icône étiquette + titre et pastille compteur du nombre de catégories suivies */}
        <View
          style={{
            flexDirection: isRTL ? 'row-reverse' : 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 12,
          }}
        >
          <View
            style={{
              flexDirection: isRTL ? 'row-reverse' : 'row',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Ionicons name="pricetags-outline" size={20} color={colors.forest} />
            <Text style={{ fontSize: 15, fontWeight: '700', color: colors.forest }}>
              {isRTL ? 'الفئات المحددة' : 'Catégories sélectionnées'}
            </Text>
          </View>
          {/* Pastille menthe affichant le compteur total (ex: "5 suivies") */}
          <View
            style={{
              backgroundColor: colors.mint,
              paddingHorizontal: 10,
              paddingVertical: 4,
              borderRadius: radius.pill,
              borderWidth: 1,
              borderColor: colors.border,
            }}
          >
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.forest }}>
              {userCategories.length} {isRTL ? 'فئات' : 'suivies'}
            </Text>
          </View>
        </View>

        {/* Grille flexible de pastilles de catégories suivies (icône + nom traduit) ou texte d'état vide */}
        {userCategories.length > 0 ? (
          <View
            style={{
              flexDirection: isRTL ? 'row-reverse' : 'row',
              flexWrap: 'wrap',
              gap: 8,
              marginBottom: 12,
            }}
          >
            {userCategories.map((c) => {
              const iconName = getCategoryIcon(c.name, c.icon);
              return (
                <View
                  key={c.id}
                  style={{
                    flexDirection: isRTL ? 'row-reverse' : 'row',
                    alignItems: 'center',
                    gap: 6,
                    backgroundColor: '#F4F7F5',
                    borderRadius: radius.pill,
                    paddingVertical: 6,
                    paddingHorizontal: 10,
                    borderWidth: 1,
                    borderColor: '#E2EBE5',
                  }}
                >
                  <Ionicons name={iconName} size={15} color={colors.forest} />
                  <Text style={{ fontSize: 12, fontWeight: '600', color: colors.forest }}>
                    {traduireCategorie(c.name)}
                  </Text>
                </View>
              );
            })}
          </View>
        ) : (
          <Text
            style={{
              fontSize: 13,
              color: colors.muted,
              textAlign: isRTL ? 'right' : 'left',
              marginBottom: 10,
            }}
          >
            {isRTL
              ? 'لم تحدد أي فئات بعد في ملفك الشخصي.'
              : 'Aucune catégorie suivie pour le moment.'}
          </Text>
        )}

        {/* Lien bas de carte ouvrant l'écran complet de gestion des catégories */}
        <Pressable
          onPress={() => router.push('/gerer-categories')}
          style={{
            flexDirection: isRTL ? 'row-reverse' : 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingTop: 10,
            borderTopWidth: 1,
            borderTopColor: '#F0F4F8',
          }}
          accessibilityRole="button"
        >
          <Text style={{ fontSize: 13, fontWeight: '600', color: colors.forest }}>
            {isRTL ? 'تعديل الفئات ومتابعتها' : 'Modifier ma sélection de catégories'}
          </Text>
          <Ionicons
            name={isRTL ? 'chevron-back' : 'chevron-forward'}
            size={16}
            color={colors.forest}
          />
        </Pressable>
      </View>

      {/* ============================================================ */}
      {/* 3. LIENS DE PRÉFÉRENCES ET ACCÈS AUX SOUS-ÉCRANS */}
      {/* ============================================================ */}
      <SectionTitle style={{ textAlign: isRTL ? 'right' : 'left' }}>
        {t('preferences')}
      </SectionTitle>

      {/* Lien "Budget du mois" :
          - Enfant (`isChild`) : affiche en sous-titre le montant alloué par le parent et ouvre une `Alert` lecture seule au clic
          - Utilisateur / Parent : ouvre l'écran `/budget-mois` en mode édition */}
      <Row
        icon="wallet-outline"
        label={t('budget_du_mois')}
        detail={
          isChild
            ? `${formatTND(childAllocatedBudget)} · ${t('budget_alloue_par_parent') || 'Alloué par le parent'}`
            : t('modifier_budget_detail')
        }
        onPress={() => {
          if (isChild) {
            Alert.alert(
              t('compte_enfant') || 'Compte Enfant',
              `${t('budget_alloue_par_parent') || 'Votre budget est alloué par vos parents'} : ${formatTND(childAllocatedBudget)}`
            );
            return;
          }
          router.push({ pathname: '/budget-mois', params: { mode: 'edit' } } as never);
        }}
        isRTL={isRTL}
      />
      {/* Lien vers l'écran d'activation, création et suppression des catégories */}
      <Row
        icon="pricetags-outline"
        label={t('gerer_categories')}
        detail={t('gerer_categories_detail')}
        onPress={() => router.push('/gerer-categories')}
        isRTL={isRTL}
      />
      {/* Lien vers l'écran de gamification affichant le score de points et l'historique des périodes réussies */}
      <Row
        icon="trophy-outline"
        label={t('points')}
        detail={t('points_succes_detail')}
        onPress={() => router.push('/points')}
        isRTL={isRTL}
      />
      {/* Lien vers l'écran de modification sécurisée du mot de passe du compte */}
      <Row
        icon="lock-closed-outline"
        label={t('changer_mot_de_passe')}
        onPress={() => router.push('/changer-mot-de-passe')}
        isRTL={isRTL}
      />
      {/* Lien ouvrant la visionneuse du Manuel d'utilisation PDF dans la langue active (FR, AR ou EN) */}
      <Row
        icon="document-text-outline"
        label={t('manuel_utilisation')}
        detail={t('ouvrir_manuel_pdf')}
        onPress={() => ouvrirManuelUtilisation(langue as any)}
        isRTL={isRTL}
      />

      {/* ============================================================ */}
      {/* 4. SÉLECTEUR DE LANGUE TRILINGUE (FR / العربية / EN) */}
      {/* ============================================================ */}
      <SectionTitle style={{ textAlign: isRTL ? 'right' : 'left' }}>
        {t('langue')}
      </SectionTitle>
      {/* Pastilles interactives changeant instantanément la langue de l'interface et activant le mode miroir RTL pour l'arabe */}
      <LanguageSelector />

      {/* ============================================================ */}
      {/* 5. INFORMATION STOCKAGE LOCAL & DÉCONNEXION SÉCURISÉE */}
      {/* ============================================================ */}
      {/* Note explicative rassurant l'utilisateur sur la conservation locale des données sur l'appareil */}
      <Body style={{ textAlign: isRTL ? 'right' : 'left' }}>
        {t('stockage_local_info')}
      </Body>
      {/* Bouton rouge corail (« danger ») fermant immédiatement la session active via `actions.logout` */}
      <Button label={t('se_deconnecter')} variant="danger" onPress={actions.logout} />
    </Screen>
  );
}
