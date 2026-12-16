import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource/quicksand/latin-400.css';
import '@fontsource/quicksand/latin-500.css';
import '@fontsource/quicksand/latin-600.css';
import '@fontsource/quicksand/latin-700.css';
import App from './App';
import { addressLanguage, preferredLanguageRedirect } from './seo/languageUrl';
import './index.css';

// Someone who chose Kinyarwanda before goes straight to the Kinyarwanda address of the same page.
const redirect = preferredLanguageRedirect();
if (redirect) {
  window.location.replace(redirect);
} else {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <BrowserRouter basename={addressLanguage() === 'rw' ? '/rw' : undefined}>
        <App />
      </BrowserRouter>
    </React.StrictMode>
  );
}
