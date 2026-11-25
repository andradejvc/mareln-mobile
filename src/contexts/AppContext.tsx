
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useColorScheme } from 'react-native';

import {
  readConfirmedEvents,
  readFavorites,
  readNotifications,
  readThemePreference,
  readSession,
  writeConfirmedEvents,
  writeFavorites,
  writeNotifications,
  writeThemePreference,
  writeSession,
  type StoredSession,
  type StoredNotification,
  type StoredUser,
} from '@/services/storage';

import {
  fetchEvents,
  fetchEventById,
} from '@/services/api';

import {
  ApiRequestError,
  loginUser,
  refreshAuthSession,
  registerUser,
  updatePassword as requestPasswordUpdate,
  updateProfile as requestProfileUpdate,
  type AuthSessionResponse,
} from '../services/auth';

import {
  STATIC_FALLBACK_EVENTS,
  USE_STATIC_FALLBACK,
} from '@/data/events';

import { darkTheme, lightTheme, type AppTheme } from '@/theme';
import type { EventItem } from '@/types/event';

type AppContextValue = {
  user: StoredUser | null;
  favorites: number[];
  confirmedEvents: number[];
  notifications: StoredNotification[];
  ready: boolean;
  events: EventItem[];
  loadingEvents: boolean;
  eventsError: string | null;
  isDark: boolean;
  theme: AppTheme;
  toggleTheme: () => void;
  updateUser: (name: string, email: string) => Promise<void>;
  toggleFavorite: (id: number) => void;
  toggleConfirmedPresence: (id: number) => void;
  markNotificationAsRead: (id: number) => void;
  markAllNotificationsAsRead: () => void;
  refreshEvents: () => Promise<void>;
  getEventById: (id: number) => EventItem | undefined;
  fetchEventDetails: (id: number) => Promise<EventItem | null>;
  signIn: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  changePassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<void>;
};

const AppContext = createContext<AppContextValue | null>(null);

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AppProvider({ children }: { children: React.ReactNode }) {
  const systemColorScheme = useColorScheme();

  const [user, setUser] = useState<StoredUser | null>(null);
  const [favorites, setFavorites] = useState<number[]>([1, 3, 6]);
  const [confirmedEvents, setConfirmedEvents] = useState<number[]>([1]);
  const [notifications, setNotifications] = useState<StoredNotification[]>([]);
  const [ready, setReady] = useState(false);
  const [manualTheme, setManualTheme] = useState<'light' | 'dark' | null>(null);

  const [events, setEvents] = useState<EventItem[]>(() =>
    USE_STATIC_FALLBACK ? STATIC_FALLBACK_EVENTS : []
  );

  const [loadingEvents, setLoadingEvents] = useState(false);
  const [eventsError, setEventsError] = useState<string | null>(null);

  const isDark = useMemo(() => {
    if (manualTheme !== null) return manualTheme === 'dark';
    return systemColorScheme === 'dark';
  }, [manualTheme, systemColorScheme]);

  const theme = useMemo(
    () => (isDark ? darkTheme : lightTheme),
    [isDark]
  );

  const toggleTheme = useCallback(() => {
    const nextMode = isDark ? 'light' : 'dark';

    setManualTheme(nextMode);
    void writeThemePreference(nextMode);
  }, [isDark]);

  const refreshEvents = useCallback(async () => {
    setLoadingEvents(true);

    try {
      const data = await fetchEvents();

      if (Array.isArray(data) && data.length > 0) {
        setEvents(data);
        setEventsError(null);
      } else if (!USE_STATIC_FALLBACK) {
        setEvents([]);
      }
    } catch (error) {
      setEventsError(
        error instanceof Error
          ? error.message
          : 'Falha ao conectar com o servidor da API.'
      );

      if (!USE_STATIC_FALLBACK) {
        setEvents([]);
      }
    } finally {
      setLoadingEvents(false);
    }
  }, []);

  const getEventById = useCallback(
    (id: number): EventItem | undefined =>
      events.find((item) => item.id === id),
    [events]
  );

  const fetchEventDetails = useCallback(
    async (id: number): Promise<EventItem | null> => {
      try {
        const item = await fetchEventById(id);

        if (item) {
          setEvents((previous) => {
            const index = previous.findIndex(
              (event) => event.id === id
            );

            if (index >= 0) {
              const updated = [...previous];
              updated[index] = item;
              return updated;
            }

            return [...previous, item];
          });

          return item;
        }
      } catch {
        // Utiliza os dados já carregados quando a API não responde.
      }

      return events.find((item) => item.id === id) ?? null;
    },
    [events]
  );

  useEffect(() => {
    Promise.all([
      readSession(),
      readFavorites(),
      readConfirmedEvents(),
      readNotifications(),
      readThemePreference(),
    ])
      .then(
        ([
          savedSession,
          savedFavorites,
          savedConfirmed,
          savedNotifications,
          savedTheme,
        ]) => {
          setUser(savedSession?.user ?? null);
          setFavorites(savedFavorites);
          setConfirmedEvents(savedConfirmed);
          setNotifications(savedNotifications);

          if (savedTheme) {
            setManualTheme(savedTheme);
          }
        }
      )
      .catch(() => {
        setUser(null);
      })
      .finally(() => {
        setReady(true);
      });

    void refreshEvents();
  }, [refreshEvents]);

  const applyAuthSession = useCallback(
    async (authSession: AuthSessionResponse) => {
      const nextUser: StoredUser = {
        id: authSession.usuario.id,
        name: authSession.usuario.nome,
        email: authSession.usuario.email,
        tipo: authSession.usuario.tipo,
        accessToken: authSession.accessToken,
        refreshToken: authSession.refreshToken,
      };

      const nextSession: StoredSession = {
        accessToken: authSession.accessToken,
        refreshToken: authSession.refreshToken,
        user: nextUser,
      };

      await writeSession(nextSession);
      setUser(nextUser);
    },
    []
  );

  const clearSession = useCallback(async () => {
    await writeSession(null);
    setUser(null);
  }, []);

  const runWithAuthentication = useCallback(
    async <T,>(
      operation: (accessToken: string) => Promise<T>
    ): Promise<T> => {
      const currentUser = user ?? (await readSession())?.user;

      if (!currentUser) {
        throw new Error(
          'Sua sessão não está ativa. Entre novamente para continuar.'
        );
      }

      try {
        return await operation(currentUser.accessToken);
      } catch (error) {
        if (
          !(error instanceof ApiRequestError) ||
          error.status !== 401
        ) {
          throw error;
        }
      }

      let refreshedSession: AuthSessionResponse;

      try {
        refreshedSession = await refreshAuthSession(
          currentUser.refreshToken
        );
      } catch (error) {
        if (
          error instanceof ApiRequestError &&
          [400, 401].includes(error.status)
        ) {
          await clearSession();

          throw new Error(
            'Sua sessão expirou. Entre novamente para continuar.'
          );
        }

        throw error;
      }

      const refreshedUser: StoredUser = {
        ...currentUser,
        name: refreshedSession.usuario.nome,
        email: refreshedSession.usuario.email,
        tipo: refreshedSession.usuario.tipo,
        accessToken: refreshedSession.accessToken,
        refreshToken: refreshedSession.refreshToken,
      };

      const nextSession: StoredSession = {
        accessToken: refreshedSession.accessToken,
        refreshToken: refreshedSession.refreshToken,
        user: refreshedUser,
      };

      await writeSession(nextSession);
      setUser(refreshedUser);

      try {
        return await operation(refreshedUser.accessToken);
      } catch (error) {
        if (
          error instanceof ApiRequestError &&
          error.status === 401
        ) {
          await clearSession();

          throw new Error(
            'Sua sessão expirou. Entre novamente para continuar.'
          );
        }

        throw error;
      }
    },
    [user, clearSession]
  );

  const updateUser = useCallback(
    async (name: string, email: string) => {
      const normalizedName = name.trim();
      const normalizedEmail = email.trim().toLowerCase();

      if (!normalizedName || !normalizedEmail) {
        throw new Error('Nome e e-mail não podem ficar vazios.');
      }

      if (!EMAIL_PATTERN.test(normalizedEmail)) {
        throw new Error('Informe um endereço de e-mail válido.');
      }

      const updatedProfile = await runWithAuthentication(
        async (accessToken) => {
          const currentUser = user ?? (await readSession())?.user;

          if (!currentUser) {
            throw new Error(
              'Sua sessão não está ativa. Entre novamente.'
            );
          }

          return requestProfileUpdate(
            currentUser.id,
            accessToken,
            {
              nome: normalizedName,
              email: normalizedEmail,
            }
          );
        }
      );

      const currentSession = await readSession();

      if (!currentSession) {
        throw new Error(
          'Sua sessão não está ativa. Entre novamente.'
        );
      }

      const nextUser: StoredUser = {
        ...currentSession.user,
        name: updatedProfile.nome,
        email: updatedProfile.email,
      };

      await writeSession({
        ...currentSession,
        user: nextUser,
      });

      setUser(nextUser);
    },
    [runWithAuthentication, user]
  );

  const signIn = useCallback(
    async (email: string, password: string) => {
      const normalizedEmail = email.trim().toLowerCase();

      if (!normalizedEmail || !password) {
        throw new Error('Informe e-mail e senha.');
      }

      if (!EMAIL_PATTERN.test(normalizedEmail)) {
        throw new Error('Informe um endereço de e-mail válido.');
      }

      if (password.length < 8) {
        throw new Error(
          'A senha deve ter pelo menos 8 caracteres.'
        );
      }

      const authSession = await loginUser(
        normalizedEmail,
        password
      );

      await applyAuthSession(authSession);
    },
    [applyAuthSession]
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const normalizedName = name.trim();
      const normalizedEmail = email.trim().toLowerCase();

      if (!normalizedName || !normalizedEmail || !password) {
        throw new Error('Preencha todos os campos.');
      }

      if (!EMAIL_PATTERN.test(normalizedEmail)) {
        throw new Error('Informe um endereço de e-mail válido.');
      }

      if (password.length < 8) {
        throw new Error(
          'A senha deve ter pelo menos 8 caracteres.'
        );
      }

      const authSession = await registerUser(
        normalizedName,
        normalizedEmail,
        password
      );

      await applyAuthSession(authSession);
    },
    [applyAuthSession]
  );

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      if (!currentPassword) {
        throw new Error('Informe sua senha atual.');
      }

      if (newPassword.length < 8) {
        throw new Error(
          'A nova senha deve ter pelo menos 8 caracteres.'
        );
      }

      await runWithAuthentication((accessToken) =>
        requestPasswordUpdate(accessToken, {
          senhaAtual: currentPassword,
          novaSenha: newPassword,
        })
      );
    },
    [runWithAuthentication]
  );

  const signOut = useCallback(async () => {
    await clearSession();
  }, [clearSession]);

  const toggleFavorite = useCallback((id: number) => {
    setFavorites((current) => {
      const next = current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id];

      void writeFavorites(next);

      return next;
    });
  }, []);

  const toggleConfirmedPresence = useCallback((id: number) => {
    setConfirmedEvents((current) => {
      const next = current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id];

      void writeConfirmedEvents(next);

      return next;
    });
  }, []);

  const markNotificationAsRead = useCallback((id: number) => {
    setNotifications((current) => {
      const next = current.map((item) =>
        item.id === id ? { ...item, read: true } : item
      );

      void writeNotifications(next);

      return next;
    });
  }, []);

  const markAllNotificationsAsRead = useCallback(() => {
    setNotifications((current) => {
      const next = current.map((item) => ({
        ...item,
        read: true,
      }));

      void writeNotifications(next);

      return next;
    });
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      user,
      favorites,
      confirmedEvents,
      notifications,
      ready,
      events,
      loadingEvents,
      eventsError,
      isDark,
      theme,
      toggleTheme,
      updateUser,
      toggleFavorite,
      toggleConfirmedPresence,
      markNotificationAsRead,
      markAllNotificationsAsRead,
      refreshEvents,
      getEventById,
      fetchEventDetails,
      signIn,
      register,
      signOut,
      changePassword,
    }),
    [
      user,
      favorites,
      confirmedEvents,
      notifications,
      ready,
      events,
      loadingEvents,
      eventsError,
      isDark,
      theme,
      toggleTheme,
      updateUser,
      toggleFavorite,
      toggleConfirmedPresence,
      markNotificationAsRead,
      markAllNotificationsAsRead,
      refreshEvents,
      getEventById,
      fetchEventDetails,
      signIn,
      register,
      signOut,
      changePassword,
    ]
  );

  return (
    <AppContext.Provider value={value}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);

  if (!context) {
    throw new Error(
      'useApp precisa ser usado dentro de AppProvider.'
    );
  }

  return context;
}
