import { useState } from 'react'
import { Eye, EyeOff, LoaderCircle, LogOut } from 'lucide-react'
import { useFormat } from './locale.jsx'
import { Dialog, IconButton } from './ui.jsx'

export function Profile({ user, name, close }) {
  const { t, language } = useFormat()
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState(user?.email ?? '')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [shown, setShown] = useState(false)
  const [pending, setPending] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [linkedProvider, setLinkedProvider] = useState('')

  const busy = Boolean(pending)
  const needsPassword = mode !== 'reset'
  const newPassword = mode === 'register' || mode === 'link'
  const providers = user?.providerData?.map(item => item.providerId) ?? []
  const canSetPassword = user?.email && !providers.includes('password') && linkedProvider !== 'password'
  const canLinkGoogle = user && !providers.includes('google.com') && linkedProvider !== 'google.com'
  const showProfile = user && mode === 'login'
  const showGoogleSignIn = !user && (mode === 'login' || mode === 'register')
  const title = showProfile ? 'Аккаунт' : ({ login: 'Вход в Pennywise', register: 'Регистрация',
    reset: 'Восстановление пароля', link: 'Установить пароль' })[mode]
  const submitLabel = ({ login: 'Войти', register: 'Создать аккаунт', reset: 'Отправить письмо', link: 'Сохранить пароль' })[mode]

  function switchMode(next) {
    setMode(next)
    setPassword('')
    setConfirm('')
    setShown(false)
    setError('')
    setNotice('')
  }

  async function run(action, work) {
    setNotice('')
    setError('')
    setPending(action)
    let auth
    try {
      auth = await import('./firebase.js')
      await work(auth)
    } catch (reason) {
      if (reason.code === 'auth/popup-closed-by-user' || reason.code === 'auth/cancelled-popup-request') return
      setError(auth ? auth.authError(reason) : 'Не удалось загрузить форму входа.')
    } finally {
      setPending('')
    }
  }

  function submit(event) {
    event.preventDefault()
    if (busy) return
    if (newPassword && password !== confirm) {
      setError('Пароли не совпадают.')
      return
    }
    run('form', async auth => {
      const address = email.trim()
      if (mode === 'reset') {
        await auth.requestPasswordReset(address, language)
        setNotice('Если аккаунт с такой почтой существует, мы отправили ссылку для сброса пароля.')
        return
      }
      if (mode === 'link') {
        await auth.setPassword(user, password)
        switchMode('login')
        setLinkedProvider('password')
        setNotice('Теперь можно входить по почте и паролю.')
        return
      }
      if (showProfile) await auth.leave()
      else if (mode === 'register') await auth.register(address, password)
      else await auth.enter(address, password)
      close()
    })
  }

  function withGoogle() {
    if (busy) return
    run('google', async auth => {
      await auth.enterWithGoogle(language, user)
      if (user) {
        setLinkedProvider('google.com')
        setNotice('Аккаунт Google привязан.')
      } else close()
    })
  }

  return <Dialog title={t(title)} onClose={close} busy={busy}>
    <form className="dialog-body profile-body" onSubmit={submit}>
      {showProfile ? <div className="profile-details">
        <span className="avatar" aria-hidden="true">{(name || user.email || 'P').trim().charAt(0).toUpperCase()}</span>
        <div><strong>{name || t('Мой аккаунт')}</strong><p>{user.email}</p></div>
      </div> : <>
        {showGoogleSignIn && <div className="segmented auth-modes" aria-label={t('Действие с аккаунтом')}>
          <button type="button" aria-pressed={mode === 'login'} disabled={busy} onClick={() => switchMode('login')}>{t('Вход')}</button>
          <button type="button" aria-pressed={mode === 'register'} disabled={busy} onClick={() => switchMode('register')}>{t('Регистрация')}</button>
        </div>}
        <div className="field">
          <label htmlFor="auth-email">{t('Электронная почта')}</label>
          <input id="auth-email" name="email" type="email" autoComplete="username" maxLength={254}
            value={email} readOnly={Boolean(user)} disabled={busy} onChange={event => setEmail(event.target.value)} required />
        </div>
        {needsPassword && <div className="field">
          <label htmlFor="auth-password">{t('Пароль')}</label>
          <div className="auth-password-input">
            <input id="auth-password" name="password" type={shown ? 'text' : 'password'} autoComplete={newPassword ? 'new-password' : 'current-password'}
              minLength={newPassword ? 6 : undefined} maxLength={4096} aria-describedby={newPassword ? 'auth-password-rule' : undefined}
              value={password} disabled={busy} onChange={event => setPassword(event.target.value)} required />
            <IconButton icon={shown ? EyeOff : Eye} label={t(shown ? 'Скрыть пароль' : 'Показать пароль')}
              onClick={() => setShown(value => !value)} disabled={busy} />
          </div>
          {newPassword && <small className="auth-hint" id="auth-password-rule">{t('Не менее шести символов.')}</small>}
        </div>}
        {newPassword && <div className="field">
          <label htmlFor="auth-confirm">{t('Повторите пароль')}</label>
          <input id="auth-confirm" name="confirm" type={shown ? 'text' : 'password'} autoComplete="new-password"
            value={confirm} disabled={busy} onChange={event => setConfirm(event.target.value)} required />
        </div>}
      </>}
      {error && <p className="form-error" role="alert">{t(error)}</p>}
      {notice && <p className="auth-notice" role="status">{t(notice)}</p>}
      {showProfile && canSetPassword && <button type="button" className="button primary" disabled={busy}
        onClick={() => switchMode('link')}>{t('Установить пароль')}</button>}
      {showProfile && canLinkGoogle && <button type="button" className="button secondary" disabled={busy} onClick={withGoogle}>
        {pending === 'google' && <LoaderCircle className="spinner" size={17} aria-hidden="true" />}
        {t('Привязать Google')}
      </button>}
      <button type="submit" className={'button ' + (showProfile ? 'secondary' : 'primary')} disabled={busy}>
        {pending === 'form' ? <LoaderCircle className="spinner" size={17} aria-hidden="true" /> : showProfile ? <LogOut size={17} aria-hidden="true" /> : null}
        {t(showProfile ? 'Выйти из аккаунта' : submitLabel)}
      </button>
      {!user && mode === 'login' && <button type="button" className="text-button auth-link" disabled={busy}
        onClick={() => switchMode('reset')}>{t('Забыли пароль?')}</button>}
      {showGoogleSignIn && <div className="auth-provider">
        <button type="button" className="button secondary" disabled={busy} onClick={withGoogle}>
          {pending === 'google' && <LoaderCircle className="spinner" size={17} aria-hidden="true" />}
          {t('Войти через Google')}
        </button>
      </div>}
      {mode === 'link' && error && <button type="button" className="text-button auth-link" disabled={busy}
        onClick={() => switchMode('reset')}>{t('Восстановление пароля')}</button>}
      {(mode === 'reset' || mode === 'link') && <button type="button" className="text-button auth-link" disabled={busy}
        onClick={() => switchMode('login')}>{t(user ? 'Вернуться к аккаунту' : 'Вернуться ко входу')}</button>}
    </form>
  </Dialog>
}
