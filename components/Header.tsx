// components/Header.tsx
import Image from "next/image";
import Link from "next/link";

export default function Header() {
  return (
    <header className="w-full py-6">
      <div className="container mx-auto px-6 flex justify-center">
        <Link href="/" aria-label="BGYCC home">
          {/* Replace "/placeholder-logo.svg" with the filename you prefer from /public */}
          <Image
            src="/icon.png"
            alt="BGYCC logo"
            width={120}
            height={120}
            priority
            className="object-contain"
          />
	<p className="mt-2 text-sm text-muted">...</p>
        </Link>
      </div>
    </header>
  );
}

