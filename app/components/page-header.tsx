import type { ComponentPropsWithoutRef } from "react";

export default function PageHeader({
  children,
  title,
  ...props
}: ComponentPropsWithoutRef<"div"> & {
  title?: string;
}) {
  return (
    <div className="mb-12 flex flex-wrap items-center gap-4" {...props}>
      {!!title && <h1 className="text-4xl grow font-serif font-medium">{title}</h1>}
      {children}
    </div>
  );
}
