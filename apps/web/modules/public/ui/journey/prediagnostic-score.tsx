import { domainIds, type DomainId, type MaturityScore } from "@matricia/prediagnostic-engine";
import { getAdaptivePrediagnosticCopy } from "@/modules/public/data/prediagnostic/copy";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import styles from "./diagnostic-premium.module.css";

/** Floored, so that the note on screen never reaches a band threshold the exact note has not reached. */
const whole = (value: number) => Math.floor(value);

/** Note out of 100, overall and by dimension. Every value is written; a bar only repeats it. */
export function PrediagnosticScore({ locale, score, domainName }: { locale: Locale; score: MaturityScore; domainName: (id: DomainId) => string }) {
  const copy = getAdaptivePrediagnosticCopy(locale).score;
  const evaluated = score.dimensions.filter((dimension) => dimension.score !== null).length;
  return (
    <div className={styles.scoreBlock} data-score={score.overall === null ? "none" : whole(score.overall)}>
      <h2>{copy.title}</h2>
      {score.overall === null || score.overallBand === null ? (
        <>
          <p className={styles.scoreTotal}><strong>{copy.toConfirm}</strong></p>
          <p className={styles.questionHelp}>{copy.needMore}</p>
        </>
      ) : (
        <>
          <p className={styles.scoreTotal}><strong dir="ltr">{whole(score.overall)} / 100</strong> <span>{copy.bands[score.overallBand]}</span></p>
          <p className={styles.questionHelp}>{copy.basis(evaluated, domainIds.length, whole(score.overallReliability))}</p>
        </>
      )}
      <ul className={styles.scoreList}>
        {domainIds.map((domain) => {
          const dimension = score.dimensions.find((entry) => entry.domain === domain);
          const note = dimension?.score ?? null;
          return (
            <li key={domain} className={styles.scoreRow} data-dimension={domain}>
              <span>{domainName(domain)}</span>
              {note === null || !dimension?.band ? (
                <span>{dimension ? copy.toConfirm : copy.notEvaluated}</span>
              ) : (
                <span><strong dir="ltr">{whole(note)} / 100</strong> · {copy.bands[dimension.band]}</span>
              )}
              {note === null ? null : <span className={styles.scoreTrack} aria-hidden="true"><span className={styles.scoreFill} style={{ width: `${whole(note)}%` }} /></span>}
              {dimension ? (
                <span className={styles.scoreMeta}>{copy.answers(dimension.answered + dimension.unknown)}{dimension.capped ? ` · ${copy.capped}` : ""}</span>
              ) : null}
            </li>
          );
        })}
      </ul>
      <p className={styles.note}>{copy.disclaimer}</p>
    </div>
  );
}
