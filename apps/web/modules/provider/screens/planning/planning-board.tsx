import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import Link from "@/modules/shared/ui/intent-link";
import { CalendarCheck,CalendarDays } from "lucide-react";
import { plural } from "@/modules/shared/lib/format/plural";
import { WorkspaceEmpty,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { eventHourLabel,eventsForDay,isAllDayEvent,type PlanningEvent,type PlanningKind } from "@/modules/provider/data/planning/events";

const tones: Record<PlanningKind, "peach" | "violet" | "mint" | "sky"> = {
  consultation: "peach",
  quote: "violet",
  milestone: "mint",
  document: "sky",
  invoice: "peach",
  renewal: "sky",
};

export function PlanningWeekBoard({
  locale,
  events,
  incomplete,
  days,
  today,
  prevHref,
  nextHref,
  todayHref,
}: {
  locale: Locale;
  events: readonly PlanningEvent[];
  incomplete: boolean;
  days: readonly string[];
  today: string;
  prevHref: string;
  nextHref: string;
  todayHref: string;
}) {
  const ar = locale === "ar";
  const range = casablancaDateFormat(ar ? "ar-MA" : "fr-MA", { day: "numeric", month: "long", year: "numeric" });
  const weekday = casablancaDateFormat(ar ? "ar-MA" : "fr-MA", { weekday: "long" });
  const dayNumber = casablancaDateFormat(ar ? "ar-MA" : "fr-MA", { day: "numeric", month: "short" });
  const first = days[0]!;
  const last = days[6]!;
  const weekEvents = days.flatMap((day) => eventsForDay(events, day));

  return (
    <main className="client-page client-stack provider-planning">
      <section className="client-card client-stack" aria-labelledby="planning-week">
        <WorkspaceHeading
          id="planning-week"
          Icon={CalendarDays}
          title={`${ar ? "من" : "Du"} ${range.format(new Date(`${first}T12:00:00.000Z`))} ${ar ? "إلى" : "au"} ${range.format(new Date(`${last}T12:00:00.000Z`))}`}
          detail={ar ? "التوقيت المحلي للمغرب" : "Heure du Maroc"}
        >
          <nav className="ws-actions" aria-label={ar ? "أسبوع" : "Semaine"}>
            <Link href={prevHref} className="admin-soft-cta">
              {ar ? "السابق" : "Semaine précédente"}
            </Link>
            <Link href={todayHref} className="admin-primary-cta">
              {ar ? "اليوم" : "Aujourd’hui"}
            </Link>
            <Link href={nextHref} className="admin-soft-cta">
              {ar ? "التالي" : "Semaine suivante"}
            </Link>
          </nav>
        </WorkspaceHeading>
      </section>
      {weekEvents.length === 0 ? (
        <WorkspaceEmpty
          Icon={CalendarCheck}
          title={incomplete ? (ar ? "تخطيط غير مكتمل" : "Planning incomplet") : ar ? "أسبوع بلا مواعيد" : "Rien de prévu cette semaine"}
          detail={
            incomplete
              ? ar
                ? "لم يُحمّل أي موعد معروف لهذا الأسبوع. التخطيط غير مكتمل."
                : "Nous n’avons pas pu lire toutes les échéances. D’autres peuvent exister."
              : ar
                ? "لا طلب ولا مرحلة ولا فاتورة يحل أجلها. غيروا الأسبوع لرؤية ما يلي."
                : "Aucune demande, aucun jalon ni aucune facture n’arrive à échéance. Changez de semaine pour voir la suite."
          }
        />
      ) : null}
      <section className="provider-planning-week" aria-label={ar ? "تخطيط الأسبوع" : "Planning de la semaine"} data-empty={weekEvents.length === 0 ? "true" : undefined}>
        {days.map((day) => {
          const dayEvents = eventsForDay(events, day);
          const emptyDay = dayEvents.length === 0;
          return (
            <article key={day} className="client-card provider-planning-day" data-today={day === today ? "true" : "false"} data-empty={emptyDay ? "true" : undefined}>
              <header>
                <h2>
                  <span>{weekday.format(new Date(`${day}T12:00:00.000Z`))}</span> {dayNumber.format(new Date(`${day}T12:00:00.000Z`))}
                </h2>
                {emptyDay ? (
                  weekEvents.length === 0 ? (
                    <p className="provider-planning-day-empty">{ar ? "لا شيء" : "Rien"}</p>
                  ) : (
                    <p className="provider-planning-day-empty">{incomplete ? (ar ? "قائمة غير مكتملة" : "Liste incomplète") : ar ? "لا شيء" : "Rien"}</p>
                  )
                ) : (
                  <p>
                    {plural(
                      dayEvents.length,
                      locale,
                      incomplete ? { one: "{n} échéance connue", other: "{n} échéances connues" } : { one: "{n} échéance", other: "{n} échéances" },
                      incomplete
                        ? { one: "موعد واحد معروف", two: "موعدان معروفان", few: "{n} مواعيد معروفة", other: "{n} موعداً معروفاً" }
                        : { one: "موعد واحد", two: "موعدان", few: "{n} مواعيد", other: "{n} موعداً" },
                    )}
                  </p>
                )}
              </header>
              {emptyDay ? null : (
                <ul className="provider-planning-events">
                  {dayEvents.map((event) => (
                    <li key={event.id}>
                      <span className="client-status-chip" data-tone={tones[event.kind]}>
                        {event.kindLabel}
                      </span>
                      <Link href={event.href}>{event.label}</Link>
                      <small>{isAllDayEvent(event.dueAt) ? ar ? "اليوم كاملاً" : "Toute la journée" : <bdi>{eventHourLabel(event.dueAt, locale)}</bdi>}</small>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          );
        })}
      </section>
    </main>
  );
}
