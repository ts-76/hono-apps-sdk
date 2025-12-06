import { useCallback, useEffect, useState } from "hono/jsx";
import { useOpenAiGlobal } from "./use-openai-global";
import type { UnknownObject, UpdateStateFunction } from "./types";

export function useWidgetState<T extends UnknownObject>(
  defaultState: T | (() => T)
): readonly [T, (state: UpdateStateFunction<T>) => void];
export function useWidgetState<T extends UnknownObject>(
  defaultState?: T | (() => T | null) | null
): readonly [T | null, (state: UpdateStateFunction<T | null>) => void];
export function useWidgetState<T extends UnknownObject>(
  defaultState?: T | (() => T | null) | null
): readonly [T | null, (state: UpdateStateFunction<T | null>) => void] {
  const widgetStateFromWindow = useOpenAiGlobal("widgetState") as T;

  const [widgetState, _setWidgetState] = useState<T | null>(() => {
    if (widgetStateFromWindow != null) {
      return widgetStateFromWindow;
    }

    return typeof defaultState === "function"
      ? defaultState()
      : defaultState ?? null;
  });

  useEffect(() => {
    _setWidgetState(widgetStateFromWindow);
  }, [widgetStateFromWindow]);

  const setWidgetState = useCallback(
    (state: UpdateStateFunction<T | null>) => {
      _setWidgetState((prevState) => {
        const nextState =
          (typeof state === "function"
        ? (state as (currentState: T | null) => T | null)(prevState)
        : state) ?? null;

        if (nextState != null) {
          window?.openai?.setWidgetState?.(nextState);
        }

        return nextState;
      });
    },
    [typeof window !== "undefined" && window.openai ? window.openai.setWidgetState : undefined]
  );

  return [widgetState, setWidgetState] as const;
}
