import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { startSync } from '@/data/groups';
import { hydrate, publishWidgets } from '@/data/store';
import '@/features/settings/install';
import { App } from './App';
import './styles.css';

// Permite que un widget abierto en su ventana reutilice esta pestaña al pulsarlo.
if (!new URLSearchParams(window.location.search).has('widget')) window.name = 'al-dia';

void hydrate().then(() => {
  if (!new URLSearchParams(window.location.search).has('widget')) startSync();
});
publishWidgets();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
