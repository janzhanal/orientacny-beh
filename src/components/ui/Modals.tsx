import { AlertButton, AlertOptions, OverlayEventDetail } from "@ionic/core";
import { ToastOptions, useIonAlert, useIonLoading, useIonToast } from "@ionic/react";
import i18next from "i18next";
import { useCallback, useMemo, useRef } from "react";

// resolved on use, so the buttons follow the current language
const cancelButton = (): AlertButton => ({ text: i18next.t("basic.cancel"), role: "cancel" });
const okButton = (): AlertButton => ({ text: i18next.t("basic.ok"), role: "ok" });

const buttonDismissed = <T,>(event: CustomEvent<OverlayEventDetail<T>>) => event.detail.role === "ok";

export const useModal = () => {
  const [presentAlert] = useIonAlert();
  const [presentLoading, dismissLoading] = useIonLoading();
  const [presentToast] = useIonToast();

  const modal = useCallback(
    ({ header, message, ...options }: AlertOptions) => {
      return new Promise<CustomEvent<OverlayEventDetail<any>>>((onDidDismiss) => {
        return presentAlert({
          header: header && header + "",
          message: message && message + "",
          onWillPresent: (event) => ((event.target as any).style.zIndex -= -20000),
          onDidDismiss,
          ...options,
        });
      });
    },
    [presentAlert]
  );

  const toast = useCallback(
    ({ message, ...options }: ToastOptions) => {
      return new Promise<CustomEvent<OverlayEventDetail<any>>>((onDidDismiss) => {
        return presentToast({
          message,
          swipeGesture: "vertical",
          positionAnchor: "ion-tab-bar",
          position: "bottom",
          onDidDismiss,
          ...options,
        });
      });
    },
    [presentToast]
  );

  const alertModal = useCallback(
    (message: string, header?: string) => modal({ header: header || message, message: (header && message) || "", buttons: [okButton()] }).then((event) => buttonDismissed(event)),
    [modal]
  );
  // title: what failed (translated); detail: why, usually the server's message
  const errorModal = useCallback(
    (title: string, detail?: string) =>
      modal({ header: title || detail, message: (title && detail) || "", buttons: [okButton()] }).then((event) => buttonDismissed(event)),
    [modal]
  );
  const confirmModal = useCallback(
    (message: string, header?: string) => modal({ header: header || message, message: (header && message) || "", buttons: [cancelButton(), okButton()] }).then((event) => buttonDismissed(event)),
    [modal]
  );
  const toastModal = useCallback((message: string) => toast({ message, duration: 3000 }), [toast]);

  // Ionic's useIonLoading present()/dismiss() has a re-entrancy race: two
  // overlapping calls can each create their own overlay, after which one
  // dismiss() clears the ref to the *other* overlay, orphaning the first one
  // on screen forever. Chaining every call onto a shared queue means only
  // one present()/dismiss() pair is ever in flight, so it can't happen.
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  // resolves to false when func failed (the error is already shown)
  const actionFeedbackModal = useCallback(
    <F extends (...args: any[]) => Promise<string | undefined | null | void>>(func: F, errorHeader: string = "") => {
      return (...args: Parameters<F>) => {
        const result = queue.current.then(async () => {
          let succeeded = true;
          await presentLoading();

          try {
            const value = await func(...args);
            value && toastModal(value);
          } catch (error: any) {
            succeeded = false;
            error && errorModal(errorHeader, error);
          }

          await dismissLoading();
          return succeeded;
        });
        queue.current = result;
        return result;
      };
    },
    [presentLoading, dismissLoading, toastModal, errorModal]
  );

  // Same error/success reporting as actionFeedbackModal, but never touches
  // presentLoading/dismissLoading. For handlers triggered by background
  // events (push listeners, deep links) rather than a direct user tap,
  // where a full-screen loading overlay isn't warranted and there's nothing
  // to serialize against Ionic's racy overlay ref.
  const backgroundActionFeedback = useCallback(
    <F extends (...args: any[]) => Promise<string | undefined | null | void>>(func: F, errorHeader: string = "") => {
      return async (...args: Parameters<F>) => {
        try {
          const value = await func(...args);
          value && toastModal(value);
        } catch (error: any) {
          error && errorModal(errorHeader, error);
        }
      };
    },
    [toastModal, errorModal]
  );

  return useMemo(
    () => ({
      alertModal,
      errorModal,
      confirmModal,
      actionFeedbackModal,
      backgroundActionFeedback,
      toastModal,
    }),
    [alertModal, errorModal, confirmModal, actionFeedbackModal, backgroundActionFeedback, toastModal]
  );
};
