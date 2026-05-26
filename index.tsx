
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import ErrorBoundary from './components/ErrorBoundary';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';

console.log("Index.tsx starting...");
console.log("Checking fetch:", typeof window.fetch);

// Capacitor Initialization
if (Capacitor.isNativePlatform()) {
  try {
    // Hide splash screen after React mounts
    window.addEventListener('load', () => {
      SplashScreen.hide();
    });
    // Set status bar style
    StatusBar.setStyle({ style: Style.Light }).catch(console.warn);
    StatusBar.setOverlaysWebView({ overlay: false }).catch(console.warn);
  } catch (e) {
    console.warn("Capacitor plugins error:", e);
  }
}

// Defensive fix for "fetch which has only a getter" error
// Some environments or libraries (like Capacitor) try to overwrite window.fetch
// We provide a setter to allow this even if the original property was read-only
try {
  const descriptor = Object.getOwnPropertyDescriptor(window, 'fetch');
  if (!descriptor || descriptor.configurable) {
    console.log("Applying fetch setter protection...");
    let currentFetch = window.fetch;
    Object.defineProperty(window, 'fetch', {
      configurable: true,
      enumerable: true,
      get() { return currentFetch; },
      set(v) { currentFetch = v; }
    });
  }
} catch (e) {
  console.warn("Could not modify fetch descriptor:", e);
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  console.error("Could not find root element to mount to");
  throw new Error("Could not find root element to mount to");
}

console.log("Mounting React app...");
const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);
console.log("React render called.");
