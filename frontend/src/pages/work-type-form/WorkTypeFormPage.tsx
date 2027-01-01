import { useEffect, useState } from "react";
import { useParams } from "react-router";
import { useTranslation } from "react-i18next";
import { getWorkType, listPapers, type Paper, type WorkType } from "../../api/works";
import { ErrorNotice } from "../../components/ui/ErrorNotice";
import { WorkTypeForm } from "./WorkTypeForm";

/** /settings/work-types/new adds a kind of work, /settings/work-types/:id changes one and its paper list. */
export function WorkTypeFormPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const [data, setData] = useState<{ type: WorkType | null; known: Paper[] } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    setData(null);
    setFailed(false);
    Promise.all([id ? getWorkType(Number(id)) : null, listPapers()])
      .then(([type, known]) => alive && setData({ type, known }))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [id]);

  if (failed) return <ErrorNotice>{t("workTypes.loadError")}</ErrorNotice>;
  if (!data) return <p className="py-10 text-center text-sm text-subtle">{t("clients.loading")}</p>;
  return <WorkTypeForm key={id ?? "new"} {...data} />;
}
