import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { installAuthFetchInterceptor } from './services/authFetch';

installAuthFetchInterceptor();

createRoot(document.getElementById('root')!).render(<App />);
