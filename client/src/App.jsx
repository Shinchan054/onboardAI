import { useState } from 'react';
import IngestScreen from './IngestScreen.jsx';
import ChatScreen from './ChatScreen.jsx';

export default function App() {
  const [tab, setTab] = useState('ask');

  return (
    <div className="shell">
      <header className="masthead">
        <div className="masthead-brand">
          <span className="masthead-mark">◆</span>
          <h1>Onboarding Assistant</h1>
        </div>
        <nav className="tabs" aria-label="Screens">
          <button
            className={tab === 'ask' ? 'tab active' : 'tab'}
            onClick={() => setTab('ask')}
          >
            Ask
          </button>
          <button
            className={tab === 'add' ? 'tab active' : 'tab'}
            onClick={() => setTab('add')}
          >
            Add knowledge
          </button>
        </nav>
      </header>

      <main className="screen">
        {tab === 'add' ? <IngestScreen /> : <ChatScreen />}
      </main>
    </div>
  );
}
