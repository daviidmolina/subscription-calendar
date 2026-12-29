import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { startSync } from '@/data/groups';
import { hydrate } from '@/data/store';
import '@/features/settings/install';
import { App } from './App';
import { Recovery } from './Recovery';
import { keepUpdated } from './update';
import './styles.css';

void hydrate().then(startSync);
keepUpdated();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Recovery>
      <App />
    </Recovery>
  </StrictMode>,
);
