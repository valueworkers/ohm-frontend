import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { FiEye, FiEyeOff } from 'react-icons/fi'
import { useTenant } from '../tenantContext'
import {
  isTenantAuthenticated,
  saveTenantAuthSession,
  tenantLoginWithOtp,
  tenantLoginWithPassword,
  tenantRequestLoginOtp,
  tenantRequestPasswordResetOtp,
  tenantResetPassword,
  tenantSignupCustomer,
} from '../api/tenantAuth'
import { resolveCurrentTenantSlug } from '../../utils/tenantHeader'
import './Login.css'

const EMPTY_SIGNUP = {
  email: '',
  password: '',
  confirm_password: '',
  first_name: '',
  middle_name: '',
  last_name: '',
  mobile_number: '',
  city: '',
}

function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const { name: brandName } = useTenant()
  const tenantSlug = resolveCurrentTenantSlug()
  const firstFieldRef = useRef(null)

  const [method, setMethod] = useState('password')
  const [view, setView] = useState(
    location.pathname.endsWith('/signup') || location.state?.authMode === 'signup'
      ? 'signup'
      : 'login'
  )
  const [statusMessage, setStatusMessage] = useState('')
  const [isError, setIsError] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [otpSent, setOtpSent] = useState(false)
  const [forgotOtpSent, setForgotOtpSent] = useState(false)

  const [passwordForm, setPasswordForm] = useState({ email: '', password: '' })
  const [otpForm, setOtpForm] = useState({ contact: '', otp: '' })
  const [forgotForm, setForgotForm] = useState({
    username: '',
    otp: '',
    newPassword: '',
    confirmPassword: '',
  })
  const [signupForm, setSignupForm] = useState(EMPTY_SIGNUP)
  const [showLoginPassword, setShowLoginPassword] = useState(false)
  const [showSignupPassword, setShowSignupPassword] = useState(false)
  const [showSignupConfirm, setShowSignupConfirm] = useState(false)
  const [showForgotNewPassword, setShowForgotNewPassword] = useState(false)
  const [showForgotConfirmPassword, setShowForgotConfirmPassword] = useState(false)
  const [tokenValue, setTokenValue] = useState('')
  const [showTokenLogin, setShowTokenLogin] = useState(false)
  const [tokenNotice, setTokenNotice] = useState('')

  useEffect(() => {
    if (location.pathname.endsWith('/signup')) {
      setView('signup')
      return
    }
    if (location.pathname.endsWith('/login')) {
      setView((prev) => (prev === 'signup' ? 'login' : prev))
    }
  }, [location.pathname])

  useEffect(() => {
    if (isTenantAuthenticated()) {
      navigate('/', { replace: true })
    }
  }, [navigate])

  function updateSignup(key, value) {
    setSignupForm((prev) => ({ ...prev, [key]: value }))
  }

  function openSignup() {
    setView('signup')
    setStatusMessage('')
    setIsError(false)
    setShowTokenLogin(false)
    navigate('/signup', { replace: true })
  }

  function openLogin() {
    setView('login')
    setStatusMessage('')
    setIsError(false)
    setShowTokenLogin(false)
    navigate('/login', { replace: true })
  }

  function handleTokenLogin(event) {
    event.preventDefault()
    const token = tokenValue.trim()
    if (!token) {
      setTokenNotice('')
      setIsError(true)
      setStatusMessage('Enter an access token.')
      return
    }
    setIsError(false)
    setStatusMessage('')
    setTokenNotice(
      'Token login API / backend is under progress. Please use password or OTP for now.'
    )
  }

  function openForgot() {
    setView('forgot')
    setForgotOtpSent(false)
    setStatusMessage('')
    setIsError(false)
  }

  async function handlePasswordLogin(event) {
    event.preventDefault()
    setIsLoading(true)
    setIsError(false)
    setStatusMessage('')

    try {
      const result = await tenantLoginWithPassword({
        username: passwordForm.email.trim(),
        password: passwordForm.password,
      })
      saveTenantAuthSession(result)
      setStatusMessage('Signed in successfully.')
      navigate('/', { replace: true })
    } catch (error) {
      setIsError(true)
      setStatusMessage(error.message || 'Login failed. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  async function handleSendOtp(event) {
    event.preventDefault()
    const contact = otpForm.contact.trim()
    if (!contact) {
      setIsError(true)
      setStatusMessage('Enter an email or phone number to receive an OTP.')
      return
    }

    setIsLoading(true)
    setIsError(false)
    setStatusMessage('')

    try {
      await tenantRequestLoginOtp({ username: contact })
      setOtpSent(true)
      setStatusMessage(`OTP sent to ${contact}.`)
    } catch (error) {
      setIsError(true)
      setStatusMessage(error.message || 'Could not send OTP.')
    } finally {
      setIsLoading(false)
    }
  }

  async function handleVerifyOtp(event) {
    event.preventDefault()
    const username = otpForm.contact.trim()
    const otp = otpForm.otp.trim()

    if (!otp) {
      setIsError(true)
      setStatusMessage('Enter the OTP you received.')
      return
    }

    setIsLoading(true)
    setIsError(false)
    setStatusMessage('')

    try {
      const result = await tenantLoginWithOtp({ username, otp })
      saveTenantAuthSession(result)
      setStatusMessage('Signed in successfully.')
      navigate('/', { replace: true })
    } catch (error) {
      setIsError(true)
      setStatusMessage(error.message || 'OTP login failed.')
    } finally {
      setIsLoading(false)
    }
  }

  async function handleSendResetOtp(event) {
    event.preventDefault()
    const username = forgotForm.username.trim()
    if (!username) {
      setIsError(true)
      setStatusMessage('Enter an email or phone number.')
      return
    }

    setIsLoading(true)
    setIsError(false)
    setStatusMessage('')

    try {
      await tenantRequestPasswordResetOtp({ username })
      setForgotOtpSent(true)
      setStatusMessage(`OTP sent to ${username}.`)
    } catch (error) {
      setIsError(true)
      setStatusMessage(error.message || 'Could not send reset OTP.')
    } finally {
      setIsLoading(false)
    }
  }

  async function handleResetPassword(event) {
    event.preventDefault()
    const username = forgotForm.username.trim()
    const otp = forgotForm.otp.trim()
    const newPassword = forgotForm.newPassword
    const confirmPassword = forgotForm.confirmPassword

    if (!otp) {
      setIsError(true)
      setStatusMessage('Enter the OTP you received.')
      return
    }
    if (!newPassword || newPassword !== confirmPassword) {
      setIsError(true)
      setStatusMessage('Passwords must match.')
      return
    }

    setIsLoading(true)
    setIsError(false)
    setStatusMessage('')

    try {
      await tenantResetPassword({ username, otp, newPassword })
      setStatusMessage('Password updated. You can sign in now.')
      setView('login')
      setForgotOtpSent(false)
      setForgotForm({
        username: '',
        otp: '',
        newPassword: '',
        confirmPassword: '',
      })
      navigate('/login', { replace: true })
    } catch (error) {
      setIsError(true)
      setStatusMessage(error.message || 'Could not reset password.')
    } finally {
      setIsLoading(false)
    }
  }

  async function handleSignup(event) {
    event.preventDefault()
    const email = signupForm.email.trim()
    const password = signupForm.password
    const confirmPassword = signupForm.confirm_password

    if (!signupForm.first_name.trim() || !signupForm.last_name.trim()) {
      setIsError(true)
      setStatusMessage('First name and last name are required.')
      return
    }
    if (!email) {
      setIsError(true)
      setStatusMessage('Email is required.')
      return
    }
    if (!signupForm.mobile_number.trim()) {
      setIsError(true)
      setStatusMessage('Mobile number is required.')
      return
    }
    if (!password || password.length < 6) {
      setIsError(true)
      setStatusMessage('Password must be at least 6 characters.')
      return
    }
    if (password !== confirmPassword) {
      setIsError(true)
      setStatusMessage('Passwords must match.')
      return
    }

    setIsLoading(true)
    setIsError(false)
    setStatusMessage('')

    try {
      const result = await tenantSignupCustomer(signupForm)
      const hasTokens = Boolean(
        result?.tokens?.access || result?.access || result?.access_token
      )
      if (hasTokens) {
        saveTenantAuthSession(result)
        setStatusMessage('Account created. Signed in successfully.')
        navigate('/', { replace: true })
        return
      }
      setSignupForm(EMPTY_SIGNUP)
      setStatusMessage('Account created. Please sign in.')
      setView('login')
      setPasswordForm({ email, password: '' })
      navigate('/login', { replace: true })
    } catch (error) {
      setIsError(true)
      setStatusMessage(error.message || 'Could not create account.')
    } finally {
      setIsLoading(false)
    }
  }

  const title =
    view === 'forgot'
      ? 'Reset password'
      : view === 'signup'
        ? 'Create account'
        : 'Sign in'

  const lead =
    view === 'forgot'
      ? forgotOtpSent
        ? 'Enter the OTP and choose a new password.'
        : 'We will send an OTP to your email or phone.'
      : view === 'signup'
        ? tenantSlug
          ? `Sign up as a customer on ${tenantSlug}.o-hm.com.`
          : 'Sign up as a customer.'
        : tenantSlug
          ? `Sign in to ${tenantSlug}.o-hm.com with password or OTP.`
          : 'Sign in with password or OTP.'

  return (
    <section className="tenant-login-page" aria-labelledby="tenant-login-title">
      <div className={`tenant-login-card${view === 'signup' ? ' is-signup' : ''}`}>
        <p className="tenant-login-eyebrow">{brandName || 'Care provider'}</p>
        <h1 id="tenant-login-title">{title}</h1>
        <p className="tenant-login-lead">{lead}</p>

        {!tenantSlug ? (
          <p className="tenant-login-status is-error" role="alert">
            Tenant slug is missing. Open this site from My tenants so requests can
            send the X-Tenant header.
          </p>
        ) : null}

        {view === 'login' ? (
          <>
            <div className="tenant-login-tabs" role="tablist" aria-label="Login method">
              <button
                type="button"
                role="tab"
                aria-selected={method === 'password'}
                className={method === 'password' ? 'is-active' : ''}
                onClick={() => {
                  setMethod('password')
                  setStatusMessage('')
                  setIsError(false)
                }}
              >
                Password
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={method === 'otp'}
                className={method === 'otp' ? 'is-active' : ''}
                onClick={() => {
                  setMethod('otp')
                  setStatusMessage('')
                  setIsError(false)
                  setOtpSent(false)
                }}
              >
                OTP
              </button>
            </div>

            {method === 'password' ? (
              <form className="tenant-login-form" onSubmit={handlePasswordLogin}>
                <div className="tenant-login-field">
                  <label htmlFor="tenant-login-email">Email</label>
                  <input
                    ref={firstFieldRef}
                    id="tenant-login-email"
                    type="email"
                    required
                    autoComplete="username"
                    value={passwordForm.email}
                    onChange={(event) =>
                      setPasswordForm((prev) => ({
                        ...prev,
                        email: event.target.value,
                      }))
                    }
                  />
                </div>
                <div className="tenant-login-field">
                  <label htmlFor="tenant-login-password">Password</label>
                  <div className="tenant-login-password-wrap">
                    <input
                      id="tenant-login-password"
                      type={showLoginPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={passwordForm.password}
                      onChange={(event) =>
                        setPasswordForm((prev) => ({
                          ...prev,
                          password: event.target.value,
                        }))
                      }
                    />
                    <button
                      type="button"
                      className="tenant-login-password-toggle"
                      aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                      onClick={() => setShowLoginPassword((prev) => !prev)}
                    >
                      {showLoginPassword ? <FiEyeOff size={16} /> : <FiEye size={16} />}
                    </button>
                  </div>
                </div>
                <button type="button" className="tenant-login-link" onClick={openForgot}>
                  Forgot?
                </button>
                <button
                  type="submit"
                  className="tenant-login-submit"
                  disabled={isLoading || !tenantSlug}
                >
                  {isLoading ? 'Signing in…' : 'Sign in'}
                </button>
              </form>
            ) : (
              <form
                className="tenant-login-form"
                onSubmit={otpSent ? handleVerifyOtp : handleSendOtp}
              >
                <div className="tenant-login-field">
                  <label htmlFor="tenant-otp-contact">Email / phone</label>
                  <input
                    id="tenant-otp-contact"
                    type="text"
                    required
                    autoComplete="username"
                    value={otpForm.contact}
                    disabled={otpSent || isLoading}
                    onChange={(event) =>
                      setOtpForm((prev) => ({
                        ...prev,
                        contact: event.target.value,
                      }))
                    }
                  />
                </div>
                {otpSent ? (
                  <div className="tenant-login-field">
                    <label htmlFor="tenant-otp-code">OTP</label>
                    <input
                      id="tenant-otp-code"
                      type="text"
                      inputMode="numeric"
                      required
                      autoComplete="one-time-code"
                      value={otpForm.otp}
                      onChange={(event) =>
                        setOtpForm((prev) => ({ ...prev, otp: event.target.value }))
                      }
                    />
                  </div>
                ) : null}
                <button
                  type="submit"
                  className="tenant-login-submit"
                  disabled={isLoading || !tenantSlug}
                >
                  {isLoading
                    ? otpSent
                      ? 'Verifying…'
                      : 'Sending…'
                    : otpSent
                      ? 'Verify & sign in'
                      : 'Send OTP'}
                </button>
                {otpSent ? (
                  <button
                    type="button"
                    className="tenant-login-link"
                    onClick={() => {
                      setOtpSent(false)
                      setOtpForm((prev) => ({ ...prev, otp: '' }))
                      setStatusMessage('')
                      setIsError(false)
                    }}
                  >
                    Change contact
                  </button>
                ) : null}
              </form>
            )}

            <p className="tenant-login-back">
              <button type="button" className="tenant-login-link" onClick={openSignup}>
                New customer? Create account
              </button>
            </p>

            <div className="tenant-login-token">
              <button
                type="button"
                className="tenant-login-link"
                onClick={() => {
                  setShowTokenLogin((open) => !open)
                  setTokenNotice('')
                  setStatusMessage('')
                  setIsError(false)
                }}
              >
                {showTokenLogin ? 'Hide token login' : 'Have an access token?'}
              </button>
              {showTokenLogin ? (
                <form className="tenant-login-form" onSubmit={handleTokenLogin}>
                  <div className="tenant-login-field">
                    <label htmlFor="tenant-login-token">Access token</label>
                    <textarea
                      id="tenant-login-token"
                      rows={3}
                      required
                      placeholder="Paste your access token"
                      value={tokenValue}
                      onChange={(event) => {
                        setTokenValue(event.target.value)
                        setTokenNotice('')
                      }}
                    />
                  </div>
                  <button type="submit" className="tenant-login-submit">
                    Sign in with token
                  </button>
                  {tokenNotice ? (
                    <p className="tenant-login-status is-pending" role="status">
                      {tokenNotice}
                    </p>
                  ) : null}
                </form>
              ) : null}
            </div>
          </>
        ) : null}

        {view === 'signup' ? (
          <>
          <form className="tenant-login-form" onSubmit={handleSignup}>
            <div className="tenant-login-row is-3">
              <div className="tenant-login-field">
                <label htmlFor="tenant-signup-first">First name</label>
                <input
                  id="tenant-signup-first"
                  type="text"
                  required
                  autoComplete="given-name"
                  value={signupForm.first_name}
                  onChange={(event) => updateSignup('first_name', event.target.value)}
                />
              </div>
              <div className="tenant-login-field">
                <label htmlFor="tenant-signup-middle">Middle name</label>
                <input
                  id="tenant-signup-middle"
                  type="text"
                  autoComplete="additional-name"
                  value={signupForm.middle_name}
                  onChange={(event) => updateSignup('middle_name', event.target.value)}
                />
              </div>
              <div className="tenant-login-field">
                <label htmlFor="tenant-signup-last">Last name</label>
                <input
                  id="tenant-signup-last"
                  type="text"
                  required
                  autoComplete="family-name"
                  value={signupForm.last_name}
                  onChange={(event) => updateSignup('last_name', event.target.value)}
                />
              </div>
            </div>
            <div className="tenant-login-row is-3">
              <div className="tenant-login-field">
                <label htmlFor="tenant-signup-email">Email</label>
                <input
                  id="tenant-signup-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={signupForm.email}
                  onChange={(event) => updateSignup('email', event.target.value)}
                />
              </div>
              <div className="tenant-login-field">
                <label htmlFor="tenant-signup-mobile">Mobile number</label>
                <input
                  id="tenant-signup-mobile"
                  type="tel"
                  required
                  inputMode="tel"
                  autoComplete="tel"
                  value={signupForm.mobile_number}
                  onChange={(event) => updateSignup('mobile_number', event.target.value)}
                />
              </div>
              <div className="tenant-login-field">
                <label htmlFor="tenant-signup-city">City</label>
                <input
                  id="tenant-signup-city"
                  type="text"
                  autoComplete="address-level2"
                  value={signupForm.city}
                  onChange={(event) => updateSignup('city', event.target.value)}
                />
              </div>
            </div>
            <div className="tenant-login-row">
              <div className="tenant-login-field">
                <label htmlFor="tenant-signup-password">Password</label>
                <div className="tenant-login-password-wrap">
                  <input
                    id="tenant-signup-password"
                    type={showSignupPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    value={signupForm.password}
                    onChange={(event) => updateSignup('password', event.target.value)}
                  />
                  <button
                    type="button"
                    className="tenant-login-password-toggle"
                    aria-label={showSignupPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowSignupPassword((prev) => !prev)}
                  >
                    {showSignupPassword ? <FiEyeOff size={16} /> : <FiEye size={16} />}
                  </button>
                </div>
              </div>
              <div className="tenant-login-field">
                <label htmlFor="tenant-signup-confirm">Confirm password</label>
                <div className="tenant-login-password-wrap">
                  <input
                    id="tenant-signup-confirm"
                    type={showSignupConfirm ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    value={signupForm.confirm_password}
                    onChange={(event) =>
                      updateSignup('confirm_password', event.target.value)
                    }
                  />
                  <button
                    type="button"
                    className="tenant-login-password-toggle"
                    aria-label={
                      showSignupConfirm ? 'Hide confirm password' : 'Show confirm password'
                    }
                    onClick={() => setShowSignupConfirm((prev) => !prev)}
                  >
                    {showSignupConfirm ? <FiEyeOff size={16} /> : <FiEye size={16} />}
                  </button>
                </div>
              </div>
            </div>
            <button
              type="submit"
              className="tenant-login-submit"
              disabled={isLoading || !tenantSlug}
            >
              {isLoading ? 'Creating account…' : 'Create account'}
            </button>
            <button type="button" className="tenant-login-link" onClick={openLogin}>
              Already have an account? Sign in
            </button>
          </form>

          <div className="tenant-login-token">
            <button
              type="button"
              className="tenant-login-link"
              onClick={() => {
                setShowTokenLogin((open) => !open)
                setTokenNotice('')
                setStatusMessage('')
                setIsError(false)
              }}
            >
              {showTokenLogin ? 'Hide token login' : 'Have an access token?'}
            </button>
            {showTokenLogin ? (
              <form className="tenant-login-form" onSubmit={handleTokenLogin}>
                <div className="tenant-login-field">
                  <label htmlFor="tenant-signup-token">Access token</label>
                  <textarea
                    id="tenant-signup-token"
                    rows={3}
                    required
                    placeholder="Paste your access token"
                    value={tokenValue}
                    onChange={(event) => {
                      setTokenValue(event.target.value)
                      setTokenNotice('')
                    }}
                  />
                </div>
                <button type="submit" className="tenant-login-submit">
                  Sign in with token
                </button>
                {tokenNotice ? (
                  <p className="tenant-login-status is-pending" role="status">
                    {tokenNotice}
                  </p>
                ) : null}
              </form>
            ) : null}
          </div>
          </>
        ) : null}

        {view === 'forgot' ? (
          <form
            className="tenant-login-form"
            onSubmit={forgotOtpSent ? handleResetPassword : handleSendResetOtp}
          >
            <div className="tenant-login-field">
              <label htmlFor="tenant-forgot-username">Email / phone</label>
              <input
                id="tenant-forgot-username"
                type="text"
                required
                value={forgotForm.username}
                disabled={forgotOtpSent || isLoading}
                onChange={(event) =>
                  setForgotForm((prev) => ({
                    ...prev,
                    username: event.target.value,
                  }))
                }
              />
            </div>
            {forgotOtpSent ? (
              <>
                <div className="tenant-login-field">
                  <label htmlFor="tenant-forgot-otp">OTP</label>
                  <input
                    id="tenant-forgot-otp"
                    type="text"
                    inputMode="numeric"
                    required
                    value={forgotForm.otp}
                    onChange={(event) =>
                      setForgotForm((prev) => ({ ...prev, otp: event.target.value }))
                    }
                  />
                </div>
                <div className="tenant-login-field">
                  <label htmlFor="tenant-forgot-new">New password</label>
                  <div className="tenant-login-password-wrap">
                    <input
                      id="tenant-forgot-new"
                      type={showForgotNewPassword ? 'text' : 'password'}
                      required
                      value={forgotForm.newPassword}
                      onChange={(event) =>
                        setForgotForm((prev) => ({
                          ...prev,
                          newPassword: event.target.value,
                        }))
                      }
                    />
                    <button
                      type="button"
                      className="tenant-login-password-toggle"
                      aria-label={
                        showForgotNewPassword ? 'Hide new password' : 'Show new password'
                      }
                      onClick={() => setShowForgotNewPassword((prev) => !prev)}
                    >
                      {showForgotNewPassword ? <FiEyeOff size={16} /> : <FiEye size={16} />}
                    </button>
                  </div>
                </div>
                <div className="tenant-login-field">
                  <label htmlFor="tenant-forgot-confirm">Confirm password</label>
                  <div className="tenant-login-password-wrap">
                    <input
                      id="tenant-forgot-confirm"
                      type={showForgotConfirmPassword ? 'text' : 'password'}
                      required
                      value={forgotForm.confirmPassword}
                      onChange={(event) =>
                        setForgotForm((prev) => ({
                          ...prev,
                          confirmPassword: event.target.value,
                        }))
                      }
                    />
                    <button
                      type="button"
                      className="tenant-login-password-toggle"
                      aria-label={
                        showForgotConfirmPassword
                          ? 'Hide confirm password'
                          : 'Show confirm password'
                      }
                      onClick={() => setShowForgotConfirmPassword((prev) => !prev)}
                    >
                      {showForgotConfirmPassword ? (
                        <FiEyeOff size={16} />
                      ) : (
                        <FiEye size={16} />
                      )}
                    </button>
                  </div>
                </div>
              </>
            ) : null}
            <button
              type="submit"
              className="tenant-login-submit"
              disabled={isLoading || !tenantSlug}
            >
              {isLoading
                ? forgotOtpSent
                  ? 'Updating…'
                  : 'Sending…'
                : forgotOtpSent
                  ? 'Update password'
                  : 'Send OTP'}
            </button>
            <button type="button" className="tenant-login-link" onClick={openLogin}>
              Back to sign in
            </button>
          </form>
        ) : null}

        {statusMessage ? (
          <p
            className={`tenant-login-status${isError ? ' is-error' : ''}`}
            role="status"
          >
            {statusMessage}
          </p>
        ) : null}

        <p className="tenant-login-back">
          <Link to="/">Back to home</Link>
        </p>
      </div>
    </section>
  )
}

export default Login
