import '@ant-design/v5-patch-for-react-19';
import '@fontsource/outfit/400.css';
import '@fontsource/outfit/500.css';
import '@fontsource/outfit/600.css';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';

import App from './App';
import './index.css';

// Safari ignores user-scalable=no in the viewport tag, so stop its pinch
// gesture here
document.addEventListener('gesturestart', (event) => event.preventDefault());

ReactDOM.createRoot(document.getElementById('root')!).render(
  // Routes start after the base path from vite.config.ts. The basename drops
  // the trailing slash, so both /soundlab and /soundlab/ match.
  <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
    <App />
  </BrowserRouter>,
);
