import crochetImg from '../assets/crochet.jpeg';
import defaultLogoImg from '../assets/2.png';
import charutaahLogoImg from '../assets/charutaah_logo.jpg';

export const CHARUTAAH_EMAIL = 'bhuvaneswaripragallapati@gmail.com';
export const AURAFRAME_EMAIL = 'mmuthuvel126@gmail.com';

export const LEGACY_EMAILS = [CHARUTAAH_EMAIL, AURAFRAME_EMAIL];

export const GALLA_BRAND = 'Galla';
export const GALLA_TAGLINE = "Your shop's billing, in your pocket.";
export const GALLA_DEVELOPER = 'Krafterz.info';

export const CHARUTAAH_INSTAGRAM_URL =
  'https://www.instagram.com/charutaah.in?mdxt=MWdwZHFkcXEzd2Fvcg%3D%3D&utm_source=qr';
export const CHARUTAAH_INSTAGRAM_HANDLE = '@charutaah.in';

export const isCharutaahEmail = (email) => {
  if (!email || typeof email !== 'string') return false;
  return email.trim().toLowerCase() === CHARUTAAH_EMAIL;
};

export const isAuraframeEmail = (email) => {
  if (!email || typeof email !== 'string') return false;
  return email.trim().toLowerCase() === AURAFRAME_EMAIL;
};

export const isLegacyEmail = (email) => {
  if (!email || typeof email !== 'string') return false;
  const normalized = email.trim().toLowerCase();
  return LEGACY_EMAILS.some((e) => e === normalized);
};

export const isGallaUser = (email) => !isLegacyEmail(email);

export const CHARUTAAH_CATEGORIES = [
  { id: 'crochet', label: '🧶 Crochet', name: 'Crochet' },
  { id: 'keychains', label: '🔑 Keychains', name: 'Keychains' },
  { id: 'charms', label: '✨ Charms', name: 'Charms' },
  { id: 'clips', label: '📎 Clips', name: 'Clips' },
  { id: 'flowers', label: '🌸 Flowers', name: 'Flowers' },
];

export const STANDARD_CATEGORIES = [
  { id: 'poster', label: '🖼️ Poster', name: 'Poster' },
  { id: 'frame', label: '🔲 Frame', name: 'Frame' },
  { id: 'sticker', label: '✨ Sticker', name: 'Sticker' },
];

export const NO_SIZE_CATEGORIES = [
  'crochet',
  'chrochet',
  'keychains',
  'keychain',
  'charms',
  'charm',
  'clips',
  'clip',
  'flowers',
  'flower',
];

/** Normalize Instagram handle or URL → clean handle (no @). */
export const normalizeInstagramHandle = (value = '') => {
  if (!value || typeof value !== 'string') return '';
  let raw = value.trim();
  if (!raw) return '';

  try {
    if (raw.includes('instagram.com')) {
      const url = new URL(raw.startsWith('http') ? raw : `https://${raw}`);
      const parts = url.pathname.split('/').filter(Boolean);
      raw = parts[0] || '';
    }
  } catch {
    /* keep raw */
  }

  return raw.replace(/^@+/, '').split(/[/?#]/)[0].trim();
};

/** Build Instagram profile URL from handle or existing URL. */
export const instagramUrlFromHandle = (value = '') => {
  const handle = normalizeInstagramHandle(value);
  if (!handle) return '';
  return `https://www.instagram.com/${handle}/`;
};

export const hasInstagramConfigured = (settings = {}) => {
  const fromUrl = normalizeInstagramHandle(settings?.instagramUrl || '');
  const fromHandle = normalizeInstagramHandle(settings?.instagramHandle || '');
  return Boolean(fromUrl || fromHandle);
};

/**
 * Initials for product avatar when no image:
 * - 1 word → first letter (or first char of half if very long)
 * - 2+ words → first letter of first two words
 */
export const getProductInitials = (name = '') => {
  const cleaned = String(name || '')
    .trim()
    .replace(/\s+/g, ' ');
  if (!cleaned) return '?';

  const words = cleaned.split(' ').filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0] || ''}${words[1][0] || ''}`.toUpperCase();
  }

  const word = words[0];
  if (word.length > 12) {
    const mid = Math.floor(word.length / 2);
    return (word[0] + (word[mid] || '')).toUpperCase();
  }
  return word[0].toUpperCase();
};

/** Build category option objects from free-form names. */
export const categoriesFromNames = (names = []) => {
  if (!Array.isArray(names)) return [];
  return names
    .map((raw) => String(raw || '').trim())
    .filter(Boolean)
    .map((name) => ({
      id: name.toLowerCase().replace(/\s+/g, '-'),
      label: name,
      name,
    }));
};

/**
 * Resolve product categories for the current tenant.
 * Galla → settings.productCategories; Charutaah / Aura → hard-coded sets.
 */
export const getProductCategories = (email, settings = {}) => {
  if (isGallaUser(email)) {
    return categoriesFromNames(settings?.productCategories || []);
  }
  if (isCharutaahEmail(email)) return CHARUTAAH_CATEGORIES;
  return STANDARD_CATEGORIES;
};

export const isSizeHidden = (category = '', email = '') => {
  if (isGallaUser(email)) return true;
  if (isCharutaahEmail(email)) return true;
  const normalized = String(category).toLowerCase().trim();
  return NO_SIZE_CATEGORIES.some((c) => normalized.includes(c));
};

export const getBusinessBranding = (email, settings = {}) => {
  const isCharutaah = isCharutaahEmail(email);
  const isGalla = isGallaUser(email);

  if (isCharutaah) {
    const rawName = settings?.businessName?.trim();
    const businessName =
      rawName && !rawName.includes('Aura') && !rawName.includes('Muthuvel')
        ? rawName
        : 'Charutaah';

    const rawTagline = settings?.tagline?.trim();
    const tagline =
      rawTagline && !rawTagline.toLowerCase().includes('poster')
        ? rawTagline
        : 'Handmade Crochet Creations';

    return {
      isCharutaah: true,
      isGalla: false,
      businessName,
      tagline,
      logo: crochetImg,
      charutaahLogo: charutaahLogoImg,
      receiptImage: crochetImg,
      phone: settings?.phone || '',
      upiId: settings?.upiId || '',
      secondaryUpiId: settings?.secondaryUpiId || '',
      instagramUrl: settings?.instagramUrl !== undefined ? settings.instagramUrl : CHARUTAAH_INSTAGRAM_URL,
      instagramHandle: CHARUTAAH_INSTAGRAM_HANDLE,
      receiptFooterNote: settings?.receiptFooterNote || 'Thank you for shopping with Charutaah!',
      developer: '',
    };
  }

  if (isGalla) {
    const rawName = settings?.businessName?.trim();
    const businessName =
      rawName &&
      !/muthuvel/i.test(rawName) &&
      rawName !== 'AuraFrame26' &&
      rawName !== 'AuraFrame'
        ? rawName
        : 'Your shop';
    const handle =
      normalizeInstagramHandle(settings?.instagramHandle) ||
      normalizeInstagramHandle(settings?.instagramUrl);
    const instagramUrl = handle ? instagramUrlFromHandle(handle) : '';

    return {
      isCharutaah: false,
      isGalla: true,
      businessName,
      tagline: settings?.tagline?.trim() || GALLA_TAGLINE,
      logo: defaultLogoImg,
      charutaahLogo: null,
      receiptImage: defaultLogoImg,
      phone: settings?.phone || '',
      upiId: settings?.upiId || '',
      secondaryUpiId: settings?.secondaryUpiId || '',
      instagramUrl,
      instagramHandle: handle ? `@${handle}` : '',
      receiptFooterNote: settings?.receiptFooterNote || `Thank you for shopping with ${businessName}!`,
      developer: GALLA_DEVELOPER,
    };
  }

  // AuraFrame legacy
  const rawName = settings?.businessName?.trim();
  const businessName =
    rawName && !rawName.includes('Muthuvel') ? rawName : 'AuraFrame26';

  return {
    isCharutaah: false,
    isGalla: false,
    businessName,
    tagline: settings?.tagline || 'Posters & Custom Framing',
    logo: defaultLogoImg,
    charutaahLogo: null,
    receiptImage: defaultLogoImg,
    phone: settings?.phone || '+91 9876543210',
    upiId: settings?.upiId || 'mmuthuvel126@ibl',
    secondaryUpiId: settings?.secondaryUpiId || '',
    instagramUrl: settings?.instagramUrl || 'https://www.instagram.com/aura.frame26/',
    receiptFooterNote: settings?.receiptFooterNote || 'Thank you for shopping!',
    developer: '',
  };
};
