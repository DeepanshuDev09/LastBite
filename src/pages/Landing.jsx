import React from "react";
import { Link } from "react-router-dom";

const steps = [
  ["01", "Find something fresh", "Explore surplus meals from kitchens around your neighbourhood."],
  ["02", "Reserve your portion", "Hold a meal with a ₹10 token. The token is part of the price."],
  ["03", "Pick up and enjoy", "Collect before the deadline. Every listing gets a bigger discount as pickup nears."],
];

export default function Landing() {
  return (
    <div className="app-shell">
      <header className="topbar">
        <Link className="brand" to="/" aria-label="LastBite home">
          <span className="brand-mark">L</span>
          <span>lastbite<span className="brand-dot">.</span></span>
        </Link>
        <nav className="main-nav" aria-label="Main navigation">
          <a className="nav-link" href="#how-heading">How it works</a>
          <a className="nav-link" href="#taste-first">Taste First</a>
        </nav>
        <div className="account-menu">
          <Link className="text-button" to="/login">Log in</Link>
          <Link className="button" to="/signup">Sign up</Link>
        </div>
      </header>
      <main>
        <section className="landing-hero">
          <div className="landing-copy">
            <span className="eyebrow">Good food deserves another chance</span>
            <h1>Good food, half the price, zero waste</h1>
            <p className="intro">Discover surplus meals from local kitchens, or share the food you’ve prepared with your community.</p>
            <div className="hero-actions">
              <Link className="button" to="/customer/browse">Order food</Link>
              <Link className="button secondary" to="/signup?role=seller">Sell surplus</Link>
              <Link className="button secondary" to="/browse">Visit as guest</Link>
            </div>
          </div>
          <div className="landing-photo">
            <img
              src="https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=1200&q=85"
              alt="Fresh colourful meal in a bowl"
            />
            <span className="photo-note">Good meals. Better value.</span>
          </div>
        </section>

        <section className="how-section" aria-labelledby="how-heading">
          <span className="eyebrow">Simple from start to finish</span>
          <h2 id="how-heading">How LastBite works</h2>
          <div className="step-grid">
            {steps.map(([number, title, description]) => (
              <article className="step-card" key={number}>
                <span className="step-number">{number}</span>
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="taste-section" id="taste-first">
          <div className="taste-photo">
            <img
              src="https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=900&q=85"
              alt="A freshly prepared meal ready to share"
              loading="lazy"
            />
          </div>
          <div>
            <span className="eyebrow">A little taste goes a long way</span>
            <h2>Taste First</h2>
            <p className="intro">Some kitchens offer a small taste at pickup. Try it before deciding whether to pay the remaining balance.</p>
            <Link className="text-link" to="/browse">Explore meals <span aria-hidden="true">→</span></Link>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <Link className="brand" to="/">
          <span className="brand-mark">L</span>
          <span>lastbite<span className="brand-dot">.</span></span>
        </Link>
        <p>Good food, fairly shared.</p>
        <div><Link to="/login">Log in</Link><Link to="/signup">Create an account</Link></div>
      </footer>
    </div>
  );
}
