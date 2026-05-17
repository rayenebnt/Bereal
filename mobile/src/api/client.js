import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

const DEFAULT_URL = 'http://10.0.2.2:4000';
export const API_URL =
  (Constants?.expoConfig?.extra?.apiUrl) ||
  (Constants?.manifest?.extra?.apiUrl) ||
  DEFAULT_URL;

const TOKEN_KEY = 'snapshoot.token';
const USER_KEY = 'snapshoot.user';

export async function setSession(token, user) {
  await AsyncStorage.setItem(TOKEN_KEY, token);
  await AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
}

export async function clearSession() {
  await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
}

export async function getToken() {
  return AsyncStorage.getItem(TOKEN_KEY);
}

export async function getStoredUser() {
  const raw = await AsyncStorage.getItem(USER_KEY);
  return raw ? JSON.parse(raw) : null;
}

export function mediaUrl(path) {
  if (!path) return null;
  if (path.startsWith('http')) return path;
  return `${API_URL}${path}`;
}

async function request(method, path, { body, isForm } = {}) {
  const token = await getToken();
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (isForm) {
    payload = body;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  const res = await fetch(`${API_URL}${path}`, { method, headers, body: payload });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }
  if (!res.ok) {
    const message = (data && data.error) || `HTTP ${res.status}`;
    const err = new Error(message);
    err.status = res.status;
    err.body = data;
    throw err;
  }
  return data;
}

export const api = {
  // auth
  register: (payload) => request('POST', '/api/users/register', { body: payload }),
  login: (payload) => request('POST', '/api/users/login', { body: payload }),
  me: () => request('GET', '/api/users/me'),

  // users
  listUsers: (q) => request('GET', `/api/users${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  searchUser: (params) => {
    const qs = new URLSearchParams(params).toString();
    return request('GET', `/api/users/search?${qs}`);
  },
  updateUser: (id, payload) => request('PUT', `/api/users/${id}`, { body: payload }),
  deleteUser: (id) => request('DELETE', `/api/users/${id}`),

  // friends
  friends: () => request('GET', '/api/friends'),
  pending: () => request('GET', '/api/friends/pending'),
  sendFriendRequest: (userId) => request('POST', '/api/friends/requests', { body: { userId } }),
  respondFriend: (id, action) => request('POST', `/api/friends/requests/${id}/respond`, { body: { action } }),
  removeFriend: (userId) => request('DELETE', `/api/friends/${userId}`),

  // messages
  conversations: () => request('GET', '/api/messages/conversations'),
  conversationMessages: (id) => request('GET', `/api/messages/conversations/${id}/messages`),
  createGroup: (name, participantIds) =>
    request('POST', '/api/messages/conversations', { body: { name, participantIds } }),
  sendInConversation: (id, formData) =>
    request('POST', `/api/messages/conversations/${id}/messages`, { body: formData, isForm: true }),
  sendDirect: (formData) => request('POST', '/api/messages/direct', { body: formData, isForm: true }),
  broadcast: (formData) => request('POST', '/api/messages/broadcast', { body: formData, isForm: true }),

  // stories
  createStory: (formData) => request('POST', '/api/stories', { body: formData, isForm: true }),
  nearbyStories: (lat, lng, radius = 10) =>
    request('GET', `/api/stories/nearby?latitude=${lat}&longitude=${lng}&radius=${radius}`),
  myStories: () => request('GET', '/api/stories/me'),
  deleteStory: (id) => request('DELETE', `/api/stories/${id}`),
};
