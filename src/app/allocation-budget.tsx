/**
 * FICHIER : src/app/allocation-budget.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-002
 * ÉCRAN : ECRAN-FORM-03 (Répartition par Enveloppe Budgétaire)
 *
 * MISSION DU FICHIER :
 * Répartir le montant global du budget entre les différentes enveloppes de dépenses de l'utilisateur.
 * - Reçoit les dates de début/fin et le montant total en Dinars Tunisiens (DT) validés à l'étape précédente.
 * - Calcule automatiquement les montants recommandés pour chaque catégorie selon les pourcentages par défaut du système.
 * - Permet à l'utilisateur d'ajuster chaque enveloppe selon ses priorités réelles.
 * - Bloque la création si la somme des enveloppes dépasse le plafond global fixé.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Il implémente numériquement la « méthode des enveloppes » : l'argent est fléché dès le départ.
 * L'utilisateur sait exactement combien de dinars il peut dépenser en alimentation, en transport
 * ou en loisirs pendant toute la durée de sa période.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN POUR L'UTILISATEUR :
 * - Un en-tête avec titre 'Répartir le budget' et flèche retour.
 * - Le surtitre 'DU XX AU YY · ZZ JOURS' rappelant la période calendaire.
 * - Trois lignes de contrôle financier bicolores (`InfoRow`) :
 *   1. 'Budget total' : montant global fixé (ex: 1 200.000 DT).
 *   2. 'Alloué' : somme actuelle de toutes les enveloppes (rouge si dépassement).
 *   3. 'Non alloué' : solde encore disponible pour d'autres catégories (vert) ou déficit (rouge).
 * - La liste des champs de saisie pour chaque catégorie avec indication du pourcentage suggéré.
 * - Une bannière rouge explicative en cas de dépassement, ou une bannière bleue s'il reste des fonds libres.
 * - Un grand bouton vert 'Créer mon budget' (ou 'Enregistrer la répartition' en édition/compte enfant) qui enregistre les données et ouvre directement le tableau de bord.
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `expo-router` (`useLocalSearchParams`, `useRouter`) : récupération des dates/montant transmis et navigation vers le tableau de bord ou la gestion des catégories.
 * - `react` (`useMemo`, `useState`) : mémorisation des calculs d'allocations et gestion réactive des montants saisis.
 * - `react-native` (`View`) : conteneur de mise en page pour la barre d'actions et le bloc d'avertissement si aucune catégorie n'est suivie.
 * - Composants internes (`Screen`, `InfoRow`, `AlertBanner`, `Button`, `Eyebrow`, `Input`) : mise en page homogène, lignes bicolores, bannières et champs numériques.
 * - Store & utilitaires (`useStore`, `format`, `i18n`, `budgetReevaluation`, `categoryMatching`) : sauvegarde SQLite ACID, formatage DT à 3 décimales, traduction/RTL et calcul automatique à 100%.
 */

// Hooks de navigation Expo Router : `useLocalSearchParams` lit les paramètres (start, end, total) et `useRouter` navigue vers l'accueil ou les catégories
import { useLocalSearchParams, useRouter } from 'expo-router';
// `React`, `useMemo` (mise en cache des catégories actives et de la réévaluation auto) et `useState` (état contrôlé des champs par catégorie)
import React, { useMemo, useState } from 'react';
// Conteneur natif `View` utilisé pour aligner les deux boutons d'action (Gérer / Auto-répartition) et encadrer le message si 0 catégorie
import { View } from 'react-native';
// Ligne d'information bicolore synthétique affichant à l'écran les 3 indicateurs (Budget total, Alloué, Non alloué)
import { InfoRow } from '@/components/Cards';
// Conteneur d'écran affichant la barre supérieure avec titre, flèche de retour et zone défilante sécurisée
import { Screen } from '@/components/Screen';
// Composants atomiques d'interface : bannières colorées (rouge/bleue/jaune), boutons verts/menthe, surtitre majuscule et champs numériques DT
import { AlertBanner, Button, Eyebrow, Input } from '@/components/ui';
// Magasin d'état global connecté à SQLite fournissant le catalogue de catégories (`db`), le profil (`me`) et les mutations (`actions.saveBudget`)
import { useStore } from '@/state/store';
// Utilitaires de formatage et calcul : nombre de jours, formatage DT (`dt`, `money`), plage de dates (`fmtRange`), bornes mensuelles et conversion numérique (`toNum`)
import { daysBetween, dt, fmtRange, getExactMonthBounds, money, todayISO, toNum } from '@/utils/format';
// Système d'internationalisation fournissant `t` (traduction FR/AR), `isRTL` (inversion droite-gauche), `langue` et `traduireCategorie`
import { useTranslation } from '@/utils/i18n';
// Moteur d'auto-répartition (`computeAutomatedBudgetAllocations`) calculant des montants suggérés à 100% d'après l'historique réel du mois précédent
import { computeAutomatedBudgetAllocations } from '@/utils/budgetReevaluation';
// Utilitaires de détection de la catégorie familiale « Enfant » (`findEnfantCategory`, `CANONICAL_ENFANT_ID`) pour les comptes parents/admins
import { findEnfantCategory, CANONICAL_ENFANT_ID } from '@/utils/categoryMatching';

/**
 * MISSION DU COMPOSANT :
 * Gérer la répartition fine du montant global en sous-enveloppes catégorielles.
 *
 * RÔLE DANS L'APPLICATION :
 * Calcule la pré-allocation selon les pourcentages par défaut, surveille les dépassements
 * et écrit le budget complet et ses enveloppes dans SQLite de façon atomique.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * La vue complète avec les 3 lignes récapitulatives, les champs d'enveloppes et le bouton de validation.
 */
export default function AllocateBudgetScreen() {
  // Hook de navigation Expo Router
  const router = useRouter();
  // Récupération des paramètres transmis depuis l'écran précédent `budget-mois.tsx`
  const {
    start = '',
    end = '',
    total = '0',
  } = useLocalSearchParams<{
    start: string;
    end: string;
    total: string;
  }>();
  // Extraction des données de catalogue, du profil et des actions de sauvegarde
  const { db, me, actions } = useStore();
  // Fonctions de traduction et sens de lecture
  const { t, isRTL, langue, traduireCategorie } = useTranslation();

  // Bornes de la période budgétaire : utilise les dates transmises ou celles du mois par défaut
  const normalizedStart = start || getExactMonthBounds(todayISO()).start;
  const normalizedEnd = end || getExactMonthBounds(normalizedStart).end;

  // Conversion numérique du montant total saisi
  const totalN = toNum(total);

  // Filtrage des catégories actives suivies par l'utilisateur connecté
  // Si aucune catégorie n'est suivie, repli sur les catégories par défaut actives du système
  // Pour un profil parent/admin, la catégorie Enfant est systématiquement incluse pour alimenter l'enveloppe familiale
  const userCatIds = useMemo(() => {
    let ids: string[];
    if (me?.categoryIds && me.categoryIds.length > 0) {
      ids = [...me.categoryIds];
    } else {
      ids = db.categories
        .filter((c) => c.active && (db.defaultPercentages[c.id] > 0 || (c as any).isDefault))
        .map((c) => c.id);
    }
    if (me?.role === 'parent' || me?.role === 'admin') {
      const childCat = findEnfantCategory(db.categories);
      const childCatId = childCat ? childCat.id : CANONICAL_ENFANT_ID;
      if (!ids.includes(childCatId)) {
        ids.push(childCatId);
      }
    }
    return ids;
  }, [me?.categoryIds, me?.role, db.categories, db.defaultPercentages]);

  // Liste complète des objets catégories actifs retenus pour générer les champs de saisie à l'écran
  const cats = useMemo(() => {
    return db.categories.filter((c) => userCatIds.includes(c.id) && c.active);
  }, [db.categories, userCatIds]);

  // Calcul automatisé des allocations réévaluées selon la consommation réelle du mois précédent pour cet utilisateur
  const automatedReeval = useMemo(() => {
    if (!me) return null;
    return computeAutomatedBudgetAllocations(db, me.id, normalizedStart, normalizedEnd, totalN, userCatIds);
  }, [db, me, normalizedStart, normalizedEnd, totalN, userCatIds]);

  // Recherche dans SQLite d'un budget déjà existant pour le même utilisateur et le même mois afin de pré-remplir ou mettre à jour
  const existingBudget = useMemo(() => {
    if (!me) return null;
    return (
      db.budgets.find(
        (b) =>
          b.userId === me.id &&
          (b.start === normalizedStart || b.start.slice(0, 7) === normalizedStart.slice(0, 7))
      ) || null
    );
  }, [db.budgets, me, normalizedStart]);

  /**
   * MISSION DE LA FONCTION (`getProportionalAllocations`) :
   * Calculer l'auto-répartition exacte à 100 % du montant total `totalN` sur toutes les catégories actives `cats`.
   * - Utilise en priorité le moteur intelligent `automatedReeval` (basé sur la consommation réelle précédente).
   * - Sinon, applique une règle proportionnelle sur `db.defaultPercentages` (poids minimum 5) avec ajustement du
   *   reste exact sur la dernière catégorie pour éviter tout écart d'arrondi au millime (3 décimales).
   */
  const getProportionalAllocations = () => {
    const initialMap: Record<string, string> = {};
    if (automatedReeval && automatedReeval.allocations.length > 0) {
      for (const a of automatedReeval.allocations) {
        initialMap[a.categoryId] = dt(a.allocatedAmount);
      }
    } else {
      const sumPct = cats.reduce((acc, c) => acc + (db.defaultPercentages[c.id] || 5), 0) || 1;
      let runningSum = 0;
      cats.forEach((c, idx) => {
        if (idx === cats.length - 1) {
          const rem = Math.max(0, Math.round((totalN - runningSum) * 1000) / 1000);
          initialMap[c.id] = dt(rem);
        } else {
          const weight = (db.defaultPercentages[c.id] || 5) / sumPct;
          const amt = Math.round(totalN * weight * 1000) / 1000;
          runningSum += amt;
          initialMap[c.id] = dt(amt);
        }
      });
    }
    return initialMap;
  };

  /**
   * Détermine les valeurs initiales affichées dans les champs :
   * - Si un budget existant contient déjà des allocations (> 0), on les restaure telles quelles.
   * - Sinon, on déclenche l'auto-répartition à 100 % via `getProportionalAllocations()`.
   */
  const getInitialAllocations = () => {
    if (existingBudget && existingBudget.allocations) {
      const hasAny = Object.values(existingBudget.allocations).some((v) => (v ?? 0) > 0);
      if (hasAny) {
        const map: Record<string, string> = {};
        for (const c of cats) {
          const val = existingBudget.allocations[c.id];
          map[c.id] = val !== undefined ? dt(val) : '0';
        }
        return map;
      }
    }
    return getProportionalAllocations();
  };

  // Initialisation intelligente : état React stockant les montants saisis par ID de catégorie (chaînes pour édition décimale fluide)
  const [vals, setVals] = useState<Record<string, string>>(getInitialAllocations);

  // Conversion numérique en temps réel de tous les montants saisis
  const nums = Object.fromEntries(
    cats.map((c) => [
      c.id,
      Number.isFinite(toNum(vals[c.id])) ? toNum(vals[c.id]) : 0,
    ])
  );
  // Somme totale allouée à l'ensemble des enveloppes
  const sum = Object.values(nums).reduce((a, b) => a + b, 0);

  // Détection d'un dépassement par rapport au budget global (tolérance de 0.0005 DT pour arrondis)
  const over = sum - totalN > 0.0005;

  // Détection du rôle enfant : adapte le libellé du bouton principal en « Enregistrer la répartition »
  const isChild = me?.role === 'child' || me?.accountType === 'child';

  /**
   * MISSION DE LA FONCTION :
   * Créer et enregistrer définitivement la période de budget et ses enveloppes dans la base SQLite locale.
   *
   * RÔLE DANS L'APPLICATION :
   * Appelle `actions.saveBudget` qui insère une ligne dans `budgets` et les lignes associées
   * dans `budget_categories` sous une transaction ACID sécurisée.
   *
   * CE QUI EST AFFICHÉ À L'ÉCRAN :
   * Valide les données, ferme les fenêtres modales et bascule l'utilisateur sur le tableau de bord d'accueil (`/(tabs)`).
   */
  const create = () => {
    // Sécurité : bloque la validation si dépassement ou total nul/invalide
    if (over || !Number.isFinite(totalN) || totalN <= 0) return;
    
    // Si l'utilisateur n'avait pas encore persisté sa liste de catégories dans SQLite, on la sauvegarde avant le budget
    if (me && (!me.categoryIds || me.categoryIds.length === 0)) {
      actions.setUserCategories(userCatIds);
    }

    // Écriture atomique dans SQLite avec bornes exactes de mois (ne conserve que les enveloppes > 0 DT)
    actions.saveBudget({
      id: existingBudget?.id,
      start: normalizedStart,
      end: normalizedEnd,
      total: totalN,
      allocations: Object.fromEntries(
        Object.entries(nums).filter(([, v]) => v > 0)
      ),
    });

    // Fermeture propre des écrans modaux et redirection directe vers l'accueil
    router.dismissAll?.();
    router.replace({
      pathname: '/(tabs)',
      params: {
        categorySuccessMsg: isRTL
          ? 'تم توزيع الميزانية بنجاح على الفئات!'
          : 'Budget réparti avec succès sur vos catégories !',
        scrollToCategories: 'true',
        t: Date.now().toString(),
      },
    } as never);
  };

  return (
    // Screen : conteneur assurant les marges physiques et le défilement fluide
    <Screen title={t('repartir_le_budget')} back>
      {/* Surtitre affichant les dates exactes et le nombre de jours de la période */}
      <Eyebrow style={{ textAlign: isRTL ? 'right' : 'left' }}>
        {fmtRange(normalizedStart, normalizedEnd, langue)} · {daysBetween(normalizedStart, normalizedEnd)}{' '}
        {t('jours').toUpperCase()}
      </Eyebrow>

      {/* Ligne 1 : Montant total du budget fixé */}
      <InfoRow label={t('budget_total')} value={money(totalN)} />

      {/* Ligne 2 : Montant actuellement réparti dans les enveloppes (passe au rouge si dépassement) */}
      <InfoRow
        label={t('alloue_label')}
        value={money(sum)}
        tone={over ? 'danger' : undefined}
      />

      {/* Ligne 3 : Montant encore disponible ou déficit en rouge */}
      <InfoRow
        label={t('non_alloue_label')}
        value={
          over ? `−${money(sum - totalN)}` : money(totalN - sum)
        }
        tone={over ? 'danger' : 'good'}
      />

      {/* Boutons d'action : gestion des catégories suivies et bouton d'auto-répartition à 100% (adapté RTL/LTR) */}
      <View
        style={{
          marginVertical: 6,
          flexDirection: isRTL ? 'row-reverse' : 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 10,
        }}
      >
        {/* Bouton secondaire menthe : ouvre l'écran de personnalisation des catégories */}
        <Button
          label={isRTL ? 'إدارة الفئات' : 'Gérer les catégories'}
          variant="secondary"
          onPress={() => router.push('/gerer-categories')}
        />
        {/* Bouton secondaire menthe : recalcule instantanément 100% des enveloppes via `getProportionalAllocations()` */}
        <Button
          label={isRTL ? 'إعادة التوزيع التلقائي 100%' : 'Répartir automatiquement (100%)'}
          variant="secondary"
          onPress={() => setVals(getProportionalAllocations())}
        />
      </View>

      {/* Boucle de génération d'un champ de saisie décimale pour chaque catégorie active avec rappel du % suggéré */}
      {cats.map((c) => (
        <Input
          key={c.id}
          label={`${traduireCategorie(c.name)} · DT`}
          value={vals[c.id]}
          keyboardType="decimal-pad"
          onChangeText={(text) =>
            setVals((prev) => ({ ...prev, [c.id]: text }))
          }
          hint={t('pourcentage_defaut_info', {
            pct: db.defaultPercentages[c.id] ?? 0,
          })}
        />
      ))}

      {/* Bannière de statut dynamique : rouge si dépassement, bleue si argent encore non alloué */}
      {over ? (
        <AlertBanner
          tone="danger"
          title={t('allocation_superieure_total')}
          detail={t('reduire_categories_detail', {
            amount: money(sum - totalN),
          })}
        />
      ) : (
        <AlertBanner
          tone="info"
          title={t('argent_non_alloue_titre')}
          detail={t('argent_non_alloue_detail')}
        />
      )}

      {/* Bouton vert forêt : actif uniquement si la somme ne dépasse pas le budget total et qu'au moins 1 catégorie existe */}
      <Button
        label={
          isChild || existingBudget
            ? (isRTL ? 'حفظ تقسيم الميزانية' : 'Enregistrer la répartition')
            : t('creer_mon_budget')
        }
        onPress={create}
        disabled={over || cats.length === 0}
      />

      {/* Avertissement jaune + bouton d'accès rapide si aucune catégorie n'est suivie par l'utilisateur */}
      {cats.length === 0 ? (
        <View style={{ gap: 10 }}>
          <AlertBanner
            tone="warning"
            title={t('aucune_categorie_selectionnee')}
            detail={t('selectionner_categories_dabord')}
          />
          <Button
            label={t('gerer_categories')}
            variant="secondary"
            onPress={() => router.push('/gerer-categories')}
          />
        </View>
      ) : null}
    </Screen>
  );
}
