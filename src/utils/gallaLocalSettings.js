/**
 * Galla fields the current BE settings schema does not persist.
 * Keep them in localStorage so onboarding / categories survive reloads.
 */

const ONBOARDING_KEY = (userId) => `galla_onboarding_completed_${userId || 'anon'}`;
const EXTRAS_KEY = (userId) => `galla_settings_extras_${userId || 'anon'}`;

function readAuthUserId() {
  try {
    const raw = localStorage.getItem('auraframe_user');
    if (!raw || raw === 'undefined') return null;
    const user = JSON.parse(raw);
    return user?._id || user?.id || null;
  } catch {
    return null;
  }
}

export function readGallaOnboardingCompleted(userId = readAuthUserId()) {
  if (!userId) return false;
  try {
    return localStorage.getItem(ONBOARDING_KEY(userId)) === '1';
  } catch {
    return false;
  }
}

export function writeGallaOnboardingCompleted(userId = readAuthUserId(), done = true) {
  if (!userId) return;
  try {
    if (done) localStorage.setItem(ONBOARDING_KEY(userId), '1');
    else localStorage.removeItem(ONBOARDING_KEY(userId));
  } catch {
    /* ignore */
  }
}

export function readGallaSettingsExtras(userId = readAuthUserId()) {
  if (!userId) return {};
  try {
    const raw = localStorage.getItem(EXTRAS_KEY(userId));
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function writeGallaSettingsExtras(partial, userId = readAuthUserId()) {
  if (!userId || !partial) return;
  try {
    const prev = readGallaSettingsExtras(userId);
    const next = {
      ...prev,
      ...partial,
      features: {
        ...(prev.features || {}),
        ...(partial.features || {}),
      },
    };
    localStorage.setItem(EXTRAS_KEY(userId), JSON.stringify(next));
  } catch {
    /* ignore */
  }
}

function looksLikeCompletedShopName(name) {
  const n = String(name || '').trim();
  if (n.length < 2) return false;
  if (/auraframe/i.test(n)) return false;
  if (/muthuvel/i.test(n)) return false;
  if (/^your shop$/i.test(n)) return false;
  if (/^store owner!?$/i.test(n)) return false;
  return true;
}

/**
 * Merge server settings with locally persisted Galla-only fields.
 */
export function mergeGallaSettings(serverSettings, userId = readAuthUserId()) {
  if (!serverSettings) return serverSettings;
  const extras = readGallaSettingsExtras(userId);
  const localDone = readGallaOnboardingCompleted(userId);

  const categoriesFromServer = Array.isArray(serverSettings.productCategories)
    ? serverSettings.productCategories
    : [];
  const categoriesFromExtras = Array.isArray(extras.productCategories)
    ? extras.productCategories
    : [];
  const productCategories = categoriesFromServer.length
    ? categoriesFromServer
    : categoriesFromExtras;

  const businessName =
    (looksLikeCompletedShopName(extras.businessName) && extras.businessName) ||
    serverSettings.businessName ||
    extras.businessName ||
    '';

  // Recover users who finished onboarding before the flag was persisted locally.
  const inferredDone =
    localDone ||
    looksLikeCompletedShopName(businessName) ||
    productCategories.length > 0;

  if (inferredDone && !localDone && userId) {
    writeGallaOnboardingCompleted(userId, true);
  }

  return {
    ...serverSettings,
    ...extras,
    businessName: businessName || serverSettings.businessName,
    upiId: serverSettings.upiId ?? extras.upiId ?? '',
    productCategories,
    features: {
      customOrders: true,
      crm: true,
      ...(extras.features || {}),
      ...(serverSettings.features || {}),
    },
    onboardingCompleted:
      serverSettings.onboardingCompleted === true ||
      extras.onboardingCompleted === true ||
      inferredDone === true,
    logoUrl: serverSettings.logoUrl || extras.logoUrl || '',
    logoPublicId: serverSettings.logoPublicId || extras.logoPublicId || '',
  };
}

export function persistGallaOnboardingResult(settingsPayload, userId = readAuthUserId()) {
  writeGallaOnboardingCompleted(userId, true);
  writeGallaSettingsExtras(
    {
      onboardingCompleted: true,
      businessName: settingsPayload?.businessName,
      upiId: settingsPayload?.upiId,
      productCategories: settingsPayload?.productCategories || [],
      features: settingsPayload?.features,
      logoUrl: settingsPayload?.logoUrl || '',
      logoPublicId: settingsPayload?.logoPublicId || '',
      instagramHandle: settingsPayload?.instagramHandle || '',
      instagramUrl: settingsPayload?.instagramUrl || '',
    },
    userId
  );
}
