// ============================================================
// FICHIER : src/utils/photos.ts
// MISSION DU FICHIER :
//   Fournir les fonctions asynchrones de capture photo (caméra) et de sélection
//   d'image existante (galerie) avec recadrage carré 1:1 et compression optimisée.
//
// DANS QUOI CE FICHIER AIDE DANS L'APPLICATION :
//   Centralise les demandes de permissions système (appareil photo et médiathèque)
//   et le lancement des sélecteurs natifs Expo pour illustrer les fiches produits
//   lors de la création ou modification d'un article ou d'un achat.
//
// ANALOGIE DE LA VIE RÉELLE :
//   C'est comme un studio photo complet pour vos courses :
//   - Soit vous prenez un cliché en direct avec l'objectif de votre smartphone devant le rayon du magasin.
//   - Soit vous choisissez une photo déjà enregistrée dans vos albums.
//   L'outil vous permet de cadrer l'article en carré parfait et compresse l'image pour un chargement instantané.
//
// CE QUI EST AFFICHÉ À L'ÉCRAN / IMPACT SUR L'INTERFACE :
//   - Déclenche la boîte de dialogue système de permission caméra ou galerie.
//   - Affiche une alerte `Alert.alert` explicative sur mobile si l'utilisateur refuse la permission.
//   - Ouvre l'écran natif de caméra ou l'album photo suivi de l'écran de recadrage carré (1:1).
//   - L'image retournée s'affiche ensuite dans la vignette `<ProductThumb />` du catalogue,
//     de la fiche produit et du comparateur de prix.
//
// LIBRAIRIES ET MODULES UTILISÉS :
//   - `react-native` (`Alert`, `Platform`) : affichage de l'alerte de refus de permission uniquement sur mobile.
//   - `expo-image-picker` : demande de permissions, lancement caméra/galerie et recadrage carré 1:1.
// ============================================================

// `Alert` : affiche une boîte d'avertissement native si l'utilisateur refuse l'accès caméra/galerie ; `Platform` : évite `Alert.alert` sur navigateur Web
import { Alert, Platform } from 'react-native';
// `expo-image-picker` : ouvre les boîtes de permission système, lance l'appareil photo ou la galerie d'albums du téléphone avec outil de recadrage carré 1:1
import * as ImagePicker from 'expo-image-picker';

/**
 * MISSION DE LA FONCTION : takePhotoWithCamera
 *   Sollicite l'autorisation d'accéder à l'appareil photo du smartphone, ouvre la caméra native,
 *   permet à l'utilisateur de photographier son article puis de le rogner au format carré (1:1)
 *   avec un taux de compression optimisé (0.6).
 *
 * RÔLE DANS L'APPLICATION :
 *   Permet à l'utilisateur de prendre directement en photo un produit dans un rayon ou sur sa table de cuisine.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Caméra système suivie de l'interface de recadrage carré, ou alerte si permission refusée.
 *
 * @returns L'URI locale de la photo prise, ou null en cas d'annulation ou refus de permission.
 */
export async function takePhotoWithCamera(): Promise<string | null> {
  try {
    // 1. Demande de permission pour l'appareil photo
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      // Sur Android/iOS, informe l'utilisateur pourquoi l'accès caméra est requis
      if (Platform.OS !== 'web') {
        Alert.alert(
          'Appareil photo',
          'L\'accès à l\'appareil photo est nécessaire pour photographier vos produits.'
        );
      }
      return null;
    }

    // 2. Déclenchement de la caméra native
    const res = await ImagePicker.launchCameraAsync({
      // Limite aux images fixes (pas de vidéo)
      mediaTypes: ['images'],
      // Active l'écran de recadrage juste après la prise de vue
      allowsEditing: true,
      // Force le ratio carré 1:1 adapté aux vignettes produits
      aspect: [1, 1],
      // Compresse à 60 % pour limiter la taille stockée en base locale
      quality: 0.6,
    });

    // Retourne null si l'utilisateur a annulé ou si aucun fichier n'est présent
    if (res.canceled || !res.assets?.length) return null;
    // Renvoie l'URI locale de la photo capturée et recadrée
    return res.assets[0].uri;
  } catch (err) {
    // Trace console discrète si la caméra est indisponible (ex: simulateur)
    console.warn('[photos] Erreur lors de la capture photo par caméra :', err);
    return null;
  }
}

/**
 * MISSION DE LA FONCTION : pickPhotoFromGallery
 *   Sollicite l'autorisation d'accéder à la médiathèque/galerie d'images, ouvre le sélecteur d'albums
 *   et permet de rogner la photo choisie au format carré (1:1).
 *
 * RÔLE DANS L'APPLICATION :
 *   Permet de sélectionner une photo de produit existante déjà enregistrée dans la mémoire de l'appareil.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Sélecteur d'albums du téléphone suivi de l'outil de recadrage carré, ou alerte si permission refusée.
 *
 * @returns L'URI locale de la photo choisie, ou null en cas d'annulation ou refus de permission.
 */
export async function pickPhotoFromGallery(): Promise<string | null> {
  try {
    // 1. Demande de permission pour la médiathèque
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      // Sur mobile, prévient que l'accès aux albums est nécessaire
      if (Platform.OS !== 'web') {
        Alert.alert(
          'Galerie photos',
          'L\'accès à vos photos est nécessaire pour choisir une image de produit.'
        );
      }
      return null;
    }

    // 2. Ouverture de la galerie
    const res = await ImagePicker.launchImageLibraryAsync({
      // Autorise uniquement la sélection d'images
      mediaTypes: ['images'],
      // Ouvre l'éditeur de rognage après sélection
      allowsEditing: true,
      // Ratio carré 1:1 homogène dans toute l'application
      aspect: [1, 1],
      // Compression à 60 % pour un chargement fluide
      quality: 0.6,
    });

    // Annulation utilisateur ou sélection vide
    if (res.canceled || !res.assets?.length) return null;
    // URI de l'image sélectionnée
    return res.assets[0].uri;
  } catch (err) {
    // Trace console en cas d'erreur système
    console.warn('[photos] Erreur lors de la sélection depuis la galerie :', err);
    return null;
  }
}

/**
 * MISSION DE LA FONCTION : pickPhoto
 *   Fonction universelle de sélection d'image avec choix de source ('camera' ou 'gallery').
 *   Par défaut, bascule sur la galerie pour assurer une rétro-compatibilité 100% transparente.
 *
 * RÔLE DANS L'APPLICATION :
 *   Point d'entrée unique utilisé par les formulaires produits pour récupérer une photo.
 *
 * CE QUI EST AFFICHÉ À L'ÉCRAN :
 *   Déclenche soit la caméra, soit la galerie selon le bouton pressé par l'utilisateur.
 *
 * @param source 'camera' pour utiliser l'appareil photo, 'gallery' pour ouvrir les albums (défaut)
 */
export async function pickPhoto(source: 'camera' | 'gallery' = 'gallery'): Promise<string | null> {
  // Oriente vers la caméra si explicitement demandé
  if (source === 'camera') {
    return takePhotoWithCamera();
  }
  // Sinon ouvre la galerie d'images par défaut
  return pickPhotoFromGallery();
}
