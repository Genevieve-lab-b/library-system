import Link from "next/link";

const highlights = [
  { number: "01", title: "Find your next read", text: "Explore a thoughtful collection of books and see what is ready to borrow." },
  { number: "02", title: "Keep it simple", text: "Manage your loans, due dates, and returns from one personal library space." },
  { number: "03", title: "A library for everyone", text: "A welcoming community where members and librarians share a love of reading." },
];

export default function LandingPage() {
  return (
    <div className="landing-page">
      <section className="landing-hero">
        <div className="landing-copy">
          <span className="eyebrow">A community made of stories</span>
          <h1>Good books.<br /><span>Good neighbours.</span></h1>
          <p>Discover your next favourite, borrow from your local collection, and keep every story moving.</p>
          <div className="landing-actions">
            <Link className="button" href="/login?mode=signup">Join the library <span aria-hidden="true">→</span></Link>
            <Link className="landing-signin" href="/login">Already a member? Sign in</Link>
          </div>
          <div className="landing-note"><span className="online-dot" /> A little more reading, a little more community.</div>
        </div>
        <div className="landing-illustration" aria-label="Illustration of books on a shelf" role="img">
          <div className="sun-disc" />
          <div className="plant plant-one">✦</div>
          <div className="landing-book landing-book-one"><span>THE<br />SHARED<br />SHELF</span></div>
          <div className="landing-book landing-book-two"><span>READ<br />WANDER<br />REPEAT</span></div>
          <div className="landing-book landing-book-three"><span>STORIES<br />LIVE HERE</span></div>
          <div className="shelf-line" />
          <span className="illustration-caption">YOUR NEXT CHAPTER STARTS HERE</span>
        </div>
      </section>
      <section className="landing-highlights">
        <div className="landing-section-title">
          <span className="eyebrow">The Open Shelf experience</span>
          <h2>More than books on a shelf.</h2>
        </div>
        <div className="highlight-grid">
          {highlights.map((item) => (
            <article className="highlight-card" key={item.number}>
              <span className="highlight-number">{item.number}</span>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
