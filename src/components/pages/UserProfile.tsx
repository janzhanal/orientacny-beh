import { IonButtons, IonContent } from "@ionic/react";
import { memo } from "react";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router-dom";

import { Header, Refresher, SaveButton } from "@/components/ui/Design";
import { UserApi } from "@/utils/api";
import Content, { RenderComponent, StatefulForm, useStatefulForm } from "../controllers/Content";
import { useModal } from "../ui/Modals";
import { ProfileForm, useProfileSave } from "./Profile";
import { Page } from "@/components/ui/Page";

export default () => <Content Render={UserProfile} fetchContent={({ user_id }) => UserApi.user_profile(+user_id)} />;

const UserProfile: RenderComponent<typeof UserApi.user_profile> = memo(({ content, onUpdate }) => {
  const { t } = useTranslation();
  const { user_id } = useParams() as { user_id: string };
  const { actionFeedbackModal } = useModal();
  const formRef = useStatefulForm();

  const handleSubmit = useProfileSave(content, actionFeedbackModal, (changes) => UserApi.user_profile_update(+user_id, changes), {
    success: t("users.profile.updateSuccess"),
    error: t("users.profile.updateError"),
    noChanges: t("profile.noChanges"),
  });

  return (
    <Page>
      <Header title={t("users.profile.title")} defaultHref={`/tabs/users/${user_id}`}>
        <IonButtons slot="end">
          <SaveButton onClick={() => formRef.current?.submit()} />
        </IonButtons>
      </Header>
      <IonContent>
        <Refresher onUpdate={onUpdate} />
        <StatefulForm Render={ProfileForm} content={content} onSubmit={handleSubmit} />
      </IonContent>
    </Page>
  );
});
