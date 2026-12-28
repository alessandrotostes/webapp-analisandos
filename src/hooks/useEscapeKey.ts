import { useEffect, useRef } from "react";

/** Executa `onEscape` ao pressionar a tecla Escape enquanto `enabled` for verdadeiro. */
export function useEscapeKey(enabled: boolean, onEscape: () => void): void {
  const cbRef = useRef(onEscape);
  cbRef.current = onEscape;

  useEffect(() => {
    if (!enabled) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") cbRef.current();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [enabled]);
}
