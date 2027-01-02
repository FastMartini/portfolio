import { waypoints } from "../content/waypoints";
import { AwardStamp } from "./award-stamp";
import { PortfolioLink } from "./portfolio-link";

function ArrowIcon() {
  return <svg aria-hidden="true" viewBox="0 0 20 20"><path d="M4 10h11M11 5l5 5-5 5" /></svg>;
}

// One canonical rendering for the List View and Waypoint Panel. Only the panel
// prints the number, because List View already shows it on the trail.
export function WaypointContent({ waypoint, titleId, numbered = false }: { waypoint: (typeof waypoints)[number]; titleId: string; numbered?: boolean }) {
  return <>
      <div className="waypoint-story">
        <div className="waypoint-heading">
          <h3 id={titleId}>
            {numbered ? <><span className="waypoint-number">{String(waypoint.order).padStart(2, "0")}</span>{" "}</> : null}
            {waypoint.name}
          </h3>
          {"stamp" in waypoint ? <AwardStamp award={waypoint.stamp} /> : null}
        </div>
        <p className="waypoint-summary">{waypoint.summary}</p>

        {waypoint.technologies.length > 0 ? (
          <ul className="technology-list" aria-label={`${waypoint.name} technologies`}>
            {waypoint.technologies.map((technology) => (
              <li key={technology}>{technology}</li>
            ))}
          </ul>
        ) : null}

        {waypoint.links.length > 0 || "caseStudyHref" in waypoint ? (
          <div className="waypoint-links" aria-label={`${waypoint.name} public links`}>
            {"caseStudyHref" in waypoint ? (
              <a href={`#case-${waypoint.slug}`} data-read-case={waypoint.slug}>
                Read case study <ArrowIcon />
              </a>
            ) : null}
            {waypoint.links.map((link) => (
              <PortfolioLink href={link.href} key={link.href}>
                {link.label} <ArrowIcon />
              </PortfolioLink>
            ))}
          </div>
        ) : null}
      </div>

      <div className="waypoint-details">
        <dl className="waypoint-attribution">
          <div>
            <dt>Role</dt>
            <dd>{waypoint.role}</dd>
          </div>
          <div>
            <dt>Team</dt>
            <dd>{waypoint.team}</dd>
          </div>
        </dl>
      </div>

  </>;
}
