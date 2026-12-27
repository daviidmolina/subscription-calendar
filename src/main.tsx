import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { hydrate, publishWidgets } from '@/data/store';
import '@/features/settings/install';
import { App } from './App';
import './styles.css';

// Permite que un widget abierto en su ventana reutilice esta pestaña al pulsarlo.
if (!new URLSearchParams(window.location.search).has('widget')) window.name = 'al-dia';

void hydrate();
publishWidgets();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
