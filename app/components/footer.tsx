import Link from "./link";

export type Props = {
  version?: string;
  admin?: boolean;
};

export default function Footer({ version, admin }: Props) {
  return (
    <footer className="mt-16 mb-10 xl:mb-0 pt-6 border-t border-border-light dark:border-border-dark flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between text-sm text-secondary-light dark:text-secondary-dark print:hidden">
      <p>
        Vanguard
        {version && <span className="ml-2 font-mono text-xs">{version.substring(0, 7)}</span>}
      </p>
      <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2">
        <Link to="/about">About</Link>
        {admin && <Link to="/admin">Admin</Link>}
        <a
          href="https://github.com/getsentry/vanguard"
          className="text-link-light dark:text-link-dark hover:underline"
        >
          GitHub
        </a>
      </nav>
    </footer>
  );
}
