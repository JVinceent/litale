import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import { AppServicesProvider } from './adapters/inbound/AppServicesContext.jsx';
import { createAppServices } from './config/container.js';
import './index.css';

// Dev token bridge until Bool wires Supabase Auth session here.
const getAuthToken = () => (typeof localStorage !== 'undefined' ? localStorage.getItem('litale_dev_jwt') : null);
const services = createAppServices({ getAuthToken });

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AppServicesProvider services={services}>
      <App />
    </AppServicesProvider>
  </React.StrictMode>,
);
