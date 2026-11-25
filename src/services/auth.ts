import { API_BASE_URL } from '@/services/api';

const REQUEST_TIMEOUT_MS = 10000;

export type AuthenticatedUser = {
  id: number;
  nome: string;
  email: string;
  tipo: string;
};

export type AuthSessionResponse = {
  accessToken: string;
  refreshToken: string;
  usuario: AuthenticatedUser;
};

export type UpdatedUserResponse = {
  id: number;
  nome: string;
  email: string;
  tipo: string;
  cidadePreferida?: string | null;
  interesses?: string[];
  fotoPerfilUrl?: string | null;
};

export class ApiRequestError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH';
  body?: Record<string, unknown>;
  accessToken?: string;
};

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (options.body) {
    headers['Content-Type'] = 'application/json';
  }

  if (options.accessToken) {
    headers.Authorization = `Bearer ${options.accessToken}`;
  }

  try {
    const cleanUrl = `${API_BASE_URL.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
    const response = await fetch(cleanUrl, {
      method: options.method ?? 'GET',
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });

    const rawResponse = await response.text();
    let data: any = null;

    if (rawResponse) {
      try {
        data = JSON.parse(rawResponse);
      } catch {
        data = rawResponse;
      }
    }

    if (!response.ok) {
      const backendMessage = data && typeof data === 'object' ? data.message : null;
      const message = Array.isArray(backendMessage)
        ? backendMessage.join('\n')
        : typeof backendMessage === 'string'
          ? backendMessage
          : typeof data === 'string' && data.trim()
            ? data
            : `A API retornou um erro (${response.status}).`;

      throw new ApiRequestError(message, response.status);
    }

    return data as T;
  } catch (error) {
    if (error instanceof ApiRequestError) {
      throw error;
    }

    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('A conexão demorou demais. Verifique a API e tente novamente.');
    }

    throw new Error('Não foi possível conectar à API. Verifique o endereço e se o servidor está ativo.');
  } finally {
    clearTimeout(timeoutId);
  }
}

export function loginUser(email: string, senha: string): Promise<AuthSessionResponse> {
  return request<AuthSessionResponse>('/auth/login', {
    method: 'POST',
    body: { email, senha },
  });
}

export function registerUser(
  nome: string,
  email: string,
  senha: string,
): Promise<AuthSessionResponse> {
  return request<AuthSessionResponse>('/auth/register', {
    method: 'POST',
    body: { nome, email, senha },
  });
}

export function refreshAuthSession(refreshToken: string): Promise<AuthSessionResponse> {
  return request<AuthSessionResponse>('/auth/refresh', {
    method: 'POST',
    body: { refreshToken },
  });
}

export function updateProfile(
  id: number,
  accessToken: string,
  data: { nome: string; email: string },
): Promise<UpdatedUserResponse> {
  return request<UpdatedUserResponse>(`/usuarios/${id}`, {
    method: 'PATCH',
    accessToken,
    body: data,
  });
}

export function updatePassword(
  accessToken: string,
  data: { senhaAtual: string; novaSenha: string },
): Promise<{ mensagem: string }> {
  return request<{ mensagem: string }>('/usuarios/me/senha', {
    method: 'PATCH',
    accessToken,
    body: data,
  });
}

export type RecoverPasswordResponse = {
  mensagem: string;
  email: string;
  token?: string;
};

export function recoverPassword(email: string): Promise<RecoverPasswordResponse> {
  return request<RecoverPasswordResponse>('/auth/recuperar-senha', {
    method: 'POST',
    body: { email },
  });
}

export function resetPassword(
  token: string,
  novaSenha: string,
): Promise<{ mensagem: string }> {
  return request<{ mensagem: string }>('/auth/redefinir-senha', {
    method: 'POST',
    body: { token, novaSenha },
  });
}
