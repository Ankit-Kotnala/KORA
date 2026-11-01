import Link from "next/link";

type KoraLogoProps = {
  className?: string;
  href?: string;
};

function LogoArtwork() {
  return <>
    <svg className="kora-logo-mark" viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <path d="M6.5 3.75h20l7 7v25.5h-27z" stroke="currentColor" strokeWidth="1.15" />
      <path d="M9.5 7v26.25h21" stroke="currentColor" strokeWidth=".8" strokeDasharray="1.25 2.2" opacity=".62" />
      <path d="M15 12v16m0-8 12-8m-12 8 12 8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M25 25.4 28 28" stroke="#6178b7" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
    <span className="kora-logo-word">KORA</span>
  </>;
}

export default function KoraLogo({ className = "", href }: KoraLogoProps) {
  const classes = `kora-logo ${className}`.trim();

  if (href) {
    return <Link href={href} className={classes} aria-label="KORA home"><LogoArtwork /></Link>;
  }

  return <span className={classes} role="img" aria-label="KORA"><LogoArtwork /></span>;
}
