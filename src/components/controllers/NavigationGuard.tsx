import { RefObject, useContext, useEffect, useLayoutEffect } from "react";
import { UNSAFE_NavigationContext } from "react-router-dom";

// Asks before unsaved edits are left. React Router offers this (useBlocker) only for its data routers,
// which Ionic does not use, so leaving is stopped here: push/replace on the router's history object,
// browser back/forward in the popstate event, before the router and Ionic see it.

export type Guard = {
  isDirty: () => boolean;
  // resolves to true when the edits may be thrown away
  confirm: () => Promise<boolean>;
  discard: () => void;
};

const guards = new Set<RefObject<Guard>>();
const findDirty = () => Array.from(guards).find((guard) => guard.current.isDirty())?.current;

export const useNavigationGuard = (guard: RefObject<Guard>) => {
  useEffect(() => {
    guards.add(guard);
    return () => {
      guards.delete(guard);
    };
  }, [guard]);
};

// position of the current entry, stored by React Router; survives a page reload
const getIndex = (): number | null => window.history.state?.idx ?? null;

// Used once, inside the router.
export const NavigationGuard = () => {
  const { navigator } = useContext(UNSAFE_NavigationContext);

  useLayoutEffect(() => {
    const { push, replace } = navigator;
    let index = getIndex();
    let asking = false;
    let reverted: (() => void) | null = null;

    const ask = async (guard: Guard, resume: () => void, ready?: Promise<void>) => {
      if (asking) return;
      asking = true;

      try {
        const confirmed = await guard.confirm();
        await ready;

        if (confirmed) {
          guard.discard();
          resume();
        } else {
          // Ionic has already prepared the transition of the stopped navigation and would use it for the
          // next one; navigating to the current page makes it forget
          const { pathname, search, hash } = window.location;
          replace(pathname + search + hash, window.history.state?.usr);
        }
      } finally {
        asking = false;
      }
    };

    const guarded =
      (navigate: typeof push): typeof push =>
      (...args) => {
        const proceed = () => {
          navigate(...args);
          index = getIndex();
        };
        const guard = findDirty();

        if (guard) ask(guard, proceed);
        else proceed();
      };

    const handlePopState = (event: PopStateEvent) => {
      // the browser is back on the page with the edits
      if (reverted) {
        event.stopImmediatePropagation();
        reverted();
        reverted = null;
        return;
      }

      const next = getIndex();
      const guard = findDirty();

      if (!guard || next === null || index === null || next === index) {
        index = next;
        return;
      }

      // the browser has already moved: return, and repeat the move when the user agrees
      event.stopImmediatePropagation();
      const delta = next - index;
      const ready = new Promise<void>((resolve) => (reverted = resolve));
      window.history.go(-delta);
      ask(guard, () => window.history.go(delta), ready);
    };

    Object.assign(navigator, { push: guarded(push), replace: guarded(replace) });
    window.addEventListener("popstate", handlePopState, { capture: true });

    return () => {
      Object.assign(navigator, { push, replace });
      window.removeEventListener("popstate", handlePopState, { capture: true });
    };
  }, [navigator]);

  return null;
};
