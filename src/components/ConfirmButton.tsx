"use client";

import type { ReactNode } from "react";

export function ConfirmButton({
  children,
  message = "确定要执行此操作吗？",
  className = "btn btn-danger-ghost btn-sm",
  formAction,
}: {
  children: ReactNode;
  message?: string;
  className?: string;
  formAction?: string | ((formData: FormData) => void | Promise<void>);
}) {
  return (
    <button
      type="submit"
      className={className}
      formAction={formAction}
      onClick={(event) => {
        if (!window.confirm(message)) event.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
