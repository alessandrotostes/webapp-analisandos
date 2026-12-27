import { useEffect, useState } from "react";
import {
  GoogleAuthProvider,
  browserLocalPersistence,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import { auth } from "../config/firebase-config";
import { isE2EMockEnabled } from "../services/firebase/e2eMock";

const AUTHORIZED_EMAIL = "tauanapavanelli@gmail.com";

export function useAppAuth(params: {
  onError: (msg: string) => void;
  onLogoutSuccess: () => void;
}) {
  const [user, setUser] = useState<User | null>(() =>
    isE2EMockEnabled()
      ? ({ uid: "e2e-user", email: AUTHORIZED_EMAIL, displayName: "Teste E2E" } as User)
      : null
  );
  const [googleAccessToken, setGoogleAccessToken] = useState<string | null>(
    () => localStorage.getItem("google_access_token")
  );
  const [checkingAuth, setCheckingAuth] = useState(() => !isE2EMockEnabled());

  useEffect(() => {
    if (isE2EMockEnabled()) return;
    setPersistence(auth, browserLocalPersistence).catch(console.error);

    const unsubscribe = onAuthStateChanged(auth, (usr) => {
      if (usr && usr.email !== AUTHORIZED_EMAIL) {
        signOut(auth);
        setUser(null);
        localStorage.removeItem("google_access_token");
        setGoogleAccessToken(null);
        setCheckingAuth(false);
        return;
      }

      setUser(usr);
      setCheckingAuth(false);
      if (!usr) {
        localStorage.removeItem("google_access_token");
        setGoogleAccessToken(null);
      }
    });
    return unsubscribe;
  }, []);

  const handleLoginWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    provider.addScope("https://www.googleapis.com/auth/calendar.events");

    try {
      await setPersistence(auth, browserLocalPersistence);
      const result = await signInWithPopup(auth, provider);

      if (result.user.email !== AUTHORIZED_EMAIL) {
        await signOut(auth);
        params.onError("Acesso negado. Usuário não autorizado.");
        return;
      }

      const credential = GoogleAuthProvider.credentialFromResult(result);
      const token = credential?.accessToken;
      if (token) {
        localStorage.setItem("google_access_token", token);
        setGoogleAccessToken(token);
      }
    } catch (err: any) {
      params.onError("Erro ao fazer login com o Google: " + err.message);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      localStorage.removeItem("google_access_token");
      setGoogleAccessToken(null);
      params.onLogoutSuccess();
    } catch (err: any) {
      params.onError("Erro ao efetuar logout: " + err.message);
    }
  };

  return {
    user,
    googleAccessToken,
    setGoogleAccessToken,
    checkingAuth,
    handleLoginWithGoogle,
    handleLogout,
  };
}
