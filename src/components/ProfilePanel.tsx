import { useEffect, useState } from 'react';
import type { ChangeEvent } from 'react';
import { ImagePlus, LogOut, Save, Trash2, UserRound } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { SecurityPanel } from './SecurityPanel';
import { PageHeader } from './PageHeader';
import { safeGetItem, safeSetItem } from '../lib/safeLocalStorage';

interface UserProfileData {
  displayName: string;
  fullName: string;
  location: string;
  bio: string;
  avatarImage: string | null;
}

const DEFAULT_PROFILE: UserProfileData = {
  displayName: '',
  fullName: '',
  location: '',
  bio: '',
  avatarImage: null,
};

const readFileAsDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

/** Trip details are edited from the top bar (or the menu on a phone), so the account page keeps to the account. */
export function ProfilePanel() {
  const { user, isDemoUser, isLocalTestUser, signOut } = useAuth();
  const [profile, setProfile] = useState<UserProfileData>(DEFAULT_PROFILE);
  const [isSaving, setIsSaving] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);

  useEffect(() => {
    if (!user) return;

    const profileKey = `profile-${user.id}`;
    const metadata = (user.user_metadata || {}) as Record<string, unknown>;
    const savedRaw = safeGetItem(profileKey);

    let savedProfile: Partial<UserProfileData> = {};
    if (savedRaw) {
      try {
        savedProfile = JSON.parse(savedRaw) as Partial<UserProfileData>;
      } catch {
        savedProfile = {};
      }
    }

    setProfile({
      displayName: (savedProfile.displayName as string) || (metadata.displayName as string) || (metadata.display_name as string) || '',
      fullName: (savedProfile.fullName as string) || (metadata.fullName as string) || (metadata.full_name as string) || '',
      location: (savedProfile.location as string) || (metadata.location as string) || '',
      bio: (savedProfile.bio as string) || (metadata.bio as string) || '',
      avatarImage: (savedProfile.avatarImage as string | null) || null,
    });
    setStatus(null);
  }, [user]);

  if (!user) {
    return null;
  }

  const profileKey = `profile-${user.id}`;

  const updateField = (field: keyof UserProfileData, value: string | null) => {
    setProfile((prev) => ({ ...prev, [field]: value }));
  };

  const handleAvatarUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const dataUrl = await readFileAsDataUrl(file);
      updateField('avatarImage', dataUrl);
      setStatus(null);
    } catch (error) {
      console.error('Failed to load profile image', error);
      window.alert('Unable to read that image. Please try another file.');
    } finally {
      event.target.value = '';
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    setStatus(null);

    const nextProfile: UserProfileData = {
      displayName: profile.displayName.trim(),
      fullName: profile.fullName.trim(),
      location: profile.location.trim(),
      bio: profile.bio.trim(),
      avatarImage: profile.avatarImage,
    };

    safeSetItem(profileKey, JSON.stringify(nextProfile));

    if (!isDemoUser && !isLocalTestUser && isSupabaseConfigured()) {
      const { error } = await supabase.auth.updateUser({
        data: {
          displayName: nextProfile.displayName,
          fullName: nextProfile.fullName,
          location: nextProfile.location,
          bio: nextProfile.bio,
        },
      });

      if (error) {
        setStatus('Saved locally, but cloud profile sync failed.');
        setIsSaving(false);
        return;
      }
    }

    setStatus('Profile saved.');
    setIsSaving(false);
  };

  const handleSignOut = async () => {
    const label = isDemoUser ? 'Exit demo mode and return to the sign-in screen?' : 'Sign out of Travel Handbook?';
    if (!window.confirm(label)) return;
    setIsSigningOut(true);
    try {
      await signOut();
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <div className="tt-page tt-profile">
      <PageHeader
        label="Account"
        title="Your details"
        description="Your email stays as it is here; everything else can change whenever you like."
        actions={(
          <button type="button" onClick={handleSave} className="tt-button is-primary" disabled={isSaving}>
            <Save aria-hidden="true" />
            {isSaving ? 'Saving…' : 'Save profile'}
          </button>
        )}
      />

      {status && <p className="tt-notice" role="status">{status}</p>}

      <section className="tt-panel tt-profile-card" aria-label="Profile">
        <div className="tt-profile-photo">
          <span className="tt-profile-avatar">
            {profile.avatarImage
              ? <img src={profile.avatarImage} alt="Profile preview" />
              : <UserRound aria-hidden="true" />}
          </span>
          <div className="tt-profile-photo-actions">
            <label className="tt-button is-small">
              <ImagePlus aria-hidden="true" />
              {profile.avatarImage ? 'Change photo' : 'Add photo'}
              <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
            </label>
            {profile.avatarImage && (
              <button type="button" className="tt-button is-small is-quiet" onClick={() => updateField('avatarImage', null)}>
                <Trash2 aria-hidden="true" /> Remove
              </button>
            )}
          </div>
        </div>

        <div className="tt-profile-fields">
          <label className="tt-field">
            <span>Display name</span>
            <input value={profile.displayName} onChange={(event) => updateField('displayName', event.target.value)} className="editorial-input" placeholder="Alex" />
          </label>
          <label className="tt-field">
            <span>Full name</span>
            <input value={profile.fullName} onChange={(event) => updateField('fullName', event.target.value)} className="editorial-input" placeholder="Alex Morgan" />
          </label>
          <label className="tt-field">
            <span>Email</span>
            <input value={user.email || ''} disabled className="editorial-input" />
          </label>
          <label className="tt-field">
            <span>Home city</span>
            <input value={profile.location} onChange={(event) => updateField('location', event.target.value)} className="editorial-input" placeholder="London, UK" />
          </label>
          <label className="tt-field is-wide">
            <span>About you</span>
            <textarea
              value={profile.bio}
              onChange={(event) => updateField('bio', event.target.value)}
              className="editorial-textarea"
              rows={4}
              placeholder="Your travel style, interests, or how you like to plan."
            />
          </label>
        </div>
      </section>

      <SecurityPanel />

      <section className="tt-panel tt-profile-signout" aria-label={isDemoUser ? 'Leave the demo' : 'Sign out'}>
        <div>
          <h3>{isDemoUser ? 'Leave the demo' : 'Sign out'}</h3>
          <p>
            {isDemoUser
              ? 'Back to the welcome screen. The demo trip stays on this device.'
              : 'Sign out of this device. Your trips stay saved to your account.'}
          </p>
        </div>
        <button type="button" onClick={() => void handleSignOut()} disabled={isSigningOut} className="tt-button">
          <LogOut aria-hidden="true" />
          {isSigningOut ? 'Signing out…' : isDemoUser ? 'Exit demo' : 'Sign out'}
        </button>
      </section>
    </div>
  );
}
