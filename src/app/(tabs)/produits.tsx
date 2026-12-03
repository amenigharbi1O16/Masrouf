/**
 * FICHIER : src/app/(tabs)/produits.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-014
 * ÉCRAN : ECRAN-TAB-02 (Catalogue des Produits Achetés et Essentiels du Quotidien)
 *
 * MISSION DU FICHIER :
 *   Offrir un répertoire personnel de tous les articles physiques suivis et achetés par
 *   l'utilisateur connecté (`user`, `parent` ou `child`), avec recherche dynamique dès le
 *   premier caractère, filtrage par catégorie produit, tri alphabétique et accès au détail
 *   et historique de prix de chaque produit.
 *
 * RÔLE DU COMPOSANT :
 *   Présente le répertoire personnel des produits suivis par l'utilisateur connecté :
 *   - Recherche instantanée par nom ou marque avec champ stylisé en carte blanche
 *   - Filtrage par catégorie produit via des filtres horizontaux
 *   - Tri alphabétique direct (A–Z ou Z–A)
 *   - Liste des cartes produits avec vignette vert menthe, nom et ligne "Catégorie · Unité · Prix DT"
 *   - Consultation de la fiche détaillée d'un produit (`/produit/[id]`) au clic
 *   - Gestion de l'état vide avec un seul bouton clair "Ajouter un produit acheté" et la barre de recherche
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 *   Aide l'utilisateur à retrouver rapidement ses articles du quotidien, suivre l'évolution
 *   de leur dernier prix unitaire en DT et vérifier qu'une période budgétaire est active avant
 *   d'enregistrer un nouvel achat.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN (EFFET VISUEL SUR L'INTERFACE) :
 *   - En-tête standard Masrouf avec titre « Produits ».
 *   - Cartouche vert menthe de la période active (si sélectionnée) avec lien « Changer › ».
 *   - Bannière d'avertissement dorée + bouton « Définir période et budget » si aucun budget n'est défini.
 *   - Surtitre « VOS ESSENTIELS DU QUOTIDIEN » et carte blanche de recherche par nom ou marque.
 *   - Ligne horizontale défilable des filtres de catégories séparés par des points `·`.
 *   - Barre compteur du nombre de produits trouvés + bouton de tri « Nom (A–Z) / (Z–A) ».
 *   - Cartes blanches `ProductCard` cliquables (ou écran vide pédagogique `EmptyState`).
 *   - Note explicative `Hint` et bouton principal vert « ＋ Ajouter un produit » en bas de page.
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 *   - `expo-router` (`useRouter`) : redirection vers `/budget-mois`, `/calendrier`, `/nouveau-produit`, `/produit/[id]`.
 *   - `react` (`useMemo`, `useState`) & `react-native` (`Pressable`, `ScrollView`, `StyleSheet`, `Text`, `View`).
 *   - Composants Masrouf : `Screen`, `ProductCard`, `AlertBanner`, `Button`, `EmptyState`, `Eyebrow`, `Hint`, `Input`.
 *   - Store & utilitaires : `useStore`, `categoryName`, `productPurchases`, `unitOf`, `fmtRange`, `useTranslation`, `colors`, `radius`.
 */

// Outil de routage Expo Router permettant d'ouvrir le calendrier, le formulaire d'achat, le budget ou la fiche produit
import { useRouter } from 'expo-router';
// Hooks d'état local (recherche, catégorie active, ordre de tri) et de mémorisation React (déduplication et filtrage performants)
import React, { useMemo, useState } from 'react';
// Composants React Native : zones cliquables (filtres/tri/lien période), barre de filtres horizontale défilable (`ScrollView`), styles et textes/conteneurs
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
// Carte visuelle blanche d'un produit affichant miniature, nom, catégorie traduite, unité et dernier prix unitaire en DT
import { ProductCard } from '@/components/Cards';
// Conteneur d'écran standard avec barre d'en-tête, menu tiroir latéral et marges de sécurité
import { Screen } from '@/components/Screen';
// Composants atomiques : bannière d'alerte budget (`AlertBanner`), bouton vert (`Button`), état vide (`EmptyState`), surtitre (`Eyebrow`), note (`Hint`) et champ recherche (`Input`)
import { AlertBanner, Button, EmptyState, Eyebrow, Hint, Input } from '@/components/ui';
// Constantes de thème officielles (vert forêt, vert institutionnel, texte atténué, arrondis)
import { colors, radius } from '@/constants/theme';
// Sélecteurs de calcul financier SQLite : nom brut de catégorie, achats d'un produit et prix unitaire effectif
import { categoryName, productPurchases, unitOf } from '@/state/selectors';
// Magasin d'état global connecté à SQLite (base `db`, profil `me`, période sélectionnée `selectedBudget`)
import { useStore } from '@/state/store';
// Type métier TypeScript décrivant la structure d'un produit enregistré
import type { Product } from '@/state/types';
// Formatage localisé d'un intervalle de dates pour afficher la période active dans le bandeau supérieur
import { fmtRange } from '@/utils/format';
// Système d'internationalisation (FR/EN/AR), traduction dynamique des catégories et détection du sens d'écriture RTL
import { useTranslation } from '@/utils/i18n';

/**
 * MISSION DE LA FONCTION : ProductsScreen
 *   Composant principal de l'écran du catalogue des produits (`/(tabs)/produits`).
 *   Gère le moteur de recherche, le filtrage par catégories, l'inversion du tri et l'état vide.
 * RÔLE DANS L'APPLICATION :
 *   Permet à l'utilisateur de consulter l'ensemble des articles achetés et de comparer leurs prix.
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   La barre de recherche, la liste filtrable de tous les produits enregistrés ou l'état vide avec le bouton d'ajout.
 */
export default function ProductsScreen() {
  // Hook de redirection Expo Router
  const router = useRouter();
  // Accès aux données de la base SQLite, à l'utilisateur connecté et à la période active
  const { db, me, selectedBudget } = useStore();
  // Fonctions de traduction et sens d'écriture RTL
  const { t, isRTL, langue, traduireCategorie } = useTranslation();

  // Vérification de la présence d'une période sélectionnée avec budget alloué
  const hasBudget = Boolean(selectedBudget && Number(selectedBudget.total) > 0);

  // État local de la chaîne de recherche textuelle
  const [q, setQ] = useState('');
  // État local du filtre de catégorie ('all' pour toutes les catégories)
  const [cat, setCat] = useState('all');
  // État local de l'ordre de tri (true: A–Z, false: Z–A)
  const [asc, setAsc] = useState(true);

  // Mémorisation de la liste des produits uniques appartenant à l'utilisateur connecté
  // Déduplique automatiquement les produits ayant le même nom (insensible à la casse et aux espaces)
  const mine = useMemo(() => {
    // Récupération des produits rattachés à l'utilisateur connecté
    const raw = db.products.filter((p) => p.userId === me?.id || !p.userId);
    // Table de hachage pour dédupliquer les produits par nom normalisé
    const seen = new Map<string, Product>();
    // Parcours de tous les articles bruts
    for (const p of raw) {
      // Clé normalisée : nom en minuscules sans espaces superflus
      const key = String(p?.name || '').trim().toLowerCase();
      // Si ce nom n'a pas encore été rencontré
      if (!seen.has(key)) {
        // Enregistrement de la référence principale du produit
        seen.set(key, p);
      } else {
        // Si le produit existe déjà, on complète les métadonnées manquantes (marque ou photo)
        const cur = seen.get(key)!;
        // Enrichissement progressif si la nouvelle entrée contient une marque ou une photo
        if ((!cur.brand && p.brand) || (!cur.photo && p.photo)) {
          seen.set(key, { ...cur, brand: cur.brand || p.brand, photo: cur.photo || p.photo });
        }
      }
    }
    // Transformation de la table en tableau ordonné de produits uniques
    return Array.from(seen.values());
  }, [db.products, me?.id]);

  // Toutes les catégories de type 'produit' pertinentes pour l'utilisateur
  const relevantCategories = useMemo(() => {
    const catIdSet = new Set<string>();
    // Catégories des produits déjà suivis par l'utilisateur
    for (const p of mine) {
      if (p.categoryId) catIdSet.add(p.categoryId);
    }
    // Catégories de type 'produit' sélectionnées lors de l'onboarding
    for (const id of me?.categoryIds ?? []) {
      const c = db.categories.find((cat) => cat.id === id && cat.kind === 'product');
      if (c) catIdSet.add(c.id);
    }
    // Si l'utilisateur n'en a aucune, inclure toutes les catégories produit actives
    if (catIdSet.size === 0) {
      for (const c of db.categories) {
        if (c.kind === 'product' && c.active) catIdSet.add(c.id);
      }
    }
    return db.categories.filter((c) => catIdSet.has(c.id) && c.kind === 'product');
  }, [mine, me?.categoryIds, db.categories]);

  // Filtrage et tri dynamiques des produits selon la saisie et les sélections
  const list = useMemo(() => {
    // Normalisation de la chaîne de recherche (en minuscules et sans espaces superflus)
    const s = q.trim().toLowerCase();
    // Application des filtres dès le premier caractère saisi
    return mine
      .filter((p) => {
        // 1. Vérification de la catégorie sélectionnée
        const matchesCategory = cat === 'all' || p.categoryId === cat;
        if (!matchesCategory) return false;

        // 2. Si la recherche est vide, on inclut le produit
        if (!s) return true;

        // 3. Recherche dynamique dès le premier caractère sur le nom, la marque ET le nom de la catégorie
        const nameMatch = String(p?.name || '').trim().toLowerCase().includes(s);
        const brandMatch = String(p?.brand ?? '').trim().toLowerCase().includes(s);
        const rawCat = String(categoryName(db, p.categoryId) || '').trim().toLowerCase();
        const transCat = String(traduireCategorie(categoryName(db, p.categoryId)) || '').trim().toLowerCase();
        const catMatch = rawCat.includes(s) || transCat.includes(s);

        // Inclusion si le nom, la marque ou la catégorie contient la chaîne recherchée
        return nameMatch || brandMatch || catMatch;
      })
      // Tri alphabétique direct A–Z ou inverse Z–A
      .sort((a, b) =>
        asc ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name)
      );
  }, [mine, q, cat, asc, db, traduireCategorie]);

  return (
    // Conteneur Screen standardisé avec titre traduit "Produits"
    <Screen title={t('produits')}>
      {/* Bandeau vert menthe affichant la période budgétaire active et un lien rapide vers le Calendrier */}
      {selectedBudget && (
        <View
          style={{
            flexDirection: isRTL ? 'row-reverse' : 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            backgroundColor: '#EBF4F0',
            paddingVertical: 7,
            paddingHorizontal: 12,
            borderRadius: 8,
            borderWidth: 1,
            borderColor: '#CDE5DB',
          }}
        >
          {/* Libellé de la période sélectionnée (dates début - fin) */}
          <Text style={{ fontSize: 12, color: colors.forest, fontWeight: '600' }}>
            {t('periode_active')} : {fmtRange(selectedBudget.start, selectedBudget.end, langue)}
          </Text>
          {/* Bouton discret redirigeant vers l'onglet Calendrier pour changer de période */}
          <Pressable onPress={() => router.push('/(tabs)/calendrier')} hitSlop={6} accessibilityRole="button">
            <Text style={{ fontSize: 12, color: colors.green, fontWeight: '600' }}>
              {t('changer_periode')} {isRTL ? '‹' : '›'}
            </Text>
          </Pressable>
        </View>
      )}

      {/* Avertissement doré + bouton secondaire affiché lorsqu'aucune période budgétaire avec montant > 0 n'est définie */}
      {!hasBudget && (
        <View style={{ gap: 8, marginVertical: 6 }}>
          <AlertBanner
            tone="warning"
            title={t('selectionner_periode_et_budget_dabord')}
            detail={t('selectionner_periode_et_budget_detail')}
          />
          <Button
            label={t('definir_periode_budget')}
            variant="secondary"
            onPress={() => router.push('/budget-mois')}
          />
        </View>
      )}

      {/* Surtitre en capitales : VOS ESSENTIELS DU QUOTIDIEN (alignement RTL/LTR) */}
      <Eyebrow style={{ textAlign: isRTL ? 'right' : 'left' }}>
        {t('vos_essentiels_du_quotidien')}
      </Eyebrow>

      {/* Carte blanche du champ de recherche filtrant dynamiquement sur le nom, la marque et la catégorie */}
      <Input
        label={t('rechercher_produits')}
        value={q}
        onChangeText={setQ}
        placeholder={t('rechercher_nom_ou_marque')}
        autoCapitalize="none"
      />

      {/* Ligne horizontale défilable de tous les filtres de catégories si des produits existent */}
      {mine.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[
            styles.filterRow,
            { flexDirection: isRTL ? 'row-reverse' : 'row' },
          ]}
        >
          {/* Bouton pour afficher tous les produits */}
          <Pressable
            onPress={() => setCat('all')}
            accessibilityRole="button"
          >
            <Text
              style={[
                styles.filterLink,
                cat === 'all' && styles.filterLinkActive,
              ]}
            >
              {t('tous_produits')}
            </Text>
          </Pressable>

          {/* Affichage de toutes les catégories de produits pertinentes */}
          {relevantCategories.map((c) => (
            <React.Fragment key={c.id}>
              {/* Point de séparation */}
              <Text style={styles.filterDot}>·</Text>
              {/* Libellé cliquable de la catégorie */}
              <Pressable
                onPress={() => setCat(c.id)}
                accessibilityRole="button"
              >
                <Text
                  style={[
                    styles.filterLink,
                    cat === c.id && styles.filterLinkActive,
                  ]}
                >
                  {traduireCategorie(c.name)}
                </Text>
              </Pressable>
            </React.Fragment>
          ))}
        </ScrollView>
      )}

      {/* Ligne récapitulative : nombre de produits et bouton de tri alphabétique */}
      {mine.length > 0 && (
        <View
          style={[
            styles.countRow,
            { flexDirection: isRTL ? 'row-reverse' : 'row' },
          ]}
        >
          {/* Compteur de produits trouvés */}
          <Text style={styles.countText}>
            {list.length} {list.length === 1 ? t('produit_label') : t('produits')}
          </Text>

          {/* Bouton tactile d'inversion du tri A-Z / Z-A */}
          <Pressable
            onPress={() => setAsc((a) => !a)}
            accessibilityRole="button"
          >
            <Text style={styles.sortText}>
              {asc ? t('tri_nom_az') : t('tri_nom_za')}
            </Text>
          </Pressable>
        </View>
      )}

      {/* Affichage de l'état vide si aucun produit n'a été acheté */}
      {mine.length === 0 ? (
        <EmptyState
          icon="bag-outline"
          title={t('aucun_produit_enregistre')}
          detail={hasBudget ? t('produits_suivi_detail') : t('selectionner_periode_et_budget_detail')}
          actionLabel={hasBudget ? t('ajouter_produit_achete') : t('definir_periode_budget')}
          onAction={() => router.push(hasBudget ? '/nouveau-produit' : '/budget-mois')}
        />
      ) : list.length === 0 ? (
        // État vide si la recherche textuelle ne donne aucun résultat
        <EmptyState
          icon="search-outline"
          title={t('aucun_produit_correspondant')}
          detail={t('produits_suivi_detail')}
        />
      ) : (
        // Rendu de la liste de tous les produits achetés
        list.map((p) => {
          // Récupération du dernier achat enregistré pour cet article
          const last = productPurchases(db, p.id).slice(-1)[0];
          // Rendu de la carte de produit
          return (
            <ProductCard
              key={p.id}
              product={p}
              categoryName={traduireCategorie(categoryName(db, p.categoryId))}
              unit={last?.unit ?? p.unit}
              latestUnitPrice={last ? unitOf(last) : undefined}
              onPress={() =>
                router.push({
                  pathname: '/produit/[id]',
                  params: { id: p.id },
                } as never)
              }
            />
          );
        })
      )}

      {/* Note informative en bas d'écran sur la distinction produits vs dépenses */}
      <Hint style={{ textAlign: isRTL ? 'right' : 'left' }}>
        {t('categories_produits_seules')}
      </Hint>

      {/* Bouton d'action principal vert sombre : "＋ Ajouter un produit" (désactivé tant qu'aucune période avec budget n'est définie) */}
      {mine.length > 0 && (
        <Button
          // Libellé avec un seul signe plus et nom traduit
          label={`＋ ${t('ajouter_produit')}`}
          // Redirection vers le formulaire d'ajout avec protection si aucun budget n'existe
          onPress={() => {
            if (!hasBudget) {
              router.push('/budget-mois');
              return;
            }
            router.push('/nouveau-produit');
          }}
          disabled={!hasBudget}
        />
      )}

      {/* Marge de sécurité en bas */}
      <View style={{ height: 16 }} />
    </Screen>
  );
}

// ============================================================================
// FEUILLES DE STYLES DU CATALOGUE PRODUITS (`StyleSheet.create`)
// ============================================================================
const styles = StyleSheet.create({
  // Rangée défilable de liens horizontaux de filtrage par catégorie
  filterRow: {
    // Alignement vertical centré
    alignItems: 'center',
    // Espacement horizontal entre les filtres
    gap: 8,
    // Marge verticale
    paddingVertical: 4,
  },
  // Texte d'un filtre de catégorie
  filterLink: {
    // Taille de 13px
    fontSize: 13,
    // Graisse moyenne
    fontWeight: '500',
    // Couleur vert grisé doux
    color: colors.muted,
  },
  // Style actif du filtre de catégorie sélectionné
  filterLinkActive: {
    // Couleur vert forêt
    color: colors.forest,
    // Graisse semi-grasse
    fontWeight: '700',
  },
  // Point séparateur entre les catégories
  filterDot: {
    // Taille de 14px
    fontSize: 14,
    // Couleur atténuée
    color: colors.muted,
  },
  // Ligne contenant le compteur de résultats et le tri
  countRow: {
    // Justification aux deux extrémités
    justifyContent: 'space-between',
    // Alignement vertical
    alignItems: 'center',
    // Marges verticales de respiration
    marginTop: 4,
    marginBottom: 4,
  },
  // Texte du compteur de produits
  countText: {
    // Taille 13px
    fontSize: 13,
    // Graisse semi-grasse 600
    fontWeight: '600',
    // Couleur vert forêt sombre
    color: colors.forest,
  },
  // Texte du bouton de tri
  sortText: {
    // Taille 13px
    fontSize: 13,
    // Couleur vert institutionnel
    color: colors.green,
    // Graisse semi-grasse
    fontWeight: '600',
  },
});
