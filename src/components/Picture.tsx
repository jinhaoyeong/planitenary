import { useEffect, useState, type ImgHTMLAttributes } from 'react';
import { ImageOff } from 'lucide-react';

/** A picture that says so when it can't be opened, instead of a torn page; it tries again once there is signal. */
export const Picture = ({ src, alt = '', className, isLarge = false, ...rest }: ImgHTMLAttributes<HTMLImageElement> & { isLarge?: boolean }) => {
  const [missing, setMissing] = useState<string | null>(null);

  useEffect(() => {
    if (missing === null) return undefined;
    const again = () => setMissing(null);
    window.addEventListener('online', again);
    return () => window.removeEventListener('online', again);
  }, [missing]);

  if (missing !== null && missing === src) {
    return (
      <span className={isLarge ? 'picture-missing is-large' : 'picture-missing'} role="img" aria-label={`${alt || 'Picture'}, can’t be opened right now`}>
        <ImageOff className="w-6 h-6" aria-hidden="true" />
        <span>Can’t open it right now</span>
      </span>
    );
  }
  return <img {...rest} src={src} alt={alt} className={className} onError={() => setMissing(src ?? '')} />;
};
