import { useEffect, useState } from "react";
import { useParams } from "react-router";
import { useTranslation } from "react-i18next";
import { getClient, type Client } from "../../api/clients";
import { ClientForm } from "./ClientForm";

/** /clients/new adds a client, /clients/:id/edit changes one. */
export function ClientFormPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const [client, setClient] = useState<Client | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!id) return;
    let alive = true;
    setClient(null);
    setFailed(false);
    getClient(Number(id))
      .then((c) => alive && setClient(c))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [id]);

  if (!id) return <ClientForm key="new" client={null} />;
  if (failed) return <p role="alert" className="py-10 text-center text-sm font-medium text-danger">{t("clientForm.loadError")}</p>;
  if (!client) return <p className="py-10 text-center text-sm text-subtle">{t("clients.loading")}</p>;
  return <ClientForm key={client.id} client={client} />;
}
