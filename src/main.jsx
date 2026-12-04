import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import { AppServicesProvider } from './adapters/inbound/AppServicesContext.jsx';
import { PopupProvider } from './adapters/inbound/PopupContext.jsx';
import { createAppServices } from './config/container.js';
import './index.css';

const services = createAppServices();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AppServicesProvider services={services}>
      <PopupProvider>
        <App />
      </PopupProvider>
    </AppServicesProvider>
  </React.StrictMode>,
);
