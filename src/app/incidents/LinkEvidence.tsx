import type { LinkView } from "@/db/queries/links";
import { formatTime } from "./format";
import styles from "./incidents.module.css";

/** TfL often opens a reason with "<Line> Line:", which repeats the line name shown beside it. */
function stripLinePrefix(reason: string, lineName: string): string {
  const prefix = new RegExp(`^${lineName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}( line)?:\\s*`, "i");
  return reason.replace(prefix, "");
}

/** Why the app thinks two disruptions share a cause. */
export function LinkEvidence({ link }: { link: LinkView }) {
  const apart =
    link.minutesApart === 0
      ? "Started at the same time"
      : `Started ${link.minutesApart} minute${link.minutesApart === 1 ? "" : "s"} apart`;

  return (
    <div className={styles.evidence}>
      <p className={styles.evidenceSummary}>
        Both name <strong>{link.place}</strong>. {apart}.
      </p>
      <table>
        <thead>
          <tr>
            <th>Line</th>
            <th>Started</th>
            <th>Reason</th>
          </tr>
        </thead>
        <tbody>
          {link.sides.map((side) => (
            <tr key={side.lineId}>
              <td className={styles.lineName}>{side.lineName}</td>
              <td className={styles.time}>{formatTime(side.startedAt)}</td>
              <td className={styles.reason}>{stripLinePrefix(side.reason, side.lineName)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
