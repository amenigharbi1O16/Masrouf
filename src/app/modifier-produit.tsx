/**
 * FICHIER : src/app/modifier-produit.tsx
 * IDENTIFIANT INVENTAIRE : FICHIER-025
 * ÉCRAN : ECRAN-FORM-05 (Modification d'une Fiche Produit)
 *
 * MISSION DU FICHIER :
 * Permettre à l'utilisateur de modifier la fiche descriptive d'un article de consommation :
 * nom du produit, marque commerciale (ex: Délice, Randa, Moulin d'Or), catégorie de rattachement,
 * unité de mesure par défaut (L, kg, g, pièce, pack) et illustration photo.
 *
 * DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
 * Il permet d'enrichir et de corriger le catalogue personnel de l'utilisateur.
 * Modifier le nom d'un produit met à jour instantanément tous ses tickets d'achats passés
 * et futurs dans l'affichage sans rompre les liaisons relationnelles SQLite.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN POUR L'UTILISATEUR :
 * - Un en-tête avec titre traduit 'Modifier le produit' et flèche de retour.
 * - Le surtitre 'INFORMATIONS PRODUIT'.
 * - Le champ 'Nom du produit' (ex: Lait demi-écrémé).
 * - Le champ 'Marque' (ex: Délice Danone).
 * - Un sélecteur photo tactile avec aperçu miniature carré de l'image (48x48px avec coins arrondis).
 * - Un sélecteur déroulant pour réassigner la catégorie de produit.
 * - Un sélecteur d'unité standardisée (Litre, Kilogramme, Gramme, Pièce, etc.).
 * - Un grand bouton vert 'Enregistrer les modifications'.
 * - Un bouton secondaire clair 'Annuler'.
 *
 * LIBRAIRIES ET COMPOSANTS UTILISÉS :
 * - `expo-router` (`useLocalSearchParams`, `useRouter`) : lecture de l'ID produit passé en URL et retour vers la fiche après sauvegarde.
 * - `react` (`useMemo`, `useState`) : filtrage des catégories de produits et gestion des champs pré-remplis.
 * - `react-native` (`Image`, `Pressable`, `Text`, `View`) : carte photo tactile avec aperçu carré 48x48px.
 * - Composants internes (`Screen`, `SelectField`, `PhotoSourceModal`, `AlertBanner`, `Button`, `EmptyState`, `Eyebrow`, `Input`) : formulaire complet, modale photo et état introuvable.
 * - Constantes, Store & utilitaires (`colors`, `radius`, `UNITS`, `useStore`, `photos`, `i18n`) : mise à jour SQLite (`actions.updateProduct`), capture caméra/galerie et traduction FR/AR.
 */

// Hooks de navigation Expo Router : `useLocalSearchParams` extrait `id` de l'URL et `useRouter` revient à la fiche produit
import { useLocalSearchParams, useRouter } from 'expo-router';
// `React`, `useMemo` (filtrage des catégories éligibles) et `useState` (états locaux des champs et de la modale photo)
import React, { useMemo, useState } from 'react';
// Primitives React Native : `Image` (aperçu carré 48x48px), `Pressable` (zone tactile de sélection photo), `Text` et `View`
import { Image, Pressable, Text, View } from 'react-native';
// Conteneur d'écran affichant la barre supérieure avec titre, flèche de retour et zone défilante
import { Screen } from '@/components/Screen';
// Sélecteur déroulant modal affichant les listes de catégories de produits et d'unités de mesure
import { SelectField } from '@/components/SelectField';
// Composants atomiques : bannière d'erreur rouge, boutons vert/menthe, écran vide si produit absent, surtitre et champs texte
import { AlertBanner, Button, EmptyState, Eyebrow, Input } from '@/components/ui';
// Palette officielle et arrondis (`colors.white`, `colors.border`, `colors.muted`, `colors.forest`, `radius.control`) pour la carte photo
import { colors, radius } from '@/constants/theme';
// Liste des unités physiques standardisées (`UNITS` : L, kg, g, pièce, pack) proposée dans le sélecteur d'unité
import { UNITS } from '@/constants/units';
// Magasin d'état global connecté à SQLite exposant `db.products`, `db.categories`, `me` et `actions.updateProduct`
import { useStore } from '@/state/store';
// Utilitaires natifs d'accès à la galerie photo (`pickPhotoFromGallery`) et à l'appareil photo (`takePhotoWithCamera`)
import { pickPhotoFromGallery, takePhotoWithCamera } from '@/utils/photos';
// Feuille modale proposant à l'utilisateur de prendre une photo, choisir depuis la galerie ou supprimer la photo actuelle
import { PhotoSourceModal } from '@/components/PhotoSourceModal';
// Système d'internationalisation fournissant `t` (FR/AR), `isRTL` (inversion droite-gauche) et `traduireCategorie`
import { useTranslation } from '@/utils/i18n';

/**
 * MISSION DU COMPOSANT :
 * Gérer l'écran de modification des métadonnées d'un article d'épicerie.
 *
 * RÔLE DANS L'APPLICATION :
 * Charge les attributs actuels du produit depuis SQLite, permet leur édition et applique les changements.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 * Le formulaire pré-rempli avec les champs de texte, le bouton photo et les sélecteurs déroulants.
 */
export default function EditProductScreen() {
  // Hook de navigation Expo Router
  const router = useRouter();
  // Extraction de l'identifiant du produit transmis dans l'URL (ex: /modifier-produit?id=...)
  const { id } = useLocalSearchParams<{ id: string }>();
  // Extraction des données de catalogue, du profil et des actions
  const { db, me, actions } = useStore();
  // Fonctions de traduction et sens de lecture
  const { t, isRTL, traduireCategorie } = useTranslation();

  // Recherche du produit ciblé dans la table SQLite 'products'
  const product = db.products.find((p) => p.id === id);

  // États locaux initialisés avec les valeurs existantes de l'article
  // Libellé du produit (obligatoire lors de la validation)
  const [name, setName] = useState(product?.name ?? '');
  // Marque commerciale du produit
  const [brand, setBrand] = useState(product?.brand ?? '');
  // URI locale de la photo du produit (ou chaîne vide après suppression)
  const [photo, setPhoto] = useState(product?.photo);
  // Contrôle d'affichage de la modal de sélection de source photo (Caméra vs Galerie)
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  // Identifiant de la catégorie produit rattachée
  const [categoryId, setCategoryId] = useState(product?.categoryId ?? '');
  // Unité physique par défaut (L, kg, g, pièce, etc.)
  const [unit, setUnit] = useState(product?.unit ?? '');
  // Message d'erreur rouge affiché si le nom est vidé
  const [error, setError] = useState('');

  // Sécurité : si le produit a été supprimé ou est introuvable, affiche un écran vide avec bouton de retour
  if (!product) {
    return (
      <Screen title={t('modifier_produit')} back>
        <EmptyState
          title={t('produit_non_trouve')}
          actionLabel={t('retour')}
          onAction={() => router.back()}
        />
      </Screen>
    );
  }

  // Filtrage de toutes les catégories sélectionnées par l'utilisateur pour le type d'achat produits
  const availableCats = useMemo(() => {
    const productCats = (db.categories || []).filter((c) => c && c.kind === 'product');
    const userCatSet = new Set((me?.categoryIds ?? []).map((cid) => String(cid).toLowerCase()));
    if (product?.categoryId) userCatSet.add(String(product.categoryId).toLowerCase());
    const selected = productCats.filter(
      (c) =>
        userCatSet.has(String(c.id).toLowerCase()) ||
        (typeof c.name === 'string' && userCatSet.has(c.name.toLowerCase())) ||
        (me?.id && c.userId === me.id)
    );
    return selected.length > 0 ? selected : productCats;
  }, [db.categories, me?.categoryIds, me?.id, product?.categoryId]);

  /**
   * MISSION DE LA FONCTION :
   * Valider et sauvegarder les nouvelles métadonnées de l'article dans la base SQLite.
   *
   * RÔLE DANS L'APPLICATION :
   * Appelle `actions.updateProduct` qui exécute l'UPDATE SQL dans la table `products`.
   *
   * CE QUI EST AFFICHÉ À L'ÉCRAN :
   * En cas d'erreur (nom vide) : affiche une alerte rouge. Si valide : enregistre et revient à la fiche produit.
   */
  const save = () => {
    if (!name.trim()) return setError(t('entrer_nom_produit'));
    actions.updateProduct(product.id, {
      name: name.trim(),
      brand: brand.trim(),
      photo,
      categoryId,
      unit: (unit || '').trim(),
    });
    router.back();
  };

  return (
    // Screen : conteneur assurant les marges physiques et le défilement fluide
    <Screen title={t('modifier_produit')} back>
      {/* Surtitre explicatif en lettres capitales */}
      <Eyebrow style={{ textAlign: isRTL ? 'right' : 'left' }}>
        {t('informations_produit')}
      </Eyebrow>

      {/* Bannière d'alerte rouge affichée si le nom est effacé */}
      {error ? (
        <AlertBanner
          tone="danger"
          title={t('verifier_ce_produit')}
          detail={error}
        />
      ) : null}

      {/* Champ de saisie pour modifier le libellé de l'article */}
      <Input
        label={t('nom_produit_label')}
        value={name}
        onChangeText={setName}
        autoCapitalize="sentences"
      />

      {/* Champ de saisie pour la marque du fabricant */}
      <Input
        label={t('marque_label')}
        value={brand}
        onChangeText={setBrand}
        autoCapitalize="words"
      />

      {/* Bouton tactile de sélection ou remplacement de la photo de l'article (carte blanche bordée avec sens RTL) */}
      <Pressable
        onPress={() => setPhotoModalOpen(true)}
        accessibilityRole="button"
        style={{
          backgroundColor: colors.white,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radius.control,
          minHeight: 80,
          padding: 15,
          flexDirection: isRTL ? 'row-reverse' : 'row',
          alignItems: 'center',
          gap: 12,
        }}
      >
        {/* Colonne de texte : sous-label gris et action en vert forêt */}
        <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
          <Text style={{ fontSize: 11, fontWeight: '500', color: colors.muted }}>
            {t('photo_facultative')}
          </Text>
          <Text
            style={{
              fontSize: 16,
              fontWeight: '500',
              color: colors.forest,
              marginTop: 6,
            }}
          >
            {photo ? t('changer_photo') : t('ajouter_photo_btn')}
          </Text>
        </View>
        {/* Aperçu miniature carré (48x48px) de la photo sélectionnée */}
        {photo ? (
          <Image
            source={{ uri: photo }}
            style={{ width: 48, height: 48, borderRadius: 12 }}
          />
        ) : null}
      </Pressable>

      {/* Feuille modale de sélection de la source photo (Caméra vs Galerie) */}
      <PhotoSourceModal
        visible={photoModalOpen}
        onClose={() => setPhotoModalOpen(false)}
        hasPhoto={!!photo}
        onSelectCamera={async () => {
          setPhotoModalOpen(false);
          const u = await takePhotoWithCamera();
          if (u) setPhoto(u);
        }}
        onSelectGallery={async () => {
          setPhotoModalOpen(false);
          const u = await pickPhotoFromGallery();
          if (u) setPhoto(u);
        }}
        onRemovePhoto={() => {
          setPhotoModalOpen(false);
          setPhoto('');
        }}
      />

      {/* Sélecteur déroulant pour changer le rayon de l'article */}
      <SelectField
        label={t('categorie_produit_label')}
        value={categoryId}
        options={availableCats.map((c) => ({ value: c.id, label: traduireCategorie(c.name) }))}
        onChange={setCategoryId}
      />

      {/* Sélecteur déroulant pour définir l'unité de mesure principale (L, kg, g, etc.) */}
      <SelectField
        label={t('unite_par_defaut')}
        value={unit}
        options={UNITS}
        onChange={setUnit}
      />

      {/* Bouton vert forêt : applique les modifications en base SQLite */}
      <Button label={t('enregistrer_modifications')} onPress={save} />

      {/* Bouton secondaire clair : quitte sans enregistrer */}
      <Button
        label={t('annuler')}
        variant="secondary"
        onPress={() => router.back()}
      />
    </Screen>
  );
}
