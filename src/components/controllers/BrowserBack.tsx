import { isPlatform } from "@ionic/react";
import { useContext, useLayoutEffect } from "react";
import { UNSAFE_NavigationContext } from "react-router-dom";

const setAnimated = (animated: boolean) => document.querySelectorAll("ion-router-outlet").forEach((outlet) => (outlet.animated = animated));

// The swipe back of iPhone browsers moves the page itself and only then tells the app. Ionic's own transition
// after it looked like going back twice, so moves made by the browser are not animated there.
// Moves made by the app (links, back buttons) go through the router's history object and stay animated.
//
// Used once, inside the router and after NavigationGuard, which stops some of the popstate events.
export const BrowserBack = () => {
  const { navigator } = useContext(UNSAFE_NavigationContext);

  useLayoutEffect(() => {
    const { push, replace, go } = navigator;
    let byApp = false;

    const handlePopState = (event: PopStateEvent) => {
      setAnimated(byApp || !(event.hasUAVisualTransition || isPlatform("ios")));
      byApp = false;
    };

    Object.assign(navigator, {
      push: (...args: Parameters<typeof push>) => {
        setAnimated(true);
        push(...args);
      },
      replace: (...args: Parameters<typeof replace>) => {
        setAnimated(true);
        replace(...args);
      },
      go: (delta: number) => {
        byApp = true;
        go(delta);
      },
    });
    window.addEventListener("popstate", handlePopState, { capture: true });

    return () => {
      Object.assign(navigator, { push, replace, go });
      window.removeEventListener("popstate", handlePopState, { capture: true });
    };
  }, [navigator]);

  return null;
};
