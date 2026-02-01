import Link from 'next/link';

export default function SecretAccessButton() {
    return (
        <Link href="/login" className="secret-access" aria-label="Acesso ao editor">
            <span className="secret-access__dot" />
        </Link>
    );
}
