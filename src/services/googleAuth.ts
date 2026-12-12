import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import { auth } from './firebase';

export const WORKSPACE_SCOPES = ['https://www.googleapis.com/auth/documents'];

const baseProvider = new GoogleAuthProvider();
baseProvider.setCustomParameters({
  prompt: 'select_account',
});

function buildDocsProvider(emailHint?: string | null): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  for (const scope of WORKSPACE_SCOPES) {
    provider.addScope(scope);
  }
  const params: Record<string, string> = {
    prompt: 'select_account',
  };
  if (emailHint) {
    params.login_hint = emailHint;
  }
  provider.setCustomParameters(params);
  return provider;
}

// Access token Google Docs disimpan hanya di memori (tidak di localStorage/sessionStorage)
let cachedAccessToken: string | null = null;

export const initAuth = (
  onAuthChange: (state: { authReady: boolean; user: User | null; accessToken: string | null }) => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (!user) {
      cachedAccessToken = null;
      onAuthChange({ authReady: true, user: null, accessToken: null });
      return;
    }
    onAuthChange({ authReady: true, user, accessToken: cachedAccessToken });
  });
};

/**
 * Standard Google Sign-In for Firebase Auth & cross-device Cloud Sync (Desktop <-> Phone).
 * Does not force Google Docs Workspace consent upfront so login succeeds smoothly on mobile & preview browsers.
 */
export const googleSignIn = async (): Promise<{
  user: User;
  accessToken: string | null;
}> => {
  const result = await signInWithPopup(auth, baseProvider);
  return { user: result.user, accessToken: cachedAccessToken };
};

/**
 * Requests a Google OAuth token with Google Docs scope when exporting/creating a Google Doc.
 */
export const requestGoogleDocsAccessToken = async (): Promise<{
  user: User;
  accessToken: string;
}> => {
  if (cachedAccessToken && auth.currentUser) {
    return { user: auth.currentUser, accessToken: cachedAccessToken };
  }
  const docsProvider = buildDocsProvider(auth.currentUser?.email);
  const result = await signInWithPopup(auth, docsProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) {
    throw new Error(
      'Izin Google Docs belum diberikan atau tidak mengembalikan token akses. Anda tetap dapat mengunduh .DOC atau cetak PDF.'
    );
  }
  cachedAccessToken = credential.accessToken;
  return { user: result.user, accessToken: cachedAccessToken };
};

export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

export const logout = async () => {
  await auth.signOut();
  cachedAccessToken = null;
};
