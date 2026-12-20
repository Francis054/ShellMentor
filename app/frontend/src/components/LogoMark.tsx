/* The ShellMentor mark: a terminal prompt ">" with a gold cursor and the
 * mentor's guiding star, on a dark tile with a Ghana flag stripe. Source of
 * truth: app/brand/build_brand.py (logo/shellmentor-mark.svg). */
import { useId } from 'react';

export default function LogoMark({ size = 36, title }: { size?: number; title?: string }) {
  const clip = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      role={title ? 'img' : 'presentation'}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      style={{ display: 'block', flexShrink: 0 }}
    >
      <rect width="512" height="512" rx="112" fill="#0F1A14" />
      <rect x="6" y="6" width="500" height="500" rx="106" fill="none" stroke="#1F3B2B" strokeWidth="4" />
      <path d="M118 150 L246 256 L118 362" fill="none" stroke="#35C47C" strokeWidth="62" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="282" y="330" width="126" height="52" rx="14" fill="#FCD116" />
      <path
        d="M378.00,92.00 L392.32,130.29 L433.16,132.08 L401.17,157.53 L412.09,196.92 L378.00,174.36 L343.91,196.92 L354.83,157.53 L322.84,132.08 L363.68,130.29 Z"
        fill="#FCD116"
      />
      <clipPath id={clip}>
        <rect width="512" height="512" rx="112" />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <rect x="0" y="482" width="170.7" height="30" fill="#CE1126" />
        <rect x="170.7" y="482" width="170.7" height="30" fill="#FCD116" />
        <rect x="341.3" y="482" width="171.7" height="30" fill="#006B3F" />
      </g>
    </svg>
  );
}
