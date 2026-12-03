/**
 * FICHIER : src/app/(admin)/historique.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-009-HISTORIQUE
 * ÉCRAN : HISTORIQUE CHRONOLOGIQUE FAMILIAL (Family History)
 *
 * MISSION DU FICHIER :
 * Présenter le journal d'activité unifié et transparent de tout le foyer :
 * 1. Cumule et ordonne chronologiquement :
 *    - Les allocations d'argent de poche accordées aux enfants.
 *    - Les dépenses et achats enregistrés par les membres du foyer (Parent et Enfants).
 * 2. Propose des filtres instantanés par catégorie d'opération (Tout, Allocations, Dépenses).
 * 3. Affiche les détails (bénéficiaire, montant, motif, date et heure) avec icônes distinctes.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Centralise en un seul écran de lecture ("grand livre") tous les mouvements financiers
 * du Parent et de ses Enfants rattachés, afin d'auditer rapidement les flux sans parcourir
 * plusieurs pages séparées.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * - Barre d'en-tête standard (`Screen`) avec flèche retour vers `/(tabs)`.
 * - Surtitre, titre « Historique familial (N) » et texte descriptif.
 * - Rangée de 3 puces de filtre (« Tout (N) », « Allocations », « Dépenses & Achats »).
 * - Soit une carte d'état vide (horloge grise), soit la liste chronologique décroissante
 *   des cartes d'opérations (pastille icône colorée, titre, motif/membre, date et montant DT).
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `@expo/vector-icons` (`Ionicons`) : icônes distinctives (`cash-outline`, `receipt-outline`, `cart-outline`, `time-outline`).
 * - `expo-router` (`useRouter`) : retour vers les onglets principaux.
 * - `react` (`useMemo`, `useState`) : gestion du filtre actif et construction/tri mémorisés du journal.
 * - `react-native` (`ScrollView`, `StyleSheet`, `Text`, `TouchableOpacity`, `View`) : liste défilante et filtres tactiles.
 * - `@/components/Screen`, `@/components/ui`, `@/constants/theme`, `@/state/store`, `@/utils/format`, `@/utils/i18n`.
 */

// Icônes vectorielles distinguant allocations (`cash-outline`), dépenses (`receipt-outline`), achats (`cart-outline`) et état vide (`time-outline`)
import { Ionicons } from '@expo/vector-icons';
// Hook de navigation Expo Router permettant le retour vers l'accueil `(tabs)`
import { useRouter } from 'expo-router';
// Hooks React : `useState` mémorise le filtre sélectionné ; `useMemo` évite de reconstruire et trier tout le journal à chaque rendu
import React, { useMemo, useState } from 'react';
// Primitives UI React Native : défilement de la timeline, styles, textes, puces de filtre cliquables et conteneurs de cartes
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
// Gabarit d'écran standard Masrouf affichant l'en-tête avec titre traduit et flèche retour
import { Screen } from '@/components/Screen';
// Composants typographiques de l'app : paragraphe descriptif (`Body`), surtitre (`Eyebrow`) et titre de section (`SectionTitle`)
import { Body, Eyebrow, SectionTitle } from '@/components/ui';
// Palette officielle (`forest`, `mint`, `white`, `gray`, `muted`) appliquée aux pastilles, textes et filtres actifs
import { colors } from '@/constants/theme';
// Store global Zustand/SQLite fournissant la base locale `db` (allocations, dépenses, achats, utilisateurs, produits, catégories) et l'utilisateur connecté `me`
import { useStore } from '@/state/store';
// Formateur monétaire officiel affichant chaque montant avec 3 décimales (ex. `15.000 DT`)
import { formatTND } from '@/utils/format';
// Hook d'internationalisation fournissant `t()` pour les libellés traduits et `isRTL` pour inverser les cartes en arabe
import { useTranslation } from '@/utils/i18n';

/** Types de filtres disponibles sur le journal chronologique du foyer */
type FilterType = 'all' | 'allocations' | 'expenses';

/** Entrée normalisée du journal d'activité familial */
interface TimelineItem {
  id: string;
  type: 'allocation' | 'expense' | 'purchase';
  title: string;
  subtitle: string;
  amount: number;
  date: string;
  status?: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  bg: string;
}

/**
 * MISSION DE L'ÉCRAN : FamilyHistoryScreen
 *   Consolide et trie par date décroissante les allocations versées aux enfants ainsi que les
 *   dépenses et achats du foyer.
 *   NOTE ARCHITECTURE : écran secondaire du groupe `(admin)` atteignable via `(admin)/dashboard`
 *   (non lié dans `AdminDrawer`).
 */
export default function FamilyHistoryScreen() {
  // Routeur pour revenir vers `/(tabs)` au clic sur la flèche retour
  const router = useRouter();
  // Base de données locale synchronisée et profil Parent connecté
  const { db, me } = useStore();
  // Outils de traduction, langue active et orientation droite-à-gauche (arabe)
  const { t, isRTL, langue } = useTranslation();
  const tr = (fr: string, ar: string, en: string) =>
    langue === 'ar' ? ar : langue === 'en' ? en : fr;

  // État du filtre actif dans la barre de puces ('all' = Tout, 'allocations', 'expenses' = Dépenses & Achats)
  const [filter, setFilter] = useState<FilterType>('all');

  // Extraction des enfants rattachés au Parent connecté (par `parentId` ou même `familyId`)
  const childrenList = db.users.filter(
    (u) => u.role === 'child' && (u.parentId === me?.id || u.familyId === me?.familyId)
  );
  // Liste des identifiants membres du foyer (Parent + tous ses enfants) utilisée pour filtrer dépenses et achats
  const familyUserIds = [me?.id, ...childrenList.map((c) => c.id)];

  // Construction du journal d'activité chronologique unifié à partir de 3 tables : allocations, dépenses, achats
  const timeline: TimelineItem[] = useMemo(() => {
    const list: TimelineItem[] = [];

    // 1. Allocations données par le parent : pastille verte claire `#EAF7F0` avec icône billet
    for (const a of db.allocations) {
      if (a.parentId === me?.id) {
        list.push({
          id: `alloc-${a.id}`,
          type: 'allocation',
          title: `Allocation à ${a.childName}`,
          subtitle: a.note || 'Argent de poche',
          amount: a.amount,
          date: a.date,
          icon: 'cash-outline',
          color: colors.forest,
          bg: '#EAF7F0',
        });
      }
    }

    // 2. Dépenses directes de la famille (Parent + Enfants) : pastille menthe avec icône reçu
    for (const exp of db.expenses) {
      if (familyUserIds.includes(exp.userId)) {
        const u = db.users.find((user) => user.id === exp.userId);
        const cat = db.categories.find((c) => c.id === exp.categoryId);
        list.push({
          id: `exp-${exp.id}`,
          type: 'expense',
          title: `${cat?.name || 'Dépense'} · ${u?.name || 'Membre'}`,
          subtitle: exp.note || exp.date,
          amount: exp.amount,
          date: exp.date,
          icon: 'receipt-outline',
          color: colors.forest,
          bg: colors.mint,
        });
      }
    }

    // 3. Achats de produits de la famille (Parent + Enfants) : pastille menthe avec icône chariot
    for (const pur of db.purchases) {
      if (familyUserIds.includes(pur.userId)) {
        const u = db.users.find((user) => user.id === pur.userId);
        const prod = db.products.find((p) => p.id === pur.productId);
        list.push({
          id: `pur-${pur.id}`,
          type: 'purchase',
          title: `${prod?.name || 'Achat'} · ${u?.name || 'Membre'}`,
          subtitle: `${pur.quantity} unité(s) · ${pur.date}`,
          amount: pur.price,
          date: pur.date,
          icon: 'cart-outline',
          color: colors.forest,
          bg: colors.mint,
        });
      }
    }

    // Tri antéchronologique (du mouvement le plus récent au plus ancien selon la date ISO)
    return list.sort((a, b) => b.date.localeCompare(a.date));
  }, [db.allocations, db.expenses, db.purchases, db.users, db.products, db.categories, me?.id, familyUserIds]);

  // Filtrage instantané de la timeline selon la puce sélectionnée par l'utilisateur
  const filteredTimeline = useMemo(() => {
    if (filter === 'allocations') return timeline.filter((i) => i.type === 'allocation');
    if (filter === 'expenses')
      return timeline.filter((i) => i.type === 'expense' || i.type === 'purchase');
    return timeline;
  }, [timeline, filter]);

  return (
    // Gabarit d'écran principal avec titre traduit et bouton retour vers les onglets `(tabs)`
    <Screen
      title={t('historique_familial')}
      back
      onBack={() => router.replace('/(tabs)')}
    >
      {/* Surtitre en majuscules indiquant la vue grand livre du foyer */}
      <Eyebrow style={{ textAlign: isRTL ? 'right' : 'left' }}>
        {tr(
          'ACTIVITÉS & FLUX · GRAND LIVRE DU FOYER',
          'الأنشطة والتدفقات · السجل المالي للأسرة',
          'ACTIVITIES & FLOWS · HOUSEHOLD LEDGER'
        )}
      </Eyebrow>

      {/* Titre principal affichant le nombre total d'opérations consolidées */}
      <SectionTitle style={{ textAlign: isRTL ? 'right' : 'left', marginBottom: 6 }}>
        {t('historique_familial')} ({timeline.length})
      </SectionTitle>

      {/* Sous-titre explicatif sous l'en-tête */}
      <Body style={{ textAlign: isRTL ? 'right' : 'left', marginBottom: 14 }}>
        {tr(
          'Historique consolidé de toutes les opérations du foyer : allocations et dépenses.',
          'السجل الموحد لجميع عمليات الأسرة من مخصصات ومصاريف ومشتريات.',
          'Consolidated ledger of all household transactions: allowances and expenses.'
        )}
      </Body>

      {/* FILTRES PAR TYPE : 3 puces cliquables (fond vert forêt lorsqu'actives, gris clair sinon) */}
      <View style={[styles.filterRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
        {/* Puce 1 : Affiche toutes les opérations confondues avec compteur */}
        <TouchableOpacity
          style={[styles.filterChip, filter === 'all' && styles.filterChipActive]}
          onPress={() => setFilter('all')}
          activeOpacity={0.8}
        >
          <Text
            style={[
              styles.filterChipText,
              filter === 'all' && styles.filterChipTextActive,
            ]}
          >
            {tr(`Tout (${timeline.length})`, `الكل (${timeline.length})`, `All (${timeline.length})`)}
          </Text>
        </TouchableOpacity>

        {/* Puce 2 : Filtre uniquement les virements d'argent de poche aux enfants */}
        <TouchableOpacity
          style={[
            styles.filterChip,
            filter === 'allocations' && styles.filterChipActive,
          ]}
          onPress={() => setFilter('allocations')}
          activeOpacity={0.8}
        >
          <Text
            style={[
              styles.filterChipText,
              filter === 'allocations' && styles.filterChipTextActive,
            ]}
          >
            {tr('Allocations', 'التحويلات', 'Allowances')}
          </Text>
        </TouchableOpacity>

        {/* Puce 3 : Filtre les dépenses directes et achats de produits du foyer */}
        <TouchableOpacity
          style={[
            styles.filterChip,
            filter === 'expenses' && styles.filterChipActive,
          ]}
          onPress={() => setFilter('expenses')}
          activeOpacity={0.8}
        >
          <Text
            style={[
              styles.filterChipText,
              filter === 'expenses' && styles.filterChipTextActive,
            ]}
          >
            {tr('Dépenses & Achats', 'المصاريف والمشتريات', 'Expenses & Purchases')}
          </Text>
        </TouchableOpacity>
      </View>

      {/* LISTE CHRONOLOGIQUE : état vide illustré ou liste des cartes d'opérations */}
      {filteredTimeline.length === 0 ? (
        // Carte d'état vide affichée lorsqu'aucune opération ne correspond au filtre actif
        <View style={styles.emptyCard}>
          <Ionicons name="time-outline" size={44} color={colors.gray} />
          <Text style={styles.emptyTitle}>
            {tr('Aucune activité trouvée', 'لا يوجد نشاط مسجّل', 'No activity found')}
          </Text>
          <Text style={styles.emptySub}>
            {tr(
              'Les prochaines opérations enregistrées dans le foyer apparaîtront ici.',
              'ستظهر العمليات القادمة المسجلة في الأسرة هنا.',
              'Upcoming household operations recorded in the app will appear here.'
            )}
          </Text>
        </View>
      ) : (
        // Liste des entrées filtrées (le défilement vertical global est géré par Screen)
        <View style={{ gap: 10, paddingBottom: 32 }}>
          {filteredTimeline.map((item) => (
            // Carte individuelle d'opération : icône à gauche (ou droite en RTL), libellés au centre, montant à l'extrémité
            <View
              key={item.id}
              style={[
                styles.itemCard,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
            >
              {/* Pastille circulaire pastel contenant l'icône représentative du mouvement */}
              <View style={[styles.itemIconWrap, { backgroundColor: item.bg }]}>
                <Ionicons name={item.icon} size={20} color={item.color} />
              </View>

              {/* Colonne centrale : titre (catégorie/produit + membre), sous-titre (note/quantité) et date */}
              <View style={{ flex: 1, marginHorizontal: 10 }}>
                <Text
                  style={[styles.itemTitle, { textAlign: isRTL ? 'right' : 'left' }]}
                >
                  {item.title}
                </Text>
                <Text
                  style={[styles.itemSub, { textAlign: isRTL ? 'right' : 'left' }]}
                >
                  {item.subtitle}
                </Text>
                <Text
                  style={[styles.itemDate, { textAlign: isRTL ? 'right' : 'left' }]}
                >
                  {item.date}
                </Text>
              </View>

              {/* Colonne montant formaté en DT à droite (ou gauche en RTL) */}
              <View style={[styles.amountCol, { alignItems: isRTL ? 'flex-start' : 'flex-end' }]}>
                <Text
                  style={[
                    styles.itemAmount,
                    { color: colors.forest },
                  ]}
                >
                  {formatTND(item.amount)}
                </Text>
              </View>
            </View>
          ))}
        </View>
      )}
    </Screen>
  );
}

// ============================================================================
// FEUILLE DE STYLES : BARRE DE FILTRES, ÉTAT VIDE ET CARTES DU JOURNAL
// ============================================================================
const styles = StyleSheet.create({
  // Conteneur horizontal des puces de filtre avec retour à la ligne si écran étroit
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
    flexWrap: 'wrap',
  },
  // Puce de filtre inactive (fond gris très doux)
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  // Puce de filtre sélectionnée (fond vert forêt officiel)
  filterChipActive: {
    backgroundColor: colors.forest,
    borderColor: colors.forest,
  },
  // Libellé d'une puce de filtre inactive
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.gray,
  },
  // Libellé blanc en gras pour la puce active
  filterChipTextActive: {
    color: colors.white,
    fontWeight: '700',
  },
  // Carte centrée affichée quand le journal filtré est vide
  emptyCard: {
    backgroundColor: colors.white,
    borderRadius: 18,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 20,
  },
  // Titre de la carte d'état vide
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.forest,
    marginTop: 12,
  },
  // Sous-titre explicatif de l'état vide
  emptySub: {
    fontSize: 13,
    color: colors.gray,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
  // Carte blanche individuelle d'une transaction ou allocation
  itemCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  // Cercle de 42x42 px accueillant l'icône d'opération
  itemIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Titre principal de l'opération en vert forêt gras
  itemTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.forest,
  },
  // Motif ou quantité de l'opération en gris ardoise
  itemSub: {
    fontSize: 12,
    color: colors.gray,
    marginTop: 2,
  },
  // Date ISO affichée discrètement sous le motif
  itemDate: {
    fontSize: 11,
    color: colors.muted,
    marginTop: 2,
  },
  // Conteneur du montant aligné à droite
  amountCol: {
    alignItems: 'flex-end',
  },
  // Montant en Dinar Tunisien mis en évidence en gras
  itemAmount: {
    fontSize: 15,
    fontWeight: '800',
  },
});

