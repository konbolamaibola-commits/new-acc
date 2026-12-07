
* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

:root {
  --background: #080e12;
  --surface: #101a17;
  --green: #45d6a0;
  --green-light: #69e8b6;
  --text: #f4f7f5;
  --muted: #a5b5ad;
  --border: #26372f;
}

html {
  scroll-behavior: smooth;
}

body {
  background: var(--background);
  color: var(--text);
  font-family: Inter, Arial, sans-serif;
  line-height: 1.6;
}

a {
  color: inherit;
  text-decoration: none;
}

.container {
  width: min(1120px, 90%);
  margin: auto;
}

/* Navigation */

header {
  position: sticky;
  top: 0;
  z-index: 10;
  background: #080e12ee;
  backdrop-filter: blur(14px);
  border-bottom: 1px solid var(--border);
}

nav {
  height: 76px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.logo {
  font-size: 23px;
  font-weight: 800;
  letter-spacing: 1px;
}

.logo span {
  color: var(--green);
}

.navlinks {
  display: flex;
  gap: 28px;
  color: var(--muted);
  font-size: 14px;
}

.navlinks a {
  transition: color 0.2s;
}

.navlinks a:hover {
  color: var(--green);
}

/* Buttons */

.button {
  display: inline-block;
  background: var(--green);
  color: #07130f;
  padding: 13px 23px;
  border-radius: 7px;
  font-weight: 700;
  transition: 0.2s;
}

.button:hover {
  transform: translateY(-3px);
  background: var(--green-light);
}

.secondary {
  color: var(--muted);
  font-size: 14px;
}

/* Hero */

.hero {
  padding: 110px 0 100px;
}

.eyebrow {
  color: var(--green);
  font-size: 11px;
  letter-spacing: 3px;
  font-weight: 700;
}

h1 {
  font-size: clamp(44px, 7vw, 82px);
  line-height: 1.08;
  letter-spacing: -4px;
  max-width: 850px;
  margin: 25px 0;
}

h1 span,
.green {
  color: var(--green);
}

.hero p {
  max-width: 550px;
  color: var(--muted);
  font-size: 17px;
  margin-bottom: 30px;
}

.hero-bottom {
  display: flex;
  align-items: center;
  gap: 24px;
  flex-wrap: wrap;
}

/* Sections */

.section {
  padding: 85px 0;
  border-top: 1px solid #1d2b25;
}

.section-heading {
  font-size: clamp(30px, 4vw, 48px);
  margin: 12px 0 35px;
}

.section-intro {
  color: var(--muted);
  max-width: 570px;
}

/* Service cards */

.cards {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 18px;
  margin-top: 35px;
}

.card {
  padding: 28px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  transition: 0.25s;
}

.card:hover {
  border-color: var(--green);
  transform: translateY(-4px);
}

.number {
  color: var(--green);
  font-size: 13px;
}

.card h3 {
  margin: 15px 0 8px;
  font-size: 21px;
}

.card p {
  color: var(--muted);
  font-size: 14px;
}

/* Project steps */

.steps {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 15px;
  margin-top: 35px;
}

.step {
  border-top: 2px solid var(--green);
  padding-top: 20px;
}

.step h3 {
  margin: 10px 0;
}

.step p {
  color: var(--muted);
  font-size: 13px;
}

/* Contact section */

.project-box {
  background: linear-gradient(135deg, #142b22, #101a17);
  border: 1px solid #315643;
  border-radius: 16px;
  padding: 45px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 25px;
  flex-wrap: wrap;
}

/* Footer */

footer {
  padding: 30px 0;
  border-top: 1px solid var(--border);
}

.footer-inner {
  display: flex;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
  color: var(--muted);
  font-size: 13px;
}

/* Scroll reveal animation */

.js-ready .reveal {
  opacity: 0;
  transform: translateY(18px);
  transition: opacity 0.7s ease, transform 0.7s ease;
}

.js-ready .reveal.is-visible {
  opacity: 1;
  transform: translateY(0);
}

/* Mobile responsive design */

@media (max-width: 650px) {
  .navlinks {
    display: none;
  }

  .hero {
    padding: 75px 0;
  }

  h1 {
    letter-spacing: -2px;
  }

  .cards,
  .steps {
    grid-template-columns: 1fr;
  }

  .project-box {
    padding: 28px;
  }
}

/* Accessibility */

@media (prefers-reduced-motion: reduce) {
  html {
    scroll-behavior: auto;
  }

  *,
  *::before,
  *::after {
    transition-duration: 0.01ms !important;
    animation-duration: 0.01ms !important;
  }
}
