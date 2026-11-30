import { createContext, useContext } from 'react';

const AppServicesContext = createContext(null);

/**
 * Inbound adapter boundary: exposes application use cases and browser ports to React UI.
 */
export function AppServicesProvider({ services, children }) {
  return <AppServicesContext.Provider value={services}>{children}</AppServicesContext.Provider>;
}

export function useAppServices() {
  const services = useContext(AppServicesContext);
  if (!services) {
    throw new Error('useAppServices() must be used inside <AppServicesProvider>.');
  }
  return services;
}
