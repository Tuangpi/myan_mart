import { useI18n } from '@myanmart/shared';
import { useNavigate } from 'react-router-dom';
import { I18nLayout } from '../layouts/I18nLayout';
import { useAuth } from '../contexts/auth-context';
import { AccountPageHeader } from '../components/account-page-header';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';

function SettingsContent() {
  const { locale, setLocale, t } = useI18n();
  const { signOut } = useAuth();
  const navigate = useNavigate();
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <AccountPageHeader
        eyebrow={t('account.title')}
        title={t('account.settings')}
        description={t('account.settingsDescription')}
      />
      <Card>
        <CardHeader>
          <CardTitle>{t('account.language')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">{t('account.languageDescription')}</p>
          <div className="flex gap-3">
            <Button
              type="button"
              aria-pressed={locale === 'en'}
              variant={locale === 'en' ? 'default' : 'outline'}
              onClick={() => setLocale('en')}
            >
              {t('account.english')}
            </Button>
            <Button
              type="button"
              aria-pressed={locale === 'my'}
              variant={locale === 'my' ? 'default' : 'outline'}
              onClick={() => setLocale('my')}
            >
              {t('account.burmese')}
            </Button>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t('account.session')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">{t('account.sessionDescription')}</p>
          <Button
            variant="destructive"
            onClick={() =>
              void signOut().then(() => navigate('/'))
            }
          >
            {t('auth.signOut')}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

export function SettingsPage() {
  return (
    <I18nLayout>
      <SettingsContent />
    </I18nLayout>
  );
}
