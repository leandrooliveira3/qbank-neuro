
import { create } from 'zustand';
import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { supabase } from '../services/supabase';
import { UserProfile } from '../types';
import { localDB } from '../services/localDB';
import { syncEngine } from '../services/syncEngine';

interface AuthState {
  user: UserProfile | null;
  loading: boolean;
  initialized: boolean;
  login: (email: string, password: string) => Promise<{ error: any }>;
  logout: () => Promise<void>;
  checkSession: () => Promise<void>;
  updateProfile: (updates: Partial<UserProfile>) => void;
}

type CachedProfile = UserProfile & { status?: string; deleted_at?: string | null };

const isActiveProfile = (profile: CachedProfile | null | undefined): profile is CachedProfile =>
  Boolean(profile && profile.status !== 'pending' && !profile.deleted_at);

async function getCachedProfile(): Promise<CachedProfile | null> {
  const id = localStorage.getItem('neuro_last_user_id');
  const profile = id ? await localDB.get('profiles', id) : null;
  return isActiveProfile(profile) ? profile : null;
}

async function readSession() {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      supabase.auth.getSession(),
      new Promise<null>((resolve) => { timeout = setTimeout(() => resolve(null), 3000); }),
    ]);
  } finally {
    clearTimeout(timeout);
  }
}

const updateLastSeen = async (userId: string) => {
    if (!userId) return;
    try {
        const { error } = await supabase
            .from('profiles')
            .update({ last_seen: new Date().toISOString() })
            .eq('id', userId);
            
        if (error) {
            console.warn("Falha ao atualizar last_seen (Sync/Permissões):", error.message);
        }
    } catch (e) {
        // Silencioso em produção
    }
};

const syncProfileToLocalStorage = (profile: Partial<UserProfile>) => {
  if (!profile) return;
  if (profile.srs_profile) {
    localStorage.setItem('neuro_srs_profile', profile.srs_profile);
  }
  if (profile.daily_limit !== undefined && profile.daily_limit !== null) {
    localStorage.setItem('neuro_daily_limit', String(profile.daily_limit));
  }
  if (profile.priority_config) {
    localStorage.setItem('neuro_priority_config', typeof profile.priority_config === 'string' ? profile.priority_config : JSON.stringify(profile.priority_config));
  } else if (profile.hasOwnProperty('priority_config') && !profile.priority_config) {
    localStorage.removeItem('neuro_priority_config');
  }
};

if (typeof window !== 'undefined') {
  window.addEventListener('neuro_sync_completed', async () => {
    const currentUser = useAuthStore.getState().user;
    if (currentUser?.id) {
      const localProfile = await localDB.get('profiles', currentUser.id);
      if (localProfile) {
        useAuthStore.setState({ user: localProfile });
        syncProfileToLocalStorage(localProfile);
      }
    }
  });
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  loading: true,
  initialized: false,

  updateProfile: async (updates) => {
    const currentUser = get().user;
    if (currentUser) {
      const newUser = { ...currentUser, ...updates };
      set({ user: newUser });
      await localDB.put('profiles', newUser); 
      await syncEngine.enqueue('profiles', newUser);
      syncProfileToLocalStorage(newUser);
    }
  },

  login: async (email, password) => {
    set({ loading: true });
    try {
      const formattedEmail = email.trim().toLowerCase();
      
      // Fallback para login offline se o dispositivo estiver desconectado
      if (!navigator.onLine) {
        const cached = await getCachedProfile();
        const matched = cached?.email?.trim().toLowerCase() === formattedEmail ? cached : null;

        if (matched) {
          localStorage.setItem('neuro_last_user_id', matched.id);
          syncProfileToLocalStorage(matched);
          set({ user: matched, loading: false, initialized: true });
          return { error: null };
        } else {
          set({ loading: false });
          return { error: 'Sem conexão com a internet e nenhum perfil local salvo para este e-mail.' };
        }
      }

      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({ 
        email: formattedEmail, 
        password 
      });
      
      if (authError) {
        set({ loading: false });
        return { error: authError.message };
      }

      if (authData.user) {
        // Prioridade: Buscar dados frescos do servidor no Login
        let { data: profile } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', authData.user.id)
            .maybeSingle();

        // Fallback para local se offline/falha
        if (!profile) {
            profile = await localDB.get('profiles', authData.user.id);
        }

        if (profile) {
            if (profile.status === 'pending') {
                await supabase.auth.signOut();
                set({ loading: false, user: null });
                return { error: 'Sua conta aguarda aprovação do administrador.' };
            }
            if (profile.deleted_at) {
                await supabase.auth.signOut();
                set({ loading: false, user: null });
                return { error: 'Esta conta foi desativada.' };
            }
            
            const userProfile: UserProfile = { 
                id: authData.user.id, 
                email: authData.user.email!, 
                role: (profile.role as 'admin' | 'user') || 'user', 
                full_name: profile.full_name,
                avatar_url: profile.avatar_url,
                specialty: profile.specialty,
                xp: profile.xp || 0,
                level: profile.level || 1,
                rank: profile.rank || 'Estudante de Medicina',
                created_at: profile.created_at || authData.user.created_at!,
                last_daily_bonus: profile.last_daily_bonus,
                streak_count: profile.streak_count || 0,
                achievements: profile.achievements || [],
                srs_profile: profile.srs_profile || 'standard',
                daily_limit: profile.daily_limit || 0,
                priority_config: profile.priority_config || null
            };

            await localDB.put('profiles', userProfile);
            localStorage.setItem('neuro_last_user_id', userProfile.id);
            syncProfileToLocalStorage(userProfile);
            set({ user: userProfile, loading: false, initialized: true });
            
            setTimeout(() => syncEngine.startSync(true), 100);
            updateLastSeen(userProfile.id);
            return { error: null };
        }
      }

      set({ loading: false });
      return { error: 'Falha na autenticação: Perfil não encontrado.' };
    } catch (e: any) {
      set({ loading: false });
      return { error: e.message || 'Erro crítico no sistema de login.' };
    }
  },

  logout: async () => {
    const userId = get().user?.id;
    set({ loading: true });
    localStorage.removeItem('neuro_last_user_id');
    
    try {
      if (userId && navigator.onLine) {
        await syncEngine.pushLocalChanges(userId);
      }
      await supabase.auth.signOut();
    } catch (e) {
      console.warn("Logout suave:", e);
    } finally {
      const storesToClear = ['profiles', 'active_practice_sessions'];
      await localDB.clearNonFlashcardSyncQueue();
      for (const store of storesToClear) await localDB.clear(store);
      
      set({ user: null, loading: false, initialized: true });
    }
  },

  checkSession: async () => {
    try {
      const cached = await getCachedProfile();
      const session = navigator.onLine ? await readSession() : null;
      if (!session || isAuthRetryableFetchError(session.error)) {
        if (cached) syncProfileToLocalStorage(cached);
        set({ user: cached });
        return;
      }

      const sessionUser = session.data.session?.user;
      if (!sessionUser) {
        localStorage.removeItem('neuro_last_user_id');
        set({ user: null });
        return;
      }

      const { data: remoteProfile, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', sessionUser.id)
        .abortSignal(AbortSignal.timeout(3000))
        .maybeSingle();
      const localProfile = cached?.id === sessionUser.id ? cached : await localDB.get('profiles', sessionUser.id);
      const profile = remoteProfile
        ? { ...localProfile, ...remoteProfile, email: sessionUser.email ?? localProfile?.email }
        : error ? localProfile : null;

      if (!isActiveProfile(profile)) {
        localStorage.removeItem('neuro_last_user_id');
        set({ user: null });
        if (profile) void supabase.auth.signOut();
        return;
      }

      if (remoteProfile) await localDB.put('profiles', profile);
      localStorage.setItem('neuro_last_user_id', profile.id);
      syncProfileToLocalStorage(profile);
      set({ user: profile });
      if (navigator.onLine) {
        setTimeout(() => syncEngine.startSync(), 500);
        void updateLastSeen(profile.id);
      }
    } catch (error) {
      console.warn('Falha ao restaurar a sessão:', error);
      set({ user: null });
    } finally {
      set({ loading: false, initialized: true });
    }
  }
}));
