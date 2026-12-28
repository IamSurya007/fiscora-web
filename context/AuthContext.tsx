'use client';

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  ReactNode,
} from 'react';
import {
  User,
  onAuthStateChanged,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { auth } from '@/lib/firebase';
import api from '@/lib/api';
import { forgetCategories } from '@/lib/categories';
import { clearSessionCookie, setSessionCookie, setSignedOutReason } from '@/lib/session';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  /**
   * After sign-in, sync user profile to the NestJS backend.
   */
  const syncUserToBackend = useCallback(async (firebaseUser: User) => {
    try {
      await api.post('/users/me', {
        name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'User',
        email: firebaseUser.email,
        photoUrl: firebaseUser.photoURL,
      });
    } catch (error) {
      // Non-fatal: user may already exist (409 Conflict is OK), or backend may be down
      console.warn('[Auth] Could not sync user to backend:', error);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      // Update the proxy's session cookie before publishing the user, so any
      // navigation triggered by the new state already carries it.
      if (firebaseUser) setSessionCookie();
      else {
        clearSessionCookie();
        forgetCategories();
      }

      setUser(firebaseUser);
      setLoading(false);

      if (firebaseUser) {
        // Sync profile after every fresh sign-in
        await syncUserToBackend(firebaseUser);
      }
    });

    return () => unsubscribe();
  }, [syncUserToBackend]);

  const signOut = useCallback(async () => {
    setSignedOutReason('signed-out');
    // Leave at once; Firebase only has to clear its local session.
    clearSessionCookie();
    forgetCategories();
    setUser(null);
    await firebaseSignOut(auth);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
