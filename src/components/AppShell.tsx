import { initTranslation, useLoadTranslation } from "@/i18n";
import { Storage } from "@/utils/storage";
import { Capacitor, SystemBars, SystemBarsStyle } from "@capacitor/core";
import { IonApp, IonPage, IonRouterOutlet, setupIonicReact } from "@ionic/react";
import { IonReactRouter } from "@ionic/react-router";
import { Suspense, useEffect } from "react";
import { ErrorBoundary, FallbackProps } from "react-error-boundary";
import { useTranslation } from "react-i18next";
import { Navigate, Route } from "react-router-dom";
import { BrowserBack } from "./controllers/BrowserBack";
import InstallHint from "./controllers/InstallHint";
import { NavigationGuard } from "./controllers/NavigationGuard";
import Login from "./pages/Login";
import Tabs from "./Tabs";
import { Fatal, SpinnerPage } from "./ui/Design";

// iPhone browsers (and the installed web app) have their own swipe-back gesture. With Ionic's one on top,
// a swipe went back two pages, and with unsaved changes it hid the page while the URL stayed on it.
setupIonicReact({ swipeBackEnabled: false });
initTranslation();
Storage.hydrate();

const matchMediaListener = async (event: MediaQueryList | MediaQueryListEvent) => {
  if (Capacitor.isNativePlatform()) {
    SystemBars.setStyle({
      style: event.matches
        ? SystemBarsStyle.Dark // white text/icons
        : SystemBarsStyle.Light, // dark text/icons
    });
  }
};

function Fallback({ error }: FallbackProps) {
  const { t } = useTranslation();

  return (
    <IonPage>
      <Fatal title={t("api.fatalError")} subtitle={error instanceof Error && error.message ? error.message : error + ""} />
    </IonPage>
  );
}

const AppShell = () => {
  useEffect(() => {
    const matchMedia = window.matchMedia("(prefers-color-scheme: dark)");

    matchMedia.addEventListener("change", matchMediaListener);
    matchMediaListener(matchMedia);

    return () => {
      matchMedia.removeEventListener("change", matchMediaListener);
    };
  }, []);

  const isHydrated = Storage.useState((s) => s.hydrated);
  useLoadTranslation(isHydrated);

  if (!isHydrated) return <SpinnerPage />;

  return (
    <IonApp>
      <ErrorBoundary FallbackComponent={Fallback}>
        {/* the install banner takes its own space, so it never covers the tab bar or buttons */}
        <div className="flex h-full flex-col">
          <div className="app-content relative isolate min-h-0 flex-1">
            <Suspense fallback={<SpinnerPage />}>
              <IonReactRouter>
                <NavigationGuard />
                <BrowserBack />
                <IonRouterOutlet>
                  <Route path="/login" element={<Login />} />
                  <Route path="/" element={<Navigate to="/tabs" replace />} />
                  <Route path="/tabs/*" element={<Tabs />} />
                </IonRouterOutlet>
              </IonReactRouter>
            </Suspense>
          </div>
          <InstallHint />
        </div>
      </ErrorBoundary>
    </IonApp>
  );
};

export default AppShell;
