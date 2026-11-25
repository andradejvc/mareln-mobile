import AsyncStorage from '@react-native-async-storage/async-storage';

const KEYS = {
  user: '@mareln:user',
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

export type StoredNotification = {
  id: number;
  title: string;
  message: string;
  date: string;
  read: boolean;
};

export async function readUser(): Promise<StoredUser | null> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.user);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<StoredUser>;
    const isValidSession =
      Number.isInteger(parsed.id) &&
      typeof parsed.name === 'string' &&
      typeof parsed.email === 'string' &&
      typeof parsed.tipo === 'string' &&
      typeof parsed.accessToken === 'string' &&
      parsed.accessToken.length > 0 &&
      typeof parsed.refreshToken === 'string' &&
      parsed.refreshToken.length > 0;

    if (!isValidSession) {
      await AsyncStorage.removeItem(KEYS.user);
      return null;
    }

    return parsed as StoredUser;
  } catch {
    await AsyncStorage.removeItem(KEYS.user).catch(() => undefined);
    return null;
  }
}

export async function writeUser(user: StoredUser | null): Promise<void> {
  if (!user) {
    await AsyncStorage.removeItem(KEYS.user);
    return;
  }

  await AsyncStorage.setItem(KEYS.user, JSON.stringify(user));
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
    // Retorna notificações padrão quando não há dados válidos salvos.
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

export async function writeNotifications(notifications: StoredNotification[]): Promise<void> {
  await AsyncStorage.setItem(KEYS.notifications, JSON.stringify(notifications));
}

export async function readThemePreference(): Promise<'light' | 'dark' | null> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.theme);
    return raw === 'dark' || raw === 'light' ? raw : null;
  } catch {
    return null;
  }
}

export async function writeThemePreference(mode: 'light' | 'dark'): Promise<void> {
  await AsyncStorage.setItem(KEYS.theme, mode);
}
