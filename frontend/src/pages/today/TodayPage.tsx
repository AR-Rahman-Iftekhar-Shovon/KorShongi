import { useTranslation } from "react-i18next";
import { brand } from "../../config/brand";
import { dhakaHour, fmtDay } from "../../utils/format";
import { useLang } from "../../i18n/useLang";
import { StatsRow } from "./StatsRow";
import { ApprovalList } from "./ApprovalList";
import { AssistantCard } from "./AssistantCard";
import { FollowUpTable } from "./FollowUpTable";
import { MeetingList } from "./MeetingList";
import { ReplyList } from "./ReplyList";

export function TodayPage() {
  const { t } = useTranslation();
  const lng = useLang();
  const h = dhakaHour();
  const greeting = h < 12 ? t("greeting.morning") : h < 17 ? t("greeting.afternoon") : t("greeting.evening");

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(320px,380px)] lg:grid-rows-[auto_auto_auto_1fr] lg:gap-5 lg:[grid-template-areas:'head_side''stats_side''fu_side''bottom_side']">
      <header className="lg:[grid-area:head]">
        <h1 className="text-[24px] font-bold tracking-tight text-ink lg:text-[28px]">
          {greeting}, {brand.adviserName[lng]}
        </h1>
        <p className="mt-0.5 text-[13px] text-subtle">{fmtDay(new Date().toISOString(), lng)}</p>
      </header>

      <div className="lg:[grid-area:stats]">
        <StatsRow />
      </div>

      <div className="flex flex-col gap-4 lg:gap-5 lg:[grid-area:side]">
        <ApprovalList />
        <AssistantCard />
      </div>

      <div className="lg:[grid-area:fu]">
        <FollowUpTable />
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:gap-5 lg:self-start lg:[grid-area:bottom]">
        <MeetingList />
        <ReplyList />
      </div>
    </div>
  );
}
