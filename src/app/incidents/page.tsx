import {
  getDismissedLinks,
  getIncidents,
  getSuggestedLinks,
  type Incident,
  type LinkView,
} from "@/db/queries/links";
import { hasRole, requirePageRole } from "@/lib/auth";
import { formatTime } from "./format";
import { LinkActions } from "./LinkActions";
import { LinkEvidence } from "./LinkEvidence";
import styles from "./incidents.module.css";

export const dynamic = "force-dynamic";

function DemoTag({ show }: { show: boolean }) {
  return show ? <span className={styles.demoTag}>Demo</span> : null;
}

function IncidentCard({ incident }: { incident: Incident }) {
  const names = incident.lines.map((line) => line.lineName).join(", ");
  return (
    <li className={styles.card}>
      <div className={styles.cardHeader}>
        <h3 className={styles.cardTitle}>{names}</h3>
        {incident.live && <span className={styles.tag}>Live</span>}
        <DemoTag show={incident.isSynthetic} />
      </div>
      <p className={styles.when}>
        Started {formatTime(incident.startedAt)}
        {incident.endedAt && `. Ended ${formatTime(incident.endedAt)}`}
      </p>
      {incident.links.map((link) => (
        <LinkEvidence key={link.id} link={link} />
      ))}
    </li>
  );
}

function LinkCard({ link, dismissed }: { link: LinkView; dismissed?: boolean }) {
  return (
    <li className={styles.card}>
      <div className={styles.cardHeader}>
        <h3 className={styles.cardTitle}>
          {link.sides[0].lineName} and {link.sides[1].lineName}
        </h3>
        <DemoTag show={link.isSynthetic} />
      </div>
      <LinkEvidence link={link} />
      {dismissed && link.decidedBy && link.decidedAt && (
        <p className={styles.decided}>
          Dismissed by {link.decidedBy}, {formatTime(link.decidedAt)}
        </p>
      )}
      <LinkActions id={link.id} actions={dismissed ? ["undo"] : ["confirm", "dismiss"]} />
    </li>
  );
}

function IncidentList({ incidents }: { incidents: Incident[] }) {
  return (
    <ul className={styles.list}>
      {incidents.map((incident) => (
        <IncidentCard key={incident.id} incident={incident} />
      ))}
    </ul>
  );
}

export default async function IncidentsPage() {
  const session = await requirePageRole("viewer");
  const isAdmin = hasRole(session, "admin");

  const incidents = getIncidents();
  const live = incidents.filter((incident) => incident.live);
  const past = incidents.filter((incident) => !incident.live);
  // Only read for admins, so nothing about unconfirmed links reaches anyone else's page.
  const suggested = isAdmin ? getSuggestedLinks() : [];
  const dismissed = isAdmin ? getDismissedLinks() : [];

  return (
    <main>
      <h1>Incidents</h1>
      <p className="muted">
        Disruptions on different lines that share a cause. Live incidents first, then the last 7
        days. Times are UK time.
      </p>

      {isAdmin && (
        <section>
          <h2>Suggested</h2>
          {suggested.length === 0 ? (
            <div className="panel">
              <p>No suggestions waiting.</p>
              <p className="muted">
                New suggestions appear here after each 2-minute check when two lines name the same
                station within 15 minutes.
              </p>
            </div>
          ) : (
            <ul className={styles.list}>
              {suggested.map((link) => (
                <LinkCard key={link.id} link={link} />
              ))}
            </ul>
          )}
        </section>
      )}

      {incidents.length === 0 ? (
        <section>
          {isAdmin && <h2>Confirmed incidents</h2>}
          <div className="panel">
            <p>No incidents in the last 7 days.</p>
            <p className="muted">
              {isAdmin
                ? "Confirm a suggested link and it shows here for everyone."
                : "When disruptions on different lines are confirmed to share a cause, they show here."}
            </p>
          </div>
        </section>
      ) : (
        <>
          {live.length > 0 && (
            <section>
              <h2>Live now</h2>
              <IncidentList incidents={live} />
            </section>
          )}
          {past.length > 0 && (
            <section>
              <h2>Last 7 days</h2>
              <IncidentList incidents={past} />
            </section>
          )}
        </>
      )}

      {isAdmin && (
        <section>
          <h2>Dismissed</h2>
          {dismissed.length === 0 ? (
            <p className="muted">Nothing dismissed in the last 7 days.</p>
          ) : (
            <ul className={styles.list}>
              {dismissed.map((link) => (
                <LinkCard key={link.id} link={link} dismissed />
              ))}
            </ul>
          )}
        </section>
      )}
    </main>
  );
}
