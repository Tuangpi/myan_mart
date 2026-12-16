import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useI18n } from '@myanmart/shared';
import { Eye, EyeOff } from 'lucide-react';
import { ApiRequestError } from '../lib/api-client';
import { useAuth } from '../contexts/auth-context';
import { I18nLayout } from '../layouts/I18nLayout';
import { Alert } from '../components/ui/alert';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Input } from '../components/ui/input';

function AuthContent({ mode }: { mode: 'sign-in' | 'sign-up' }) {
  const { t } = useI18n();
  const { signIn, signUp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const isSignUp = mode === 'sign-up';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (isSignUp && password !== confirmPassword) {
      setError('forms.passwordMismatch');
      return;
    }

    setBusy(true);
    try {
      const user = isSignUp
        ? await signUp({ name, phone, email, password })
        : await signIn({ email, password });
      const target = (location.state as { from?: string } | null)?.from;
      navigate(target && target.startsWith('/') ? target : user.role === 'ADMIN' ? '/admin' : '/');
    } catch (requestError) {
      if (requestError instanceof ApiRequestError) {
        setError(
          requestError.status === 401
            ? 'auth.invalidCredentials'
            : requestError.status === 409
              ? 'auth.emailExists'
              : 'auth.failed',
        );
      } else {
        setError('auth.failed');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md py-4 sm:py-10">
      <Card className="border-border/80 shadow-md">
        <CardHeader className="space-y-2 px-5 pb-2 pt-6 sm:px-7 sm:pt-7">
          <CardTitle className="text-2xl font-black tracking-tight sm:text-3xl">
            {t(isSignUp ? 'auth.createAccount' : 'auth.title')}
          </CardTitle>
          <CardDescription>
            {t(isSignUp ? 'auth.signUpDescription' : 'auth.signInDescription')}
          </CardDescription>
        </CardHeader>
        <CardContent className="px-5 pb-6 pt-5 sm:px-7 sm:pb-7">
          <form className="grid gap-4" onSubmit={submit}>
            {error && <Alert variant="destructive">{t(error)}</Alert>}
            {isSignUp && (
              <label className="grid gap-1.5">
                <span className="text-sm font-semibold">{t('auth.name')}</span>
                <Input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder={t('auth.namePlaceholder')}
                  className="h-11"
                  required
                  minLength={2}
                  maxLength={100}
                  autoComplete="name"
                />
              </label>
            )}
            <label className="grid gap-1.5">
              <span className="text-sm font-semibold">{t('auth.email')}</span>
              <Input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder={t('auth.emailPlaceholder')}
                className="h-11"
                required
                maxLength={255}
                autoComplete="email"
              />
            </label>
            {isSignUp && (
              <label className="grid gap-1.5">
                <span className="text-sm font-semibold">{t('auth.phone')}</span>
                <Input
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  placeholder={t('auth.phonePlaceholder')}
                  className="h-11"
                  required
                  minLength={6}
                  maxLength={20}
                  autoComplete="tel"
                />
              </label>
            )}
            <label className="grid gap-1.5">
              <span className="text-sm font-semibold">{t('auth.password')}</span>
              <div className="relative">
                <Input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={t('auth.passwordPlaceholder')}
                  className="h-11 pr-11"
                  required
                  minLength={isSignUp ? 8 : 1}
                  maxLength={128}
                  autoComplete={isSignUp ? 'new-password' : 'current-password'}
                />
                <button
                  type="button"
                  className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                  aria-label={t(showPassword ? 'auth.hidePassword' : 'auth.showPassword')}
                  onClick={() => setShowPassword((visible) => !visible)}
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </label>
            {isSignUp && (
              <label className="grid gap-1.5">
                <span className="text-sm font-semibold">{t('auth.confirmPassword')}</span>
                <div className="relative">
                  <Input
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    placeholder={t('auth.confirmPasswordPlaceholder')}
                    className="h-11 pr-11"
                    required
                    minLength={8}
                    maxLength={128}
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                    aria-label={t(showConfirmPassword ? 'auth.hidePassword' : 'auth.showPassword')}
                    onClick={() => setShowConfirmPassword((visible) => !visible)}
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="size-4" />
                    ) : (
                      <Eye className="size-4" />
                    )}
                  </button>
                </div>
              </label>
            )}
            <Button type="submit" size="lg" className="mt-2 w-full" disabled={busy}>
              {t(busy ? 'auth.loading' : isSignUp ? 'auth.signUp' : 'auth.signIn')}
            </Button>
          </form>
          <p className="mt-5 text-center text-sm text-muted-foreground">
            {isSignUp ? t('auth.alreadyHaveAccount') : t('auth.newCustomer')}{' '}
            <Link
              className="font-bold text-primary hover:underline"
              to={isSignUp ? '/sign-in' : '/sign-up'}
            >
              {t(isSignUp ? 'auth.signIn' : 'auth.signUp')}
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export function AuthPage({ mode }: { mode: 'sign-in' | 'sign-up' }) {
  return (
    <I18nLayout>
      <AuthContent mode={mode} />
    </I18nLayout>
  );
}
