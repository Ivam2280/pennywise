import { initializeApp } from '@firebase/app'
import {
  createUserWithEmailAndPassword, EmailAuthProvider, getAuth, GoogleAuthProvider, linkWithCredential, linkWithPopup,
  onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signOut,
} from '@firebase/auth'

const project = import.meta.env.MODE === 'pages' ? null : {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

const auth = project && Object.values(project).every(Boolean) ? getAuth(initializeApp(project)) : null
if (auth) auth.languageCode = 'ru'

function configuredAuth() {
  if (auth) return auth
  throw Object.assign(new Error('Firebase is not configured'), { code: 'auth/not-configured' })
}

export const observeUser = fn => auth ? onAuthStateChanged(auth, fn) : undefined
export const enter = (email, password) => signInWithEmailAndPassword(configuredAuth(), email, password)
export const register = (email, password) => createUserWithEmailAndPassword(configuredAuth(), email, password)
export function enterWithGoogle(language, user) {
  const client = configuredAuth()
  client.languageCode = language
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  return user ? linkWithPopup(user, provider) : signInWithPopup(client, provider)
}
export async function requestPasswordReset(email, language) {
  const client = configuredAuth()
  client.languageCode = language
  try {
    await sendPasswordResetEmail(client, email)
  } catch (error) {
    if (error.code !== 'auth/user-not-found') throw error
  }
}
export const setPassword = (user, password) => linkWithCredential(user, EmailAuthProvider.credential(user.email, password))
export const leave = () => signOut(configuredAuth())

export function authError(error) {
  const messages = {
    'auth/not-configured': import.meta.env.MODE === 'pages' ? 'В демоверсии GitHub Pages вход недоступен.' : 'Вход недоступен. Проверьте настройки Firebase.',
    'auth/invalid-email': 'Проверьте адрес электронной почты.',
    'auth/invalid-credential': 'Неверная почта или пароль.',
    'auth/wrong-password': 'Неверная почта или пароль.',
    'auth/user-not-found': 'Неверная почта или пароль.',
    'auth/user-disabled': 'Неверная почта или пароль.',
    'auth/email-already-in-use': 'Войдите с этой почтой или восстановите пароль.',
    'auth/account-exists-with-different-credential': 'Войдите по почте и паролю, затем привяжите Google в аккаунте.',
    'auth/credential-already-in-use': 'Этот аккаунт Google уже привязан к другому аккаунту Pennywise.',
    'auth/weak-password': 'Попробуйте более надёжный пароль.',
    'auth/password-does-not-meet-requirements': 'Попробуйте более надёжный пароль.',
    'auth/requires-recent-login': 'Восстановите пароль через письмо на свою почту.',
    'auth/too-many-requests': 'Слишком много попыток. Попробуйте позже.',
    'auth/operation-not-allowed': 'Этот способ входа пока недоступен.',
    'auth/popup-blocked': 'Разрешите всплывающие окна для Pennywise и попробуйте снова.',
    'auth/unauthorized-domain': 'Вход через Google недоступен на этом адресе.',
    'auth/network-request-failed': 'Ошибка подключения. Попробуйте ещё раз.',
  }
  return messages[error.code] ?? 'Не удалось выполнить действие. Попробуйте ещё раз.'
}
