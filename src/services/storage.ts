
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEYS = {
  session: '@mareln:session',
  favorites: '@mareln:favorites',
  confirmedEvents: '@mareln:confirmed_events',
  theme: '@mareln:theme',
  notifications: '@mareln:notifications',
} as const;

export type StoredUser = {
  id: number;
  name: string;
  email: string;
  tipo: string;
  accessToken: string;
  refreshToken: string;
};

export type StoredSession = {
  accessToken: string;
  refreshToken: string;
  user: StoredUser;
};

export type StoredNotification = {
  id: number;
  title: string;
  message: string;
  date: string;
  read: boolean;
};

export async function readSession(): Promise<StoredSession | null> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.session);

    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    const user = parsed.user;

    const isValid =
      typeof parsed.accessToken === 'string' &&
      parsed.accessToken.length > 0 &&
      typeof parsed.refreshToken === 'string' &&
      parsed.refreshToken.length > 0 &&
      !!user &&
      Number.isInteger(user.id) &&
      typeof user.name === 'string' &&
      typeof user.email === 'string' &&
      typeof user.tipo === 'string';

    if (!isValid) {
      await AsyncStorage.removeItem(KEYS.session);
      return null;
    }

    return parsed as StoredSession;
  } catch {
    await AsyncStorage.removeItem(KEYS.session).catch(() => undefined);
    return null;
  }
}

export async function writeSession(
  session: StoredSession | null
): Promise<void> {
  if (!session) {
    await AsyncStorage.removeItem(KEYS.session);
    return;
  }

  await AsyncStorage.setItem(KEYS.session, JSON.stringify(session));
}

export async function readFavorites(): Promise<number[]> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.favorites);
    return raw ? (JSON.parse(raw) as number[]) : [1, 3, 6];
  } catch {
    return [1, 3, 6];
  }
}

export async function writeFavorites(ids: number[]): Promise<void> {
  await AsyncStorage.setItem(KEYS.favorites, JSON.stringify(ids));
}

export async function readConfirmedEvents(): Promise<number[]> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.confirmedEvents);
    return raw ? (JSON.parse(raw) as number[]) : [1];
  } catch {
    return [1];
  }
}

export async function writeConfirmedEvents(ids: number[]): Promise<void> {
  await AsyncStorage.setItem(KEYS.confirmedEvents, JSON.stringify(ids));
}

export async function readNotifications(): Promise<StoredNotification[]> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.notifications);

    if (raw) return JSON.parse(raw) as StoredNotification[];
  } catch {
    // Utiliza as notificações padrão quando os dados salvos são inválidos.
  }

  return [
    {
      id: 1,
      title: 'Presença confirmada!',
      message: 'Sua presença no Festival de Jazz na Praia está confirmada.',
      date: 'Hoje, 10:30',
      read: false,
    },
    {
      id: 2,
      title: 'Novo evento no litoral',
      message: 'Confira as novas atrações de gastronomia e cultura em Caraguatatuba.',
      date: 'Ontem',
      read: true,
    },
  ];
}

export async function writeNotifications(
  notifications: StoredNotification[]
): Promise<void> {
  await AsyncStorage.setItem(
    KEYS.notifications,
    JSON.stringify(notifications)
  );
}

export async function readThemePreference(): Promise<'light' | 'dark' | null> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.theme);

    return raw === 'dark' || raw === 'light' ? raw : null;
  } catch {
    return null;
  }
}

export async function writeThemePreference(
  mode: 'light' | 'dark'
): Promise<void> {
  await AsyncStorage.setItem(KEYS.theme, mode);
}
