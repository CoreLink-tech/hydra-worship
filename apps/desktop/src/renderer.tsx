import React from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
function App() {
  return (
    <main>
      <header>
        <strong>Hydra.AI Worship</strong>
        <span>Service: Untitled · Saved locally</span>
        <button>Blank</button>
        <button>Logo</button>
        <button>Clear</button>
      </header>
      <section className="workspace">
        <aside>
          <h2>Service order</h2>
          <p>＋ Add item</p>
          <ol>
            <li>Welcome · Announcement</li>
            <li>John 3:16 · Scripture</li>
            <li>Build My Life · Song</li>
          </ol>
        </aside>
        <article>
          <h2>Slide preview</h2>
          <div className="slide">
            For God so loved the world.<small>John 3:16 · KJV</small>
          </div>
          <nav>
            <button>Previous</button>
            <button className="live">GO LIVE</button>
            <button>Next</button>
          </nav>
        </article>
        <aside>
          <h2>Live output</h2>
          <div className="monitor">No live slide</div>
          <h3>Next</h3>
          <div className="next">Ready</div>
        </aside>
      </section>
      <footer>Scripture　 Songs　 Media　 Announcements</footer>
    </main>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
