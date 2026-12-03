/**
 * FICHIER : src/utils/speechRecognition.ts
 * MODULE : Passerelle Multi-Plateforme de Reconnaissance Vocale (Android / iOS / Web)
 *
 * MISSION DU FICHIER :
 *   Fournir une API unifiée et sécurisée de reconnaissance vocale (Speech-to-Text) :
 *   1. Sur téléphone Android / iOS (Development Build / Standalone) : utilise le module natif
 *      `expo-speech-recognition`, demande explicitement les permissions microphone & reconnaissance vocale,
 *      résout la meilleure locale supportée (FR, EN, AR tunisien/standard), diffuse les transcriptions en direct
 *      et gère proprement l'arrêt/erreur.
 *   2. Sur navigateur Web : pilote la Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`)
 *      avec accumulation complète des segments et repli automatique de locale arabe si `ar-TN` n'est pas supporté.
 *   3. Dans un conteneur sans module natif compilé (ex. Expo Go standard) : ne provoque aucun crash au démarrage
 *      (`requireOptionalNativeModule`) et signale explicitement l'indisponibilité du moteur natif au lieu de simuler.
 */

import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
import type { Langue } from './languageStorage';

export type VoiceLangPref = 'auto' | Langue;

export type SpeechErrorKind =
  | 'not-allowed'
  | 'no-speech'
  | 'audio-capture'
  | 'language-not-supported'
  | 'network'
  | 'unavailable'
  | 'aborted'
  | 'unknown';

export interface SpeechSessionCallbacks {
  onStart?: () => void;
  onResult: (transcript: string, isFinal: boolean) => void;
  onEnd?: () => void;
  onError: (kind: SpeechErrorKind, rawMessage?: string) => void;
}

export interface SpeechSessionController {
  stop: () => void;
  abort: () => void;
}

type NativeSpeechModuleLike = {
  requestPermissionsAsync: () => Promise<{ granted: boolean; status?: string; canAskAgain?: boolean; restricted?: boolean }>;
  isRecognitionAvailable?: () => boolean;
  getSupportedLocales?: () => Promise<{ locales: string[]; installedLocales: string[] }>;
  start: (options: {
    lang?: string;
    interimResults?: boolean;
    maxAlternatives?: number;
    continuous?: boolean;
  }) => void;
  stop: () => void;
  abort?: () => void;
  addListener: (eventName: string, listener: (event: any) => void) => { remove: () => void };
};

let cachedNativeSpeech: NativeSpeechModuleLike | null | undefined;

/**
 * Résout de façon sûre le module natif `ExpoSpeechRecognition` sans lever d'exception dans Expo Go.
 */
export function getOptionalNativeSpeechModule(): NativeSpeechModuleLike | null {
  if (Platform.OS === 'web') return null;
  if (cachedNativeSpeech !== undefined) return cachedNativeSpeech;
  try {
    const rawOptional = requireOptionalNativeModule('ExpoSpeechRecognition');
    if (!rawOptional) {
      cachedNativeSpeech = null;
      return null;
    }
    // Le module natif est bien compilé dans le binaire : on peut charger le wrapper officiel en toute sécurité
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const pkg = require('expo-speech-recognition');
    cachedNativeSpeech = (pkg?.ExpoSpeechRecognitionModule as NativeSpeechModuleLike) || (rawOptional as NativeSpeechModuleLike);
    return cachedNativeSpeech;
  } catch {
    cachedNativeSpeech = null;
    return null;
  }
}

/**
 * Calcule la liste ordonnée des codes BCP-47 préférés selon la plateforme et la langue choisie.
 */
export function getPreferredSpeechLocales(pref: VoiceLangPref, uiLang: Langue): string[] {
  const effective: Langue = pref === 'auto' ? uiLang : pref;
  if (effective === 'fr') return ['fr-FR', 'fr'];
  if (effective === 'en') return ['en-US', 'en-GB', 'en'];
  // iOS SFSpeechRecognizer supporte ar-SA mais pas toujours ar-TN ; Android et Chrome acceptent ar-TN / ar-SA
  if (Platform.OS === 'ios') {
    return ['ar-SA', 'ar-AE', 'ar-EG', 'ar-TN', 'ar'];
  }
  return ['ar-TN', 'ar-SA', 'ar-EG', 'ar'];
}

function mapSpeechErrorKind(rawCode: unknown): SpeechErrorKind {
  const code = String(rawCode || '').toLowerCase();
  if (code === 'not-allowed' || code === 'permission-denied') return 'not-allowed';
  if (code === 'no-speech' || code === 'speech-timeout') return 'no-speech';
  if (code === 'audio-capture') return 'audio-capture';
  if (code === 'language-not-supported') return 'language-not-supported';
  if (code === 'network') return 'network';
  if (code === 'service-not-allowed' || code === 'recognizer-busy' || code === 'busy') return 'unavailable';
  if (code === 'aborted' || code === 'interrupted') return 'aborted';
  return 'unknown';
}

/**
 * Indique si une capture vocale réelle est techniquement disponible sur l'appareil courant.
 */
export function isRealSpeechRecognitionAvailable(): boolean {
  if (Platform.OS === 'web') {
    return (
      typeof window !== 'undefined' &&
      Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition)
    );
  }
  const nativeMod = getOptionalNativeSpeechModule();
  if (!nativeMod) return false;
  if (typeof nativeMod.isRecognitionAvailable === 'function') {
    try {
      return Boolean(nativeMod.isRecognitionAvailable());
    } catch {
      return false;
    }
  }
  return true;
}

/**
 * Démarre une session réelle de reconnaissance vocale (Android/iOS natif ou Web Speech API).
 * Gère les permissions OS, les locales supportées et le nettoyage complet des écouteurs.
 */
export async function startRealSpeechRecognition(
  pref: VoiceLangPref,
  uiLang: Langue,
  callbacks: SpeechSessionCallbacks
): Promise<SpeechSessionController | null> {
  const candidateLocales = getPreferredSpeechLocales(pref, uiLang);

  // ------------------------------------------------------------------
  // BRANCHE 1 : NAVIGATEUR WEB (Web Speech API)
  // ------------------------------------------------------------------
  if (Platform.OS === 'web') {
    const SpeechRecCtor =
      typeof window !== 'undefined' &&
      ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

    if (!SpeechRecCtor) {
      callbacks.onError('unavailable');
      return null;
    }

    let recognition: any = null;
    let stoppedManually = false;
    let localeIdx = 0;

    const launchWebAttempt = (langTag: string) => {
      recognition = new SpeechRecCtor();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognition.lang = langTag;

      recognition.onstart = () => {
        callbacks.onStart?.();
      };

      recognition.onresult = (event: any) => {
        let fullText = '';
        let anyFinal = false;
        const total = event?.results?.length ?? 0;
        for (let i = 0; i < total; i++) {
          const item = event.results[i];
          const seg = item?.[0]?.transcript;
          if (seg) fullText += (fullText ? ' ' : '') + String(seg).trim();
          if (item?.isFinal) anyFinal = true;
        }
        if (fullText) {
          callbacks.onResult(fullText, anyFinal);
        }
      };

      recognition.onerror = (event: any) => {
        const kind = mapSpeechErrorKind(event?.error);
        if (kind === 'language-not-supported' && localeIdx + 1 < candidateLocales.length && !stoppedManually) {
          localeIdx += 1;
          try {
            recognition?.abort?.();
          } catch {}
          launchWebAttempt(candidateLocales[localeIdx]);
          return;
        }
        if (kind === 'aborted' && stoppedManually) {
          callbacks.onEnd?.();
          return;
        }
        callbacks.onError(kind, event?.message);
      };

      recognition.onend = () => {
        callbacks.onEnd?.();
      };

      recognition.start();
    };

    try {
      launchWebAttempt(candidateLocales[0]);
      return {
        stop: () => {
          stoppedManually = true;
          try {
            recognition?.stop?.();
          } catch {}
        },
        abort: () => {
          stoppedManually = true;
          try {
            recognition?.abort?.();
          } catch {}
        },
      };
    } catch (e: any) {
      callbacks.onError('unknown', e?.message);
      return null;
    }
  }

  // ------------------------------------------------------------------
  // BRANCHE 2 : ANDROID & iOS NATIFS (`expo-speech-recognition`)
  // ------------------------------------------------------------------
  const nativeMod = getOptionalNativeSpeechModule();
  if (!nativeMod) {
    callbacks.onError('unavailable', 'NATIVE_MODULE_MISSING');
    return null;
  }

  try {
    const perm = await nativeMod.requestPermissionsAsync();
    if (!perm?.granted) {
      callbacks.onError('not-allowed');
      return null;
    }
  } catch (e: any) {
    callbacks.onError('not-allowed', e?.message);
    return null;
  }

  if (typeof nativeMod.isRecognitionAvailable === 'function') {
    try {
      if (!nativeMod.isRecognitionAvailable()) {
        callbacks.onError('unavailable');
        return null;
      }
    } catch {}
  }

  // Choisit une locale effectivement installée/supportée sur l'appareil (ex: iOS ar-SA vs Android ar-TN)
  let chosenLocale = candidateLocales[0];
  if (typeof nativeMod.getSupportedLocales === 'function') {
    try {
      const info = await nativeMod.getSupportedLocales();
      const allSupported = [...(info?.installedLocales || []), ...(info?.locales || [])];
      if (allSupported.length > 0) {
        const lowerMap = new Map<string, string>();
        for (const loc of allSupported) {
          lowerMap.set(loc.toLowerCase(), loc);
        }
        const matched = candidateLocales.find((c) => lowerMap.has(c.toLowerCase()));
        if (matched) {
          chosenLocale = lowerMap.get(matched.toLowerCase()) || matched;
        } else {
          const prefix = candidateLocales[0].split('-')[0].toLowerCase();
          const anySameLang = allSupported.find((loc) => loc.toLowerCase().startsWith(prefix));
          if (anySameLang) chosenLocale = anySameLang;
        }
      }
    } catch {}
  }

  let cleaned = false;
  let stoppedManually = false;
  const subscriptions: Array<{ remove: () => void }> = [];

  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    while (subscriptions.length > 0) {
      const sub = subscriptions.pop();
      try {
        sub?.remove();
      } catch {}
    }
  };

  subscriptions.push(
    nativeMod.addListener('start', () => {
      callbacks.onStart?.();
    })
  );

  subscriptions.push(
    nativeMod.addListener('result', (event: any) => {
      const spoken = event?.results?.[0]?.transcript;
      if (typeof spoken === 'string' && spoken.trim().length > 0) {
        callbacks.onResult(spoken.trim(), Boolean(event?.isFinal));
      }
    })
  );

  subscriptions.push(
    nativeMod.addListener('nomatch', () => {
      cleanup();
      callbacks.onError('no-speech');
    })
  );

  subscriptions.push(
    nativeMod.addListener('error', (event: any) => {
      const kind = mapSpeechErrorKind(event?.error);
      cleanup();
      if (kind === 'aborted' && stoppedManually) {
        callbacks.onEnd?.();
        return;
      }
      callbacks.onError(kind, event?.message);
    })
  );

  subscriptions.push(
    nativeMod.addListener('end', () => {
      cleanup();
      callbacks.onEnd?.();
    })
  );

  try {
    nativeMod.start({
      lang: chosenLocale,
      interimResults: true,
      maxAlternatives: 1,
      continuous: false,
    });
  } catch (e: any) {
    cleanup();
    callbacks.onError('unknown', e?.message);
    return null;
  }

  return {
    stop: () => {
      stoppedManually = true;
      try {
        nativeMod.stop();
      } catch {}
    },
    abort: () => {
      stoppedManually = true;
      try {
        if (typeof nativeMod.abort === 'function') nativeMod.abort();
        else nativeMod.stop();
      } catch {}
      cleanup();
    },
  };
}
