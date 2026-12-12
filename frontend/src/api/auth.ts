import { apiClient } from "./client";

export interface TokenResponse {
  access_token: string;
  token_type: string;
  must_change_password: boolean;
}

export interface UserResponse {
  id: number;
  username: string;
  is_admin: boolean;
  is_active: boolean;
  must_change_password: boolean;
  created_at: string;
  last_login_at: string | null;
}

/** Returned once, when an account is created or its password is reset. */
export interface UserWithTemporaryPassword extends UserResponse {
  temporary_password: string;
}

export interface FavoritesResponse {
  favorites: string[];
}

export const authApi = {
  login: (username: string, password: string) =>
    apiClient.post<TokenResponse>("/auth/login", { username, password }),

  changePassword: (current_password: string, new_password: string) =>
    apiClient.post<TokenResponse>("/auth/change-password", {
      current_password,
      new_password,
    }),

  me: () => apiClient.get<UserResponse>("/auth/me"),

  getFavorites: () => apiClient.get<FavoritesResponse>("/auth/favorites"),

  setFavorites: (favorites: string[]) =>
    apiClient.put<FavoritesResponse>("/auth/favorites", { favorites }),
};

export const adminApi = {
  listUsers: () => apiClient.get<UserResponse[]>("/admin/users"),

  createUser: (username: string, is_admin: boolean) =>
    apiClient.post<UserWithTemporaryPassword>("/admin/users", { username, is_admin }),

  updateUser: (id: number, data: { username?: string; is_admin?: boolean; is_active?: boolean }) =>
    apiClient.patch<UserResponse>(`/admin/users/${id}`, data),

  resetPassword: (id: number) =>
    apiClient.post<UserWithTemporaryPassword>(`/admin/users/${id}/reset-password`),

  deactivateUser: (id: number) =>
    apiClient.post<UserResponse>(`/admin/users/${id}/deactivate`),

  reactivateUser: (id: number) =>
    apiClient.post<UserResponse>(`/admin/users/${id}/reactivate`),

  deleteUser: (id: number) => apiClient.delete(`/admin/users/${id}`),
};
