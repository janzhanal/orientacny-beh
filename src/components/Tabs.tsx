import { IonIcon, IonLabel, IonRouterOutlet, IonTabBar, IonTabButton, IonTabs } from "@ionic/react";
import { people, settings, trailSign } from "ionicons/icons";
import { ComponentType, lazy, memo, Suspense, useEffect } from "react";
import { Navigate, Route } from "react-router-dom";

import { SystemApi, UserApi } from "@/utils/api";
import { payments } from "@/utils/icons";
import { Session, Storage } from "@/utils/storage";
import i18next from "i18next";
import { useTranslation } from "react-i18next";
import NotifyListener from "./controllers/NotifyListener";
import { useModal } from "./ui/Modals";

const pageLoaders: (() => Promise<unknown>)[] = [];

// Downloads the code of all pages in advance. Otherwise the first visit of a page waits for the network
// with the old page still on screen and its back button dead (the URL has already changed).
const preloadPages = () => pageLoaders.forEach((load) => load().catch(() => undefined)); // retried on the visit

const Wrapper = <T extends object>(func: () => Promise<{ default: ComponentType<T> }>) => {
  const Render = lazy(func);
  pageLoaders.push(func);

  return memo((props: T) => {
    // no fallback page: a spinner <IonPage> here was animated in and then replaced by the real
    // page (redraw on navigation); the current screen stays until the page code is loaded
    return (
      <Suspense fallback={null}>
        <Render {...props} />
      </Suspense>
    );
  });
};

const About = Wrapper(() => import("./pages/About"));
const Finances = Wrapper(() => import("./pages/Finances"));
const FinancesClaim = Wrapper(() => import("./pages/FinancesClaim"));
const FinancesDetail = Wrapper(() => import("./pages/FinancesDetail"));
const Notify = Wrapper(() => import("./pages/Notify"));
const Profile = Wrapper(() => import("./pages/Profile"));
const Devices = Wrapper(() => import("./pages/Devices"));
const RaceDetail = Wrapper(() => import("./pages/RaceDetail"));
const RaceNotify = Wrapper(() => import("./pages/RaceNotify"));
const Races = Wrapper(() => import("./pages/Races"));
const Settings = Wrapper(() => import("./pages/Settings"));
const UserDetail = Wrapper(() => import("./pages/UserDetail"));
const UserNotify = Wrapper(() => import("./pages/UserNotify"));
const UserNotifyEveryone = Wrapper(() => import("./pages/UserNotifyEveryone"));
const UserProfile = Wrapper(() => import("./pages/UserProfile"));
const UserDevices = Wrapper(() => import("./pages/UserDevices"));
const UserRaces = Wrapper(() => import("./pages/UserRaces"));
const Users = Wrapper(() => import("./pages/Users"));
const UserStatistics = Wrapper(() => import("./pages/UserStatistics"));

export default memo(() => {

  const isLoggedIn = Storage.useStorage((s) => s.isLoggedIn);
  const allowNotify = Storage.useStorage((s) => s.preferences.activeNotify);
  const { backgroundActionFeedback } = useModal();

  useEffect(preloadPages, []);

  useEffect(() => {
    if (!isLoggedIn) {
      return;
    }

    backgroundActionFeedback(async () => {
      SystemApi.device_update();

      const [policies, managing] = await Promise.all([UserApi.my_policies(), UserApi.my_managing()]);

      Session.update((s) => {
        s.policies = {
          adm: policies.policy_adm,
          adm_small: policies.policy_adm_small,
          news: policies.policy_news,
          regs: policies.policy_regs,
          fin: policies.policy_fin,
          // older APIs do not send the field: keep the tab
          finances: policies.finances_enabled !== false,
          mng_big: policies.policy_mng_big,
          mng_small: policies.policy_mng_small,
        };
        s.managingIds = managing.map((child) => child.user_id);
      });
    }, i18next.t("api.policiesLoadError"))();
  }, [isLoggedIn, backgroundActionFeedback]);

  if (!isLoggedIn) return <Navigate to="/login" replace />;

  return (
    <>
      <Tabs />
      {allowNotify && <NotifyListener />}
    </>
  );
});

const Tabs = memo(() => {
  const { t } = useTranslation();
  const financesEnabled = Session.useState((s) => s.policies.finances);

  return (
    <IonTabs>
      <IonRouterOutlet>
        <Route path="races" element={<Races />} />
        <Route path="races/:race_id" element={<RaceDetail />} />
        <Route path="races/:race_id/notify" element={<RaceNotify />} />
        <Route path="settings" element={<Settings />} />
        <Route path="settings/profile" element={<Profile />} />
        <Route path="settings/devices" element={<Devices />} />
        <Route path="settings/notify" element={<Notify />} />
        <Route path="settings/about" element={<About />} />
        <Route path="finances" element={<Finances />} />
        <Route path="finances/:fin_id" element={<FinancesDetail />} />
        <Route path="finances/:fin_id/claim" element={<FinancesClaim />} />
        <Route path="users" element={<Users />} />
        <Route path="users/:user_id" element={<UserDetail />} />
        <Route path="users/:user_id/races" element={<UserRaces />} />
        <Route path="users/:user_id/notify" element={<UserNotify />} />
        <Route path="users/:user_id/profile" element={<UserProfile />} />
        <Route path="users/:user_id/devices" element={<UserDevices />} />
        <Route path="users/notify" element={<UserNotifyEveryone />} />
        <Route path="users/statistics" element={<UserStatistics />} />
        <Route index element={<Navigate to="/tabs/races" replace />} />
      </IonRouterOutlet>
      <IonTabBar slot="bottom" id="ion-tab-bar">
        <IonTabButton tab="races" href="/tabs/races">
          <IonIcon icon={trailSign} />
          <IonLabel>{t("races.title")}</IonLabel>
        </IonTabButton>
        {financesEnabled && (
          <IonTabButton tab="finances" href="/tabs/finances">
            <IonIcon src={payments} />
            <IonLabel>{t("finances.title")}</IonLabel>
          </IonTabButton>
        )}
        <IonTabButton tab="users" href="/tabs/users">
          <IonIcon src={people} />
          <IonLabel>{t("users.title")}</IonLabel>
        </IonTabButton>
        <IonTabButton tab="settings" href="/tabs/settings">
          <IonIcon src={settings} />
          <IonLabel>{t("settings.title")}</IonLabel>
        </IonTabButton>
      </IonTabBar>
    </IonTabs>
  );
});
