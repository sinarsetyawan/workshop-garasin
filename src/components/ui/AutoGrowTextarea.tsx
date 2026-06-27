import * as React from "react";
import { cn } from "@/lib/utils";

export type AutoGrowTextareaProps =
  React.TextareaHTMLAttributes<HTMLTextAreaElement>;

/**
 * Textarea yang tingginya otomatis menyesuaikan isi (border tumbuh saat mengetik),
 * lalu mulai scroll setelah mencapai batas maksimum (max-h). Resize manual dimatikan.
 * Tinggi disesuaikan juga saat `value` diisi programatik (mis. mode Edit form).
 */
const AutoGrowTextarea = React.forwardRef<
  HTMLTextAreaElement,
  AutoGrowTextareaProps
>(({ className, value, ...props }, ref) => {
  const innerRef = React.useRef<HTMLTextAreaElement | null>(null);

  const setRefs = React.useCallback(
    (node: HTMLTextAreaElement | null) => {
      innerRef.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) (ref as React.MutableRefObject<HTMLTextAreaElement | null>).current = node;
    },
    [ref]
  );

  React.useLayoutEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={setRefs}
      value={value}
      className={cn(
        "resize-none overflow-y-auto max-h-40",
        className
      )}
      {...props}
    />
  );
});
AutoGrowTextarea.displayName = "AutoGrowTextarea";

export { AutoGrowTextarea };
