import { WaypointContent } from "./waypoint-content";
import { InlineCaseStudies } from "./climb/CaseStudies";

import { JourneyRidge, WaypointTrail } from "./journey-ridge";
import { waypoints } from "../content/waypoints";
import { TrailheadArt } from "./trailhead-art";
import { contactEmail, contactLinks, summitRegister } from "../content/contact";
import { PortfolioLink } from "./portfolio-link";
import { ResumeLink } from "./resume-link";
import { About } from "./about/About";
import { trailheadIntro } from "../content/trailhead";
import { SummitRegister } from "./summit/SummitRegister";

function ArrowIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20">
      <path d="M4 10h11M11 5l5 5-5 5" />
    </svg>
  );
}

function Waypoint({ waypoint }: { waypoint: (typeof waypoints)[number] }) {
  return (
    <article
      className={`waypoint waypoint-${waypoint.tier}`}
      id={waypoint.slug}
      data-waypoint-slug={waypoint.slug}
      data-waypoint-tier={waypoint.tier}
      aria-labelledby={`${waypoint.slug}-title`}
    >
      <WaypointTrail alternate={waypoint.order % 2 === 0} />
      <a
        className="waypoint-index waypoint-marker"
        href={`#${waypoint.slug}`}
        aria-label={`Go to Waypoint ${String(waypoint.order).padStart(2, "0")}: ${waypoint.name}`}
        data-waypoint-marker
      >
        {String(waypoint.order).padStart(2, "0")}
      </a>

      <WaypointContent waypoint={waypoint} titleId={`${waypoint.slug}-title`} />
    </article>
  );
}

// The durable content layer: keep this component server-rendered and complete
// without JavaScript while the illustrated Climb is added as an enhancement.
export function ListView() {
  const [greeting, name] = trailheadIntro.heading.split(", ");
  return (
    <div className="list-view" id="list-view" tabIndex={-1}>
      <div className="list-sections">
      <section className="trailhead" id="trailhead" aria-labelledby="trailhead-title">
        <TrailheadArt />
        <div className="trailhead-copy">
          <h1 id="trailhead-title">
            {/* One text node, so transitions copy "Howdy," as one word and Safari kerns its comma. */}
            <span className="trailhead-title-line" data-text={`${greeting},`}>{`${greeting},`}</span>{" "}
            <span className="trailhead-title-line" data-text={name}>{name}</span>
          </h1>
          {/* The shade inside the dark theme's letters. Offsets are fractions of one line's height. */}
          <svg aria-hidden="true" width="0" height="0" style={{ position: "absolute" }}>
            <filter id="heading-wall" x="-0.05" y="-0.3" width="1.1" height="1.6" primitiveUnits="objectBoundingBox" colorInterpolationFilters="sRGB">
              <feOffset in="SourceAlpha" dy="0.0184" result="lower" />
              <feComposite in="SourceAlpha" in2="lower" operator="out" result="wall" />
              <feFlood floodColor="rgb(20,14,4)" floodOpacity="0.5" />
              <feComposite in2="wall" operator="in" />
            </filter>
          </svg>
          <p className="trailhead-lead">
            {trailheadIntro.lead}
            <span className="trailhead-surprise">Click the contour lines for a little surprise.</span>
          </p>
          <div className="trailhead-actions">
            <ResumeLink className="button button-primary">
              Resume
            </ResumeLink>
            <a className="button button-secondary" href="#summit">
              Contact me
            </a>
          </div>
        </div>
      </section>

      <About />

      <section className="work" id="work" aria-labelledby="work-title">
        <JourneyRidge contours={false} />
        <div className="trailhead-contours work-contours" data-fit="width-bottom" data-fade="none" aria-hidden="true" />
        <div className="section-kicker section-kicker-dark">
          <span>02</span>
          <span>Selected Work</span>
        </div>
        <div className="work-heading">
          <div>
            <h2 id="work-title">Built, tested, and learned in public.</h2>
          </div>
          <p>
            Six Waypoints, ordered by the strength of the signal rather than the
            date. Each separates my contribution from the wider team and keeps
            its claims within the available evidence.
          </p>
        </div>

        <div className="waypoint-list">
          {waypoints.map((waypoint) => (
            <Waypoint key={waypoint.slug} waypoint={waypoint} />
          ))}
        </div>
      </section>

      <section className="summit" id="summit" aria-labelledby="summit-title">
        <JourneyRidge summit contours={false} />
        <div className="trailhead-contours summit-contours" data-fit="width-bottom" data-fade="none" aria-hidden="true" />
        <div className="section-kicker">
          <span>03</span>
          <span>Contact</span>
        </div>
        <div className="summit-top">
          <div className="summit-heading">
            <h2 id="summit-title">Let&apos;s build what comes next.</h2>
            <p>
              If you’re assembling a team, shaping an ambitious product, or want
              to compare notes, I’d be glad to hear from you.
            </p>
          </div>
          <SummitRegister />
        </div>
        {process.env.NEXT_PUBLIC_WEB3FORMS_KEY?.trim() && <p id="summit-sent" className="summit-sent-note" tabIndex={-1}>{summitRegister.sent.native}</p>}
        <aside className="summit-elsewhere" aria-labelledby="summit-elsewhere-title">
          <h3 id="summit-elsewhere-title">Elsewhere on the trail</h3>
          <nav className="contact-list" aria-label="Diego’s profiles and résumé">
            {contactLinks.map((link, index) => (
              <PortfolioLink href={link.href} key={link.label}>
                <span className="contact-number">0{index + 1}</span>
                <span className="contact-label">{link.label}</span>
                <span className="contact-detail">{link.detail}</span>
                <ArrowIcon />
              </PortfolioLink>
            ))}
            <ResumeLink className="">
              <span className="contact-number">0{contactLinks.length + 1}</span>
              <span className="contact-label">Resume</span>
              <span className="contact-detail">PDF résumé</span>
              <ArrowIcon />
            </ResumeLink>
          </nav>
          <p className="summit-direct">Prefer your own inbox? Write to <a href={`mailto:${contactEmail}`}>{contactEmail}</a>.</p>
        </aside>
      </section>
      </div>
      <InlineCaseStudies />
    </div>
  );
}
