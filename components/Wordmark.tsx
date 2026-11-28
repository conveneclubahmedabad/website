import Image from "next/image";
import Link from "next/link";

/** Star mark + club name. Uses the reversed logo (navy shown as white) so it reads on the dark site. */
export function Wordmark({ priority = false }: { priority?: boolean }) {
  return (
    <Link className="club-wordmark" href="/">
      <span className="club-logo-tile" aria-hidden="true">
        <Image src="/logo-mark-dark.png" alt="" width={34} height={36} sizes="36px" preload={priority} />
      </span>
      <span className="club-wordmark-name">Convene Club</span>
    </Link>
  );
}

/** Full "Convene Club · Ahmedabad" logo, reversed for the dark site, transparent background. */
export function FullLogo() {
  return (
    <Link className="club-footer-logo" href="/">
      <Image src="/logo-full-dark.png" alt="Convene Club Ahmedabad" width={192} height={154} sizes="192px" />
    </Link>
  );
}
