import React from 'react';
import { getProductInitials } from '../utils/businessConfig';

/**
 * Product image or initials fallback.
 * Cloudinary upload is deferred — this only displays image URL or initials.
 */
export const ProductAvatar = ({
  name = '',
  image = '',
  className = 'w-12 h-12 rounded-xl',
  textClassName = 'text-sm',
}) => {
  if (image) {
    return (
      <img
        src={image}
        alt={name || 'Product'}
        className={`${className} object-cover bg-zinc-800`}
        loading="lazy"
        onError={(e) => {
          e.currentTarget.style.display = 'none';
          const sibling = e.currentTarget.nextElementSibling;
          if (sibling) sibling.classList.remove('hidden');
        }}
      />
    );
  }

  const initials = getProductInitials(name);

  return (
    <div
      className={`${className} flex items-center justify-center bg-gradient-to-br from-emerald-500/30 to-teal-600/20 border border-emerald-500/20 text-emerald-200 font-black ${textClassName}`}
      aria-label={name || 'Product'}
    >
      {initials}
    </div>
  );
};
