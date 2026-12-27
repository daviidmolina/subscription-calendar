import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { startSync } from '@/data/groups';
import { hydrate, publishWidgets } from '@/data/store';
import '@/features/settings/install';
import { App } from './App';
import { Recovery } from './Recovery';
import { keepUpdated } from './update';
import './styles.css';

// Permite que un widget abierto en su ventana reutilice esta pestaña al pulsarlo.
if (!new URLSearchParams(window.location.search).has('widget')) window.name = 'al-dia';

void hydrate().then(() => {
  if (!new URLSearchParams(window.location.search).has('widget')) startSync();
});
publishWidgets();
keepUpdated();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Recovery>
      <App />
    </Recovery>
  </StrictMode>,
);
