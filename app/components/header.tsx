import { Link } from "react-router";
import { PlusIcon } from "@radix-ui/react-icons";
import Logo from "~/icons/Logo";
import IconHamburger from "~/icons/IconHamburger";
import Button from "./button";

export default function Header({
  user,
  showSidebar = false,
  handleSidebar,
}: {
  user?: any;
  showSidebar?: boolean;
  handleSidebar?: () => void;
}) {
  return (
    <div className="flex py-6 sm:py-12 xl:py-18 gap-3 items-center">
      {/* The logo shrinks first so the header fits on narrow phones. */}
      <Link to="/" className="block flex-1 min-w-0">
        <Logo className="block w-full max-w-[185px] h-auto text-primary-light dark:text-primary-dark" />
      </Link>
      {!!user && (
        // Just a "+" on phones, to leave room for the logo and menu.
        <Button
          as={Link}
          to="/new-post"
          mode="primary"
          size="sm"
          aria-label="New Post"
          className="shrink-0 size-11 justify-center sm:w-auto sm:h-auto"
        >
          <PlusIcon className="sm:hidden" width={18} height={18} aria-hidden />
          <span className="hidden sm:inline">+ New Post</span>
        </Button>
      )}
      {!!handleSidebar && (
        <button
          type="button"
          className="relative z-[1000] -mr-1.5 flex size-11 shrink-0 items-center justify-center xl:hidden"
          aria-label={showSidebar ? "Close menu" : "Open menu"}
          aria-expanded={showSidebar}
          onClick={handleSidebar}
        >
          <IconHamburger height={32} showSidebar={showSidebar} />
        </button>
      )}
    </div>
  );
}
