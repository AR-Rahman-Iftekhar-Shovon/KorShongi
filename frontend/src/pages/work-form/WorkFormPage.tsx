import { useEffect, useState } from "react";
import { useParams } from "react-router";
import { useTranslation } from "react-i18next";
import { getClient, type Client } from "../../api/clients";
import { getWork, listWorkTypes, type Work, type WorkType } from "../../api/works";
import { ErrorNotice } from "../../components/ui/ErrorNotice";
import { WorkForm } from "./WorkForm";

/** /clients/:id/works/new starts a work, /clients/:id/works/:workId/edit changes one. */
export function WorkFormPage() {
  const { t } = useTranslation();
  const { id, workId } = useParams();
  const [data, setData] = useState<{ client: Client; types: WorkType[]; work: Work | null } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    setData(null);
    setFailed(false);
    Promise.all([getClient(Number(id)), listWorkTypes(), workId ? getWork(Number(workId)) : null])
      .then(([client, types, work]) => alive && setData({ client, types, work }))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [id, workId]);

  if (failed) return <ErrorNotice>{t("works.loadError")}</ErrorNotice>;
  if (!data) return <p className="py-10 text-center text-sm text-subtle">{t("clients.loading")}</p>;
  return <WorkForm key={workId ?? "new"} {...data} />;
}
